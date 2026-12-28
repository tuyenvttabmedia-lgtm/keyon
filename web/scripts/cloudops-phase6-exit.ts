/**
 * Exit: CloudOps Phase 6 automatic provision after payment.
 * Run from web/: npx tsx --env-file=.env.local --env-file=.env scripts/cloudops-phase6-exit.ts
 */
import { readFileSync } from "fs";
import { prisma } from "../src/lib/db";
import { setOvhTransportForTest } from "../src/server/cloudops/ovh-client";
import { runPaidCloudAutoProvisions } from "../src/server/cloudops/auto-provision";
import { CLOUDOPS_PILOT_SKUS } from "../src/lib/cloudops-pilot";

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(body == null ? "" : JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

async function main() {
  const databaseUrl = process.env.DATABASE_URL ?? "";
  const localDb =
    databaseUrl.includes("localhost") || databaseUrl.includes("127.0.0.1");
  if (!localDb) {
    console.log("PHASE6_EXIT_REFUSE not a local database");
    return;
  }

  process.env.CLOUDOPS_LIVE_PROVISION = "1";
  process.env.CLOUDOPS_AUTO_PROVISION = "1";

  for (const file of [
    "src/server/payment/money.ts",
    "src/app/api/webhooks/sepay/route.ts",
    "src/server/fulfillment/engine.ts",
  ]) {
    const text = readFileSync(file, "utf8");
    assert(
      !text.includes("provisionPaidCloudOrder") &&
        !text.includes("runPaidCloudAutoProvisions") &&
        !text.includes("ovhProvisionCall"),
      `${file} gọi cấp phát`,
    );
  }
  const worker = readFileSync("scripts/worker.ts", "utf8");
  assert(worker.includes("startCloudOpsAutoProvisionSweeper"), "worker chưa chạy cấp phát tự động");
  console.log("PASS webhook và fulfillment không gọi OVHcloud");

  process.env.OVH_APPLICATION_KEY = "phase6-ak";
  process.env.OVH_APPLICATION_SECRET = "phase6-as";
  process.env.OVH_CONSUMER_KEY = "phase6-ck";
  process.env.CLOUDOPS_AUTO_PROVISION = "1";

  await prisma.order.updateMany({
    where: {
      email: { startsWith: "cloudops-", endsWith: "@example.com" },
      status: { in: ["PAID", "FULFILLING", "COMPLETED"] },
    },
    data: { status: "CANCELLED" },
  });

  const stamp = Date.now();
  const user = await prisma.user.create({
    data: {
      email: `cloudops-p6-${stamp}@example.com`,
      passwordHash: "phase6-audit",
      role: "CUSTOMER",
    },
  });
  const variant = await prisma.productVariant.findFirst({
    where: { sku: "KYN-CS-VPS2-1M", active: true },
  });
  if (!variant) throw new Error("thiếu SKU pilot local");
  const other = await prisma.productVariant.findFirst({
    where: { active: true, sku: { notIn: [...CLOUDOPS_PILOT_SKUS] } },
  });
  if (!other) throw new Error("thiếu SKU ngoài pilot");

  async function createOrder(input: {
    suffix: string;
    status: "PENDING_PAYMENT" | "FULFILLING";
    variantId: string;
    title: string;
    unitPriceVnd: number;
  }) {
    const order = await prisma.order.create({
      data: {
        code: `KO-P6-${input.suffix}-${stamp}`,
        email: user.email,
        userId: user.id,
        status: input.status,
        totalVnd: input.unitPriceVnd,
        ...(input.status === "FULFILLING"
          ? {
              paidAt: new Date(),
              payments: {
                create: {
                  provider: "stub",
                  paymentReference: `pay-p6-${input.suffix}-${stamp}`,
                  amountVnd: input.unitPriceVnd,
                  status: "SUCCEEDED" as const,
                  succeededAt: new Date(),
                },
              },
            }
          : {}),
        items: {
          create: {
            variantId: input.variantId,
            quantity: 1,
            unitPriceVnd: input.unitPriceVnd,
            title: input.title,
          },
        },
      },
      include: { items: true },
    });
    const job = await prisma.fulfillmentJob.create({
      data: {
        orderId: order.id,
        orderItemId: order.items[0].id,
        strategy: "MANUAL",
        status: "WAITING_HUMAN",
      },
    });
    return { order, item: order.items[0], job };
  }

  const checkoutCount = { value: 0 };
  const mode = { current: "ok" as "ok" | "nopay" };
  const serviceName = `vps-phase6-${stamp}.example`;

  setOvhTransportForTest(async (input, init) => {
    const url = String(input);
    const method = (init?.method ?? "GET").toUpperCase();
    if (url.endsWith("/auth/time")) return new Response("1700000000");
    if (url.endsWith("/me/payment/method")) {
      return jsonResponse(mode.current === "nopay" ? [] : [1]);
    }
    if (method === "POST" && url.endsWith("/order/cart")) {
      return jsonResponse({ cartId: `cart-p6-${stamp}` });
    }
    if (method === "POST" && url.endsWith("/assign")) return jsonResponse(null);
    if (method === "GET" && url.includes("/vps/options?planCode=")) {
      return jsonResponse([{ family: "storage", mandatory: true, planCode: "option-storage-local-2027-model2", prices: [{ duration: "P1M", pricingMode: "default", price: { value: 0 } }] }]);
    }
    if (method === "POST" && url.endsWith("/vps/options")) return jsonResponse({ itemId: 43 });
    if (method === "GET" && url.endsWith("/vps") && url.includes("/order/cart/")) {
      return jsonResponse([
        {
          planCode: "vps-2027-model2",
          prices: [{ duration: "P1M", pricingMode: "default" }],
        },
      ]);
    }
    if (method === "POST" && url.endsWith("/vps") && url.includes("/order/cart/")) {
      return jsonResponse({ itemId: 42 });
    }
    if (url.endsWith("/requiredConfiguration")) {
      return jsonResponse([
        { label: "vps_datacenter", required: true, fields: ["YNM"] },
        { label: "vps_os", required: true, fields: ["Ubuntu 24.04"] },
      ]);
    }
    if (method === "POST" && url.endsWith("/configuration")) return jsonResponse({ id: 1 });
    if (url.endsWith("/checkout") && method === "GET") {
      return jsonResponse({
        prices: { withTax: { currencyCode: "USD", value: 10, text: "10.00 USD" } },
      });
    }
    if (url.endsWith("/checkout") && method === "POST") {
      checkoutCount.value += 1;
      return jsonResponse({
        orderId: 9101,
        prices: { withTax: { currencyCode: "USD", value: 10, text: "10.00 USD" } },
      });
    }
    if (url.endsWith("/details")) return jsonResponse([88]);
    if (url.endsWith("/details/88")) return jsonResponse({ domain: serviceName });
    if (url.endsWith(`/vps/${serviceName}`)) return jsonResponse({ state: "running", name: serviceName });
    if (url.endsWith("/ips")) return jsonResponse(["203.0.113.60"]);
    if (url.endsWith("/serviceInfos")) return jsonResponse({ expiration: "2027-01-31" });
    return jsonResponse({ error: "unexpected" }, 500);
  });

  const unpaid = await createOrder({
    suffix: "unpaid",
    status: "PENDING_PAYMENT",
    variantId: variant.id,
    title: "VPS Linux — VPS Linux VPS-2 · 1 tháng — Ubuntu 24.04",
    unitPriceVnd: 454_000,
  });
  const otherJob = await createOrder({
    suffix: "other",
    status: "FULFILLING",
    variantId: other.id,
    title: other.name,
    unitPriceVnd: other.priceVnd,
  });
  const paid = await createOrder({
    suffix: "ok",
    status: "FULFILLING",
    variantId: variant.id,
    title: "VPS Linux — VPS Linux VPS-2 · 1 tháng — Ubuntu 24.04",
    unitPriceVnd: 454_000,
  });

  const first = await runPaidCloudAutoProvisions();
  const second = await runPaidCloudAutoProvisions();
  const paidAttempt = await prisma.cloudProvisionAttempt.findUnique({
    where: { orderItemId: paid.item.id },
  });
  const unpaidAttempt = await prisma.cloudProvisionAttempt.findUnique({
    where: { orderItemId: unpaid.item.id },
  });
  const otherAttempt = await prisma.cloudProvisionAttempt.findUnique({
    where: { orderItemId: otherJob.item.id },
  });
  assert(first.started >= 1, "đơn đã thanh toán chưa được cấp phát");
  assert(paidAttempt?.status === "SUCCEEDED", `paid ${paidAttempt?.status} ${paidAttempt?.errorNote ?? ""}`);
  assert(!unpaidAttempt, "đơn chưa thanh toán bị cấp phát");
  assert(!otherAttempt, "SKU ngoài pilot bị cấp phát");
  assert(checkoutCount.value === 1, `checkout count ${checkoutCount.value}`);
  assert(second.started === 0, "lần quét sau cấp phát lại");
  const services = await prisma.cloudService.count({ where: { orderItemId: paid.item.id } });
  assert(services === 1, "một máy một dòng đơn");
  console.log("PASS thanh toán pilot cấp phát một lần");

  mode.current = "nopay";
  const blocked = await createOrder({
    suffix: "nopay",
    status: "FULFILLING",
    variantId: variant.id,
    title: "VPS Linux — VPS Linux VPS-2 · 1 tháng — Ubuntu 24.04",
    unitPriceVnd: 454_000,
  });
  const before = checkoutCount.value;
  await runPaidCloudAutoProvisions();
  const blockedOrder = await prisma.order.findUniqueOrThrow({ where: { id: blocked.order.id } });
  const blockedJob = await prisma.fulfillmentJob.findUniqueOrThrow({ where: { id: blocked.job.id } });
  const blockedAttempt = await prisma.cloudProvisionAttempt.findUnique({
    where: { orderItemId: blocked.item.id },
  });
  assert(blockedAttempt?.status === "FAILED", `nopay ${blockedAttempt?.status}`);
  assert(checkoutCount.value === before, "thiếu thanh toán OVH vẫn checkout");
  assert(blockedOrder.status === "FULFILLING", "lỗi provider làm mất đơn");
  assert(blockedJob.status === "WAITING_HUMAN", "lỗi provider đóng việc giao");
  console.log("PASS lỗi provider không làm mất đơn");

  setOvhTransportForTest(null);
  console.log("CLOUDOPS_PHASE6_EXIT_PASS");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    setOvhTransportForTest(null);
    await prisma.$disconnect();
  });

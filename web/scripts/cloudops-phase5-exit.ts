/**
 * Exit: CloudOps Phase 5 admin provision idempotency.
 * Run from web/: npx tsx --env-file=.env.local --env-file=.env scripts/cloudops-phase5-exit.ts
 */
import { readFileSync } from "fs";
import { prisma } from "../src/lib/db";
import { staffHasCapability } from "../src/lib/staff-access";
import { setOvhTransportForTest } from "../src/server/cloudops/ovh-client";
import { provisionPaidCloudOrder } from "../src/server/cloudops/provision";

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
    console.log("PHASE5_EXIT_REFUSE not a local database");
    return;
  }

  process.env.CLOUDOPS_LIVE_PROVISION = "1";
  assert(!staffHasCapability("CS", "fulfillment"), "CS không được cấp phát");
  assert(staffHasCapability("FULFILLMENT", "fulfillment"), "FULFILLMENT được cấp phát");
  console.log("PASS quyền cấp phát");

  for (const file of ["src/server/payment/money.ts", "src/app/api/webhooks/sepay/route.ts"]) {
    const text = readFileSync(file, "utf8");
    assert(!text.includes("provisionPaidCloudOrder") && !text.includes("ovhProvisionCall"), `${file} gọi cấp phát`);
  }
  console.log("PASS webhook không cấp phát");

  process.env.OVH_APPLICATION_KEY = "phase5-ak";
  process.env.OVH_APPLICATION_SECRET = "phase5-as";
  process.env.OVH_CONSUMER_KEY = "phase5-ck";

  const stamp = Date.now();
  const user = await prisma.user.create({
    data: {
      email: `cloudops-p5-${stamp}@example.com`,
      passwordHash: "phase5-audit",
      role: "CUSTOMER",
    },
  });
  const variant = await prisma.productVariant.findFirst({
    where: { sku: "KYN-CS-VPS2-1M", active: true },
  });
  if (!variant) throw new Error("thiếu SKU pilot local");
  const pilotVariant = variant;

  async function createPaidJob(suffix: string) {
    const order = await prisma.order.create({
      data: {
        code: `KO-P5-${suffix}-${stamp}`,
        email: user.email,
        userId: user.id,
        status: "FULFILLING",
        paidAt: new Date(),
        totalVnd: 454_000,
        items: {
          create: {
            variantId: pilotVariant.id,
            quantity: 1,
            unitPriceVnd: 454_000,
            title: "VPS Linux — VPS Linux VPS-2 · 1 tháng — Ubuntu 24.04",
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
    await prisma.payment.create({
      data: {
        orderId: order.id,
        provider: "stub",
        paymentReference: `pay-p5-${suffix}-${stamp}`,
        amountVnd: 454_000,
        status: "SUCCEEDED",
        succeededAt: new Date(),
      },
    });
    return { order, item: order.items[0], job };
  }

  const checkoutCount = { value: 0 };
  const mode = { current: "ok" as "ok" | "timeout" | "nopay" };
  const serviceName = `vps-phase5-${stamp}.example`;

  setOvhTransportForTest(async (input, init) => {
    const url = String(input);
    const method = (init?.method ?? "GET").toUpperCase();
    if (url.endsWith("/auth/time")) return new Response("1700000000");
    if (url.endsWith("/me/payment/method")) {
      return jsonResponse(mode.current === "nopay" ? [] : [1]);
    }
    if (method === "POST" && url.endsWith("/order/cart")) {
      return jsonResponse({ cartId: `cart-${stamp}` });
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
      if (mode.current === "timeout") {
        const error = new Error("timeout");
        error.name = "TimeoutError";
        throw error;
      }
      return jsonResponse({
        orderId: 9001,
        prices: { withTax: { currencyCode: "USD", value: 10, text: "10.00 USD" } },
      });
    }
    if (url.endsWith("/details")) return jsonResponse([77]);
    if (url.endsWith("/details/77")) return jsonResponse({ domain: serviceName });
    if (url.endsWith(`/vps/${serviceName}`)) return jsonResponse({ state: "running", name: serviceName });
    if (url.endsWith("/ips")) return jsonResponse(["203.0.113.40"]);
    if (url.endsWith("/serviceInfos")) return jsonResponse({ expiration: "2027-01-31" });
    return jsonResponse({ error: "unexpected" }, 500);
  });

  const paid = await createPaidJob("ok");
  const first = await provisionPaidCloudOrder(paid.item.id);
  const second = await provisionPaidCloudOrder(paid.item.id);
  assert(first.status === "SUCCEEDED", `first ${first.status} ${first.note}`);
  assert(second.status === "SUCCEEDED", `second ${second.status}`);
  assert(checkoutCount.value === 1, `checkout count ${checkoutCount.value}`);
  const services = await prisma.cloudService.count({ where: { orderItemId: paid.item.id } });
  assert(services === 1, "một máy một dòng đơn");
  const blob = JSON.stringify({ first, second });
  assert(!blob.includes("phase5-ak") && !blob.includes("phase5-as"), "response lộ khóa");
  console.log("PASS bấm lại không checkout lần hai");

  mode.current = "nopay";
  const unpaidProvider = await createPaidJob("nopay");
  const before = checkoutCount.value;
  const blocked = await provisionPaidCloudOrder(unpaidProvider.item.id);
  assert(blocked.status === "FAILED", "thiếu thanh toán phải dừng");
  assert(checkoutCount.value === before, "thiếu thanh toán vẫn checkout");
  console.log("PASS thiếu phương thức thanh toán không checkout");

  mode.current = "timeout";
  const timed = await createPaidJob("timeout");
  const timedFirst = await provisionPaidCloudOrder(timed.item.id);
  const afterTimeout = checkoutCount.value;
  const timedSecond = await provisionPaidCloudOrder(timed.item.id);
  assert(timedFirst.status === "UNKNOWN", `timeout ${timedFirst.status}`);
  assert(timedSecond.status === "UNKNOWN" || timedSecond.status === "WAITING_MACHINE", `đối soát ${timedSecond.status}`);
  assert(checkoutCount.value === afterTimeout, "timeout rồi checkout lại");
  console.log("PASS timeout UNKNOWN không checkout lại");

  setOvhTransportForTest(null);
  console.log("CLOUDOPS_PHASE5_EXIT_PASS");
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

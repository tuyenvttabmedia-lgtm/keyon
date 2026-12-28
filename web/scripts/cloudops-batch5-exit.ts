/**
 * Focused Batch 05 checks: payment gate, duplicate provision, concurrency, crash recovery,
 * timeout UNKNOWN, reconcile, READY, credential guard, manual/auto gates.
 * Run from web/: npx tsx --env-file=.env.local --env-file=.env scripts/cloudops-batch5-exit.ts
 */
import { readFileSync } from "fs";
import { prisma } from "../src/lib/db";
import { setOvhTransportForTest } from "../src/server/cloudops/ovh-client";
import {
  provisionPaidCloudOrder,
  queuePaidCloudProvisionIntents,
  reconcileCloudProvision,
  reconcileOpenCloudProvisions,
} from "../src/server/cloudops/provision";
import { runPaidCloudAutoProvisions } from "../src/server/cloudops/auto-provision";
import { verifyCloudOpsMachineReady } from "../src/server/cloudops/ready";
import { cloudCustomerMayRevealAccess } from "../src/server/cloudops/provision-view";
import { cloudOpsPaymentVerified } from "../src/server/cloudops/payment-gate";

function assert(cond: unknown, msg: string) {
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
  const localDb = databaseUrl.includes("localhost") || databaseUrl.includes("127.0.0.1");
  if (!localDb) {
    console.log("BATCH5_EXIT_REFUSE not a local database");
    return;
  }

  const previousLive = process.env.CLOUDOPS_LIVE_PROVISION;
  const previousAuto = process.env.CLOUDOPS_AUTO_PROVISION;
  process.env.CLOUDOPS_LIVE_PROVISION = "0";
  process.env.CLOUDOPS_AUTO_PROVISION = "0";

  for (const file of ["src/server/payment/money.ts", "src/app/api/webhooks/sepay/route.ts", "src/server/fulfillment/engine.ts"]) {
    const text = readFileSync(file, "utf8");
    assert(!text.includes("provisionPaidCloudOrder") && !text.includes("ovhProvisionCall"), `${file} gọi cấp phát`);
  }
  console.log("PASS webhook và fulfillment không gọi OVHcloud");

  process.env.OVH_APPLICATION_KEY = process.env.OVH_APPLICATION_KEY || "batch5-ak";
  process.env.OVH_APPLICATION_SECRET = process.env.OVH_APPLICATION_SECRET || "batch5-as";
  process.env.OVH_CONSUMER_KEY = process.env.OVH_CONSUMER_KEY || "batch5-ck";

  const stamp = Date.now();
  const user = await prisma.user.create({
    data: { email: `cloudops-b5-${stamp}@example.com`, passwordHash: "batch5", role: "CUSTOMER" },
  });
  const variant = await prisma.productVariant.findFirst({ where: { sku: "KYN-CS-VPS2-1M", active: true } });
  if (!variant) throw new Error("thiếu SKU pilot local");
  const saleBefore = variant.priceVnd;

  async function createJob(suffix: string, paid: boolean) {
    const order = await prisma.order.create({
      data: {
        code: `KO-B5-${suffix}-${stamp}`,
        email: user.email,
        userId: user.id,
        status: paid ? "FULFILLING" : "PENDING_PAYMENT",
        paidAt: paid ? new Date() : null,
        totalVnd: variant!.priceVnd,
        items: {
          create: {
            variantId: variant!.id,
            quantity: 1,
            unitPriceVnd: variant!.priceVnd,
            title: "VPS Linux — VPS Linux VPS-2 · 1 tháng — Ubuntu 24.04",
          },
        },
      },
      include: { items: true },
    });
    await prisma.fulfillmentJob.create({
      data: {
        orderId: order.id,
        orderItemId: order.items[0]!.id,
        strategy: "MANUAL",
        status: "WAITING_HUMAN",
      },
    });
    if (paid) {
      await prisma.payment.create({
        data: {
          orderId: order.id,
          provider: "stub",
          paymentReference: `pay-b5-${suffix}-${stamp}`,
          amountVnd: variant!.priceVnd,
          status: "SUCCEEDED",
          succeededAt: new Date(),
        },
      });
    } else {
      await prisma.payment.create({
        data: {
          orderId: order.id,
          provider: "stub",
          paymentReference: `pay-b5-${suffix}-${stamp}`,
          amountVnd: variant!.priceVnd,
          status: "AWAITING",
        },
      });
    }
    return order.items[0]!;
  }

  let checkoutCount = 0;
  const mode = { current: "ok" as "ok" | "timeout" | "installing" };
  let serviceName = `vps-batch5-${stamp}-0.example`;
  let provisionSeq = 0;
  setOvhTransportForTest(async (input, init) => {
    const url = String(input);
    const method = (init?.method ?? "GET").toUpperCase();
    if (url.endsWith("/auth/time")) return new Response("1700000000");
    if (url.endsWith("/me/payment/method")) return jsonResponse([1]);
    if (method === "POST" && url.endsWith("/order/cart")) return jsonResponse({ cartId: `cart-${stamp}-${checkoutCount}` });
    if (method === "POST" && url.endsWith("/assign")) return jsonResponse(null);
    if (method === "GET" && url.includes("/vps/options?planCode=")) {
      return jsonResponse([{ family: "storage", mandatory: true, planCode: "option-storage-local-2027-model2", prices: [{ duration: "P1M", pricingMode: "default", price: { value: 0 } }] }]);
    }
    if (method === "POST" && url.endsWith("/vps/options")) return jsonResponse({ itemId: 43 });
    if (method === "GET" && url.endsWith("/vps") && url.includes("/order/cart/")) {
      return jsonResponse([{ planCode: "vps-2027-model2", prices: [{ duration: "P1M", pricingMode: "default" }] }]);
    }
    if (method === "POST" && url.endsWith("/vps") && url.includes("/order/cart/")) return jsonResponse({ itemId: 42 });
    if (url.endsWith("/requiredConfiguration")) {
      return jsonResponse([
        { label: "vps_datacenter", required: true, fields: ["YNM"] },
        { label: "vps_os", required: true, fields: ["Ubuntu 24.04"] },
      ]);
    }
    if (method === "POST" && url.endsWith("/configuration")) return jsonResponse({ id: 1 });
    if (url.endsWith("/checkout") && method === "GET") {
      return jsonResponse({ prices: { withTax: { currencyCode: "USD", value: 10, text: "10.00 USD" } } });
    }
    if (url.endsWith("/checkout") && method === "POST") {
      checkoutCount += 1;
      provisionSeq += 1;
      serviceName = `vps-batch5-${stamp}-${provisionSeq}.example`;
      if (mode.current === "timeout") {
        const error = new Error("timeout");
        error.name = "TimeoutError";
        throw error;
      }
      return jsonResponse({
        orderId: 9000 + provisionSeq,
        prices: { withTax: { currencyCode: "USD", value: 10, text: "10.00 USD" } },
      });
    }
    if (url.endsWith("/details")) return jsonResponse([77]);
    if (url.endsWith("/details/77")) return jsonResponse({ domain: serviceName });
    if (/\/vps\/vps-batch5-[^/]+$/.test(url)) {
      const requested = url.split("/vps/")[1] ?? serviceName;
      return jsonResponse({
        state: mode.current === "installing" ? "installing" : "running",
        name: requested,
      });
    }
    if (url.endsWith("/ips")) return jsonResponse(["203.0.113.50"]);
    if (url.endsWith("/serviceInfos")) return jsonResponse({ expiration: "2027-01-31" });
    return jsonResponse({ error: "unexpected", url, method }, 500);
  });

  const unpaid = await createJob("unpaid", false);
  const unpaidResult = await provisionPaidCloudOrder(unpaid.id);
  assert(unpaidResult.status === "FAILED", "đơn chưa thanh toán vẫn cấp phát");
  assert(checkoutCount === 0, "đơn chưa thanh toán đã checkout");
  assert(
    !cloudOpsPaymentVerified({ status: "PENDING_PAYMENT", paidAt: null, payments: [{ status: "AWAITING" }] }),
    "cổng thanh toán nhận đơn chưa trả",
  );
  console.log("PASS xác minh thanh toán từ chối đơn chưa trả");

  process.env.CLOUDOPS_LIVE_PROVISION = "1";
  const gated = await createJob("autoff", true);
  const autoOff = await runPaidCloudAutoProvisions();
  assert(autoOff.enabled === false && autoOff.started === 0, "auto provision chạy khi flag tắt");
  assert(checkoutCount === 0, "auto tắt vẫn checkout");
  console.log("PASS automatic gate OFF không cấp phát");

  process.env.CLOUDOPS_LIVE_PROVISION = "0";
  const liveOff = await provisionPaidCloudOrder(gated.id);
  assert(liveOff.note === "Cấp phát live đang tắt", `live gate ${liveOff.note}`);
  assert(checkoutCount === 0, "live tắt vẫn checkout");
  console.log("PASS live provisioning gate OFF");

  process.env.CLOUDOPS_LIVE_PROVISION = "1";
  const paid = await createJob("ok", true);
  await queuePaidCloudProvisionIntents();
  const intent = await prisma.cloudProvisionAttempt.findUnique({ where: { orderItemId: paid.id } });
  assert(intent?.status === "QUEUED" || intent?.status === "RUNNING" || !intent, "intent không tạo được");
  const [first, second] = await Promise.all([
    provisionPaidCloudOrder(paid.id),
    provisionPaidCloudOrder(paid.id),
  ]);
  const again = await provisionPaidCloudOrder(paid.id);
  assert(first.status === "SUCCEEDED" || second.status === "SUCCEEDED", `cấp phát ${first.status}/${second.status} ${first.note}`);
  assert(again.status === "SUCCEEDED", `bấm lại ${again.status}`);
  assert(checkoutCount === 1, `checkout count ${checkoutCount}`);
  const services = await prisma.cloudService.count({ where: { orderItemId: paid.id } });
  assert(services === 1, "một dòng đơn tạo nhiều CloudService");
  const resources = await prisma.cloudResource.count({
    where: { cloudService: { orderItemId: paid.id } },
  });
  assert(resources === 1, "một dòng đơn tạo nhiều tài nguyên");
  console.log("PASS cấp phát đồng thời chỉ checkout một lần và một máy");

  mode.current = "installing";
  const readyName = serviceName;
  const ready = await verifyCloudOpsMachineReady({ serviceName: readyName, ipv4: "203.0.113.50" });
  assert(!ready.ok, "máy installing bị coi là READY");
  assert(
    !cloudCustomerMayRevealAccess({ pilot: true, hasDelivery: true, resourceReady: false }),
    "credential được mở khi chưa READY",
  );
  console.log("PASS READY và credential bị chặn khi máy chưa chạy");

  mode.current = "timeout";
  const timed = await createJob("timeout", true);
  const beforeTimeout = checkoutCount;
  const timedFirst = await provisionPaidCloudOrder(timed.id);
  const timedSecond = await provisionPaidCloudOrder(timed.id);
  assert(timedFirst.status === "UNKNOWN", `timeout ${timedFirst.status} ${timedFirst.note}`);
  assert(timedSecond.status === "UNKNOWN" || timedSecond.status === "WAITING_MACHINE", `đối soát ${timedSecond.status}`);
  assert(checkoutCount === beforeTimeout + 1, "timeout rồi checkout lại");
  const timedServices = await prisma.cloudService.count({ where: { orderItemId: timed.id } });
  assert(timedServices === 0, "timeout đã tạo CloudService khi chưa xác minh");
  console.log("PASS timeout checkout chuyển UNKNOWN và không đặt lại");

  mode.current = "ok";
  await prisma.cloudProvisionAttempt.update({
    where: { orderItemId: timed.id },
    data: { providerOrderId: "9002", status: "UNKNOWN" },
  });
  const reconciled = await reconcileCloudProvision(timed.id);
  assert(reconciled.status === "SUCCEEDED", `đối soát ${reconciled.status} ${reconciled.note}`);
  assert(checkoutCount === beforeTimeout + 1, "đối soát đã checkout lại");
  console.log("PASS đối soát UNKNOWN gắn máy đã tạo, không checkout lại");

  const crashed = await createJob("crash", true);
  await prisma.cloudProvisionAttempt.create({
    data: {
      orderItemId: crashed.id,
      idempotencyKey: `cloudops-provision:${crashed.id}`,
      status: "RUNNING",
      updatedAt: new Date(Date.now() - 180_000),
    },
  });
  await prisma.$executeRaw`UPDATE "CloudProvisionAttempt" SET "updatedAt" = NOW() - INTERVAL '3 minutes' WHERE "orderItemId" = ${crashed.id}`;
  const beforeCrash = checkoutCount;
  await reconcileOpenCloudProvisions();
  const recovered = await prisma.cloudProvisionAttempt.findUniqueOrThrow({ where: { orderItemId: crashed.id } });
  assert(recovered.status === "FAILED", `crash recovery ${recovered.status}`);
  assert(checkoutCount === beforeCrash, "crash recovery đã checkout");
  console.log("PASS worker crash trước checkout được phục hồi, không đặt máy");

  const deliveries = await prisma.delivery.count({ where: { orderItemId: paid.id } });
  assert(deliveries === 0, "cấp phát đã giao credential trước bàn giao thủ công");
  console.log("PASS READY chưa giao mật khẩu");

  const saleAfter = await prisma.productVariant.findFirstOrThrow({ where: { id: variant.id } });
  assert(saleAfter.priceVnd === saleBefore, "giá bán bị đổi");

  process.env.CLOUDOPS_LIVE_PROVISION = previousLive ?? "0";
  process.env.CLOUDOPS_AUTO_PROVISION = previousAuto ?? "0";
  setOvhTransportForTest(null);
  console.log("CLOUDOPS_BATCH5_EXIT_PASS");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    setOvhTransportForTest(null);
    await prisma.$disconnect();
    process.exit(process.exitCode ?? 0);
  });

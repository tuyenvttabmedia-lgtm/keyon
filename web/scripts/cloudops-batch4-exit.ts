/**
 * Focused Batch 04 checks: renewal payment gate, duplicate, concurrent, UNKNOWN, reconcile, expiry, late recovery, ownership.
 * Run from web/: npx tsx --env-file=.env.local --env-file=.env scripts/cloudops-batch4-exit.ts
 */
import { readFileSync } from "fs";
import { prisma } from "../src/lib/db";
import { setOvhTransportForTest } from "../src/server/cloudops/ovh-client";
import { recordCloudOpsHandoff } from "../src/server/cloudops/handoff";
import {
  createCloudRenewalOrder,
  expireOverdueCloudServices,
  reconcileCloudRenewal,
  renewPaidCloudService,
  runPaidCloudRenewals,
  sendCloudRenewalReminders,
} from "../src/server/cloudops/renewal";
import {
  getEmailQueue,
  getFulfillmentQueue,
  getPaymentQueue,
  getRedisConnection,
} from "../src/server/queue";

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(body == null ? "" : JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

async function markPaid(orderId: string) {
  await prisma.order.update({
    where: { id: orderId },
    data: { status: "PAID", paidAt: new Date() },
  });
  await prisma.payment.updateMany({
    where: { orderId },
    data: { status: "SUCCEEDED", succeededAt: new Date() },
  });
  const renewal = await prisma.cloudRenewal.findFirstOrThrow({
    where: { orderItem: { orderId } },
  });
  const existing = await prisma.fulfillmentJob.findFirst({ where: { orderItemId: renewal.orderItemId } });
  if (!existing) {
    await prisma.fulfillmentJob.create({
      data: {
        orderId,
        orderItemId: renewal.orderItemId,
        strategy: "MANUAL",
        status: "WAITING_HUMAN",
      },
    });
  }
}

async function main() {
  const databaseUrl = process.env.DATABASE_URL ?? "";
  const localDb = databaseUrl.includes("localhost") || databaseUrl.includes("127.0.0.1");
  if (!localDb) {
    console.log("BATCH4_EXIT_REFUSE not a local database");
    return;
  }

  process.env.CLOUDOPS_GRACE_HOURS = "0";
  process.env.OVH_APPLICATION_KEY = process.env.OVH_APPLICATION_KEY || "batch4-ak";
  process.env.CLOUDOPS_LIVE_RENEWAL = "1";
  process.env.CLOUDOPS_LIVE_LIFECYCLE = "1";
  process.env.OVH_APPLICATION_SECRET = process.env.OVH_APPLICATION_SECRET || "batch4-as";
  process.env.OVH_CONSUMER_KEY = process.env.OVH_CONSUMER_KEY || "batch4-ck";

  for (const file of [
    "src/server/payment/money.ts",
    "src/app/api/webhooks/sepay/route.ts",
    "src/server/fulfillment/engine.ts",
  ]) {
    const text = readFileSync(file, "utf8");
    assert(!text.includes("renewPaidCloudService") && !text.includes("ovhRenewCall"), `${file} gọi gia hạn`);
  }
  console.log("PASS webhook và fulfillment không gọi gia hạn OVHcloud");

  const stamp = Date.now();
  const userA = await prisma.user.create({
    data: { email: `cloudops-b4-a-${stamp}@example.com`, passwordHash: "batch4", role: "CUSTOMER" },
  });
  const userB = await prisma.user.create({
    data: { email: `cloudops-b4-b-${stamp}@example.com`, passwordHash: "batch4", role: "CUSTOMER" },
  });
  const variant = await prisma.productVariant.findFirst({ where: { sku: "KYN-CS-VPS2-1M", active: true } });
  if (!variant) throw new Error("thiếu SKU pilot local");
  const saleBefore = variant.priceVnd;

  const order = await prisma.order.create({
    data: {
      code: `KO-B4-${stamp}`,
      email: userA.email,
      userId: userA.id,
      status: "COMPLETED",
      totalVnd: variant.priceVnd,
      items: {
        create: {
          variantId: variant.id,
          quantity: 1,
          unitPriceVnd: variant.priceVnd,
          title: "VPS Linux — VPS Linux VPS-2 · 1 tháng — Ubuntu 24.04",
        },
      },
    },
    include: { items: true },
  });
  const serviceName = `vps-batch4-${stamp}.example`;
  const cloudServiceId = await recordCloudOpsHandoff({
    orderItemId: order.items[0]!.id,
    record: {
      kind: "cloudops_vps",
      serviceName,
      ipv4: "203.0.113.84",
      os: "Ubuntu 24.04",
      datacenter: "Mumbai",
      username: "ubuntu",
      password: "batch4-secret",
      expiresOn: "2027-01-31",
      note: "",
    },
  });
  assert(cloudServiceId, "không ghi được máy");
  const service = await prisma.cloudService.findUniqueOrThrow({ where: { id: cloudServiceId } });

  let blocked = false;
  try {
    await createCloudRenewalOrder({
      actor: { id: userB.id, email: userB.email },
      serviceId: service.id,
      sku: "KYN-CS-VPS2-1M",
    });
  } catch {
    blocked = true;
  }
  assert(blocked, "khách B tạo được đơn gia hạn máy khách A");
  console.log("PASS ownership từ chối gia hạn máy người khác");

  const renewCalls: string[] = [];
  let expiration = "2027-01-31";
  let paidRenewals = 0;
  let renewMode: "ok" | "timeout" = "ok";
  let machineState = "running";
  const startCalls: string[] = [];
  const stopCalls: string[] = [];
  setOvhTransportForTest(async (input, init) => {
    const url = String(input);
    const method = (init?.method ?? "GET").toUpperCase();
    const body = typeof init?.body === "string" ? init.body : "";
    if (url.endsWith("/auth/time")) return new Response("1700000000");
    if (url.endsWith("/vps")) return jsonResponse([serviceName]);
    if (method === "GET" && url.endsWith("/me/payment/method")) return jsonResponse([11]);
    if (method === "GET" && url.endsWith("/me/payment/method/11")) {
      return jsonResponse({
        paymentMethodId: 11,
        paymentMeanId: 22,
        paymentType: "CREDIT_CARD",
        status: "VALID",
        default: true,
      });
    }
    if (method === "GET" && url.endsWith(`/vps/${serviceName}/serviceInfos`)) {
      return jsonResponse({ serviceId: 99, expiration, renew: { automatic: false } });
    }
    if (method === "GET" && url.split("?")[0]!.endsWith("/service/99/renew")) {
      return jsonResponse([{ renewPeriod: "P1M", strategies: [{ services: [99] }] }]);
    }
    if (method === "POST" && url.endsWith("/service/99/renew")) {
      renewCalls.push(body);
      const payload = JSON.parse(body) as { dryRun?: boolean };
      if (!payload.dryRun && renewMode === "timeout") {
        const error = new Error("timeout");
        error.name = "TimeoutError";
        throw error;
      }
      return jsonResponse({
        orderId: payload.dryRun ? 0 : 555,
        priceWithTax: { value: 4.2, currencyCode: "USD", text: "4.20 USD" },
      });
    }
    if (method === "POST" && url.endsWith("/me/order/555/payWithRegisteredPaymentMean")) {
      paidRenewals += 1;
      expiration = paidRenewals === 1 ? "2027-02-28" : "2027-04-30";
      return jsonResponse({});
    }
    if (method === "GET" && url.endsWith("/me/order/555/status")) return jsonResponse("delivered");
    if (method === "GET" && url.endsWith(`/vps/${serviceName}`)) {
      return jsonResponse({ state: machineState, zone: "ynm", name: serviceName });
    }
    if (url.endsWith("/ips")) return jsonResponse(["203.0.113.84"]);
    if (url.endsWith("/datacenter")) return jsonResponse({ name: "ynm" });
    if (url.endsWith("/images/current")) return jsonResponse({ name: "Ubuntu 24.04" });
    if (method === "POST" && url.endsWith(`/vps/${serviceName}/stop`)) {
      stopCalls.push(url);
      machineState = "stopped";
      return new Response("");
    }
    if (method === "POST" && url.endsWith(`/vps/${serviceName}/start`)) {
      startCalls.push(url);
      machineState = "running";
      return new Response("");
    }
    return jsonResponse({ error: "unexpected", url, method }, 500);
  });

  const created = await createCloudRenewalOrder({
    actor: { id: userA.id, email: userA.email },
    serviceId: service.id,
    sku: "KYN-CS-VPS2-1M",
  });
  const reused = await createCloudRenewalOrder({
    actor: { id: userA.id, email: userA.email },
    serviceId: service.id,
    sku: "KYN-CS-VPS2-1M",
  });
  assert(reused.reused && reused.orderId === created.orderId, "đơn gia hạn chờ thanh toán không được dùng lại");
  const openCount = await prisma.cloudRenewal.count({
    where: { cloudServiceId: service.id, status: { in: ["PENDING_PAYMENT", "PAID", "RENEWING", "UNKNOWN"] } },
  });
  assert(openCount === 1, "tạo trùng lần gia hạn đang mở");
  console.log("PASS không tạo trùng lần gia hạn đang mở");

  await runPaidCloudRenewals();
  assert(renewCalls.filter((body) => body.includes('"dryRun":false')).length === 0, "chưa thanh toán đã gọi gia hạn OVHcloud");
  console.log("PASS chưa thanh toán không gia hạn nhà cung cấp");

  await prisma.order.update({
    where: { id: created.orderId },
    data: { status: "PAID", paidAt: new Date() },
  });
  await runPaidCloudRenewals();
  assert(
    renewCalls.filter((body) => body.includes('"dryRun":false')).length === 0,
    "đơn PAID nhưng payment chưa SUCCEEDED vẫn gia hạn",
  );
  const stillPending = await prisma.cloudRenewal.findFirstOrThrow({ where: { cloudServiceId: service.id } });
  assert(stillPending.status === "PENDING_PAYMENT", "payment chưa SUCCEEDED đã chuyển lần gia hạn");
  console.log("PASS payment chưa SUCCEEDED không gia hạn");

  await markPaid(created.orderId);
  const renewal = await prisma.cloudRenewal.findFirstOrThrow({ where: { cloudServiceId: service.id } });
  await prisma.cloudRenewal.update({ where: { id: renewal.id }, data: { status: "PAID" } });
  await Promise.all([renewPaidCloudService(renewal.id), renewPaidCloudService(renewal.id)]);
  const paidPosts = renewCalls.filter((body) => body.includes('"dryRun":false')).length;
  assert(paidPosts === 1, `gia hạn đồng thời tạo ${paidPosts} đơn OVHcloud`);
  const renewed = await prisma.cloudRenewal.findUniqueOrThrow({ where: { id: renewal.id } });
  assert(renewed.status === "SUCCEEDED", `gia hạn chưa thành công: ${renewed.status} ${renewed.errorNote ?? ""}`);
  const after = await prisma.cloudService.findUniqueOrThrow({ where: { id: service.id } });
  assert(after.expiresAt.toISOString().startsWith("2027-02-28"), "hạn KEYON chưa theo lần gia hạn đã xác minh");
  const renewOp = await prisma.cloudOperation.findUnique({
    where: { idempotencyKey: `cloudops-renew:${renewal.id}` },
  });
  assert(renewOp?.status === "SUCCEEDED", "chưa ghi thao tác gia hạn");
  await runPaidCloudRenewals();
  assert(
    renewCalls.filter((body) => body.includes('"dryRun":false')).length === 1,
    "lần quét sau tạo đơn gia hạn OVHcloud thứ hai",
  );
  console.log("PASS gia hạn sau thanh toán, một lệnh, có lịch sử thao tác");

  const timeoutOrder = await createCloudRenewalOrder({
    actor: { id: userA.id, email: userA.email },
    serviceId: service.id,
    sku: "KYN-CS-VPS2-1M",
  });
  await markPaid(timeoutOrder.orderId);
  renewMode = "timeout";
  const beforeTimeoutExpiry = (await prisma.cloudService.findUniqueOrThrow({ where: { id: service.id } })).expiresAt;
  const beforeTimeout = renewCalls.filter((body) => body.includes('"dryRun":false')).length;
  await runPaidCloudRenewals();
  const timeoutRenewal = await prisma.cloudRenewal.findFirstOrThrow({
    where: { orderItem: { orderId: timeoutOrder.orderId } },
  });
  assert(timeoutRenewal.status === "UNKNOWN", "timeout không chuyển UNKNOWN");
  const afterTimeoutService = await prisma.cloudService.findUniqueOrThrow({ where: { id: service.id } });
  assert(
    afterTimeoutService.expiresAt.getTime() === beforeTimeoutExpiry.getTime(),
    "timeout đã đổi hạn dịch vụ khi chưa xác minh",
  );
  await runPaidCloudRenewals();
  const afterTimeout = renewCalls.filter((body) => body.includes('"dryRun":false')).length;
  assert(afterTimeout === beforeTimeout + 1, "timeout bị gia hạn lại");
  console.log("PASS timeout chuyển UNKNOWN và không đổi hạn");

  expiration = "2027-03-31";
  renewMode = "ok";
  await reconcileCloudRenewal(timeoutRenewal.id);
  const reconciled = await prisma.cloudRenewal.findUniqueOrThrow({ where: { id: timeoutRenewal.id } });
  assert(reconciled.status === "SUCCEEDED", `đối soát chưa hoàn tất: ${reconciled.status}`);
  const reconciledService = await prisma.cloudService.findUniqueOrThrow({ where: { id: service.id } });
  assert(reconciledService.expiresAt.toISOString().startsWith("2027-03-31"), "đối soát chưa cập nhật hạn đã xác minh");
  assert(
    renewCalls.filter((body) => body.includes('"dryRun":false')).length === beforeTimeout + 1,
    "đối soát gửi lại lệnh gia hạn",
  );
  console.log("PASS đối soát cập nhật hạn khi nhà cung cấp đã gia hạn");

  const concurrent = await Promise.allSettled([
    createCloudRenewalOrder({
      actor: { id: userA.id, email: userA.email },
      serviceId: service.id,
      sku: "KYN-CS-VPS2-1M",
    }),
    createCloudRenewalOrder({
      actor: { id: userA.id, email: userA.email },
      serviceId: service.id,
      sku: "KYN-CS-VPS2-1M",
    }),
  ]);
  const openAfterRace = await prisma.cloudRenewal.count({
    where: { cloudServiceId: service.id, status: { in: ["PENDING_PAYMENT", "PAID", "RENEWING", "UNKNOWN"] } },
  });
  assert(openAfterRace === 1, `tạo đồng thời để lại ${openAfterRace} lần gia hạn mở`);
  assert(
    concurrent.every((row) => row.status === "fulfilled"),
    "tạo đồng thời làm hỏng một yêu cầu gia hạn",
  );
  const fulfilled = concurrent.filter((row) => row.status === "fulfilled");
  assert(
    fulfilled[0]?.status === "fulfilled" &&
      fulfilled[1]?.status === "fulfilled" &&
      fulfilled[0].value.orderId === fulfilled[1].value.orderId,
    "tạo đồng thời không dùng chung một đơn gia hạn",
  );
  const leftover = await prisma.cloudRenewal.findFirstOrThrow({
    where: { cloudServiceId: service.id, status: "PENDING_PAYMENT" },
    include: { orderItem: true },
  });
  await prisma.order.update({ where: { id: leftover.orderItem.orderId }, data: { status: "CANCELLED" } });
  await prisma.cloudRenewal.update({
    where: { id: leftover.id },
    data: { status: "FAILED", errorNote: "closed after concurrent create check" },
  });
  console.log("PASS tạo gia hạn đồng thời chỉ giữ một lần mở");

  await prisma.cloudService.update({
    where: { id: service.id },
    data: { expiresAt: new Date(Date.now() - 60_000), status: "ACTIVE" },
  });
  await expireOverdueCloudServices();
  const expired = await prisma.cloudService.findUniqueOrThrow({
    where: { id: service.id },
    include: { resources: true },
  });
  assert(expired.status === "EXPIRED", "máy quá hạn chưa chuyển EXPIRED");
  assert(stopCalls.length === 1, "máy quá hạn chưa bị dừng");
  assert(expired.resources.length === 1, "hết hạn đã xóa lịch sử tài nguyên");
  console.log("PASS hết hạn dừng máy và giữ lịch sử");

  const late = await createCloudRenewalOrder({
    actor: { id: userA.id, email: userA.email },
    serviceId: service.id,
    sku: "KYN-CS-VPS2-1M",
  });
  await markPaid(late.orderId);
  await runPaidCloudRenewals();
  const recovered = await prisma.cloudService.findUniqueOrThrow({ where: { id: service.id } });
  const lateRenewal = await prisma.cloudRenewal.findFirstOrThrow({
    where: { orderItem: { orderId: late.orderId } },
  });
  assert(lateRenewal.status === "SUCCEEDED", `khôi phục sau hạn chưa thành công: ${lateRenewal.status}`);
  assert(recovered.status === "ACTIVE", "thanh toán trễ chưa khôi phục dịch vụ");
  assert(recovered.expiresAt.toISOString().startsWith("2027-04-30"), "khôi phục chưa cập nhật hạn đã xác minh");
  assert(startCalls.length === 1, "máy hết hạn chưa được bật lại sau gia hạn");
  console.log("PASS thanh toán trễ khôi phục dịch vụ sau khi xác minh hạn");

  const firstNotice = await sendCloudRenewalReminders();
  const noticeCount = await prisma.cloudRenewalNotice.count({ where: { cloudServiceId: service.id } });
  const secondNotice = await sendCloudRenewalReminders();
  const noticeCountAgain = await prisma.cloudRenewalNotice.count({ where: { cloudServiceId: service.id } });
  assert(firstNotice >= 0 && secondNotice >= 0, "không gửi được thông báo vòng đời");
  assert(noticeCountAgain === noticeCount, "thông báo vòng đời bị gửi trùng");
  console.log("PASS thông báo vòng đời không gửi trùng");

  const saleAfter = await prisma.productVariant.findFirstOrThrow({ where: { id: variant.id } });
  assert(saleAfter.priceVnd === saleBefore, "giá bán bị đổi trong kiểm tra gia hạn");

  setOvhTransportForTest(null);
  console.log("CLOUDOPS_BATCH4_EXIT_PASS");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    setOvhTransportForTest(null);
    await getEmailQueue().close().catch(() => undefined);
    await getPaymentQueue().close().catch(() => undefined);
    await getFulfillmentQueue().close().catch(() => undefined);
    await getRedisConnection().quit().catch(() => undefined);
    await prisma.$disconnect();
    process.exit(process.exitCode ?? 0);
  });

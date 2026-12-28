/**
 * Exit: CloudOps Phase 8 renewal, expiry, reconciliation.
 * Run from web/: npx tsx --env-file=.env.local --env-file=.env scripts/cloudops-phase8-exit.ts
 */
import { readFileSync } from "fs";
import { prisma } from "../src/lib/db";
import { setOvhTransportForTest } from "../src/server/cloudops/ovh-client";
import { recordCloudOpsHandoff } from "../src/server/cloudops/handoff";
import { createCloudRenewalOrder } from "../src/server/cloudops/renewal";
import {
  expireOverdueCloudServices,
  runPaidCloudRenewals,
  sendCloudRenewalReminders,
} from "../src/server/cloudops/renewal";
import { runPaidCloudAutoProvisions } from "../src/server/cloudops/auto-provision";
import { syncCloudOpsResources } from "../src/server/cloudops/sync";
import { runCustomerCloudPower } from "../src/server/cloudops/power";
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

async function main() {
  process.env.CLOUDOPS_LIVE_RENEWAL = "1";
  const databaseUrl = process.env.DATABASE_URL ?? "";
  const localDb = databaseUrl.includes("localhost") || databaseUrl.includes("127.0.0.1");
  if (!localDb) {
    console.log("PHASE8_EXIT_REFUSE not a local database");
    return;
  }

  for (const file of [
    "src/server/payment/money.ts",
    "src/app/api/webhooks/sepay/route.ts",
    "src/server/fulfillment/engine.ts",
  ]) {
    const text = readFileSync(file, "utf8");
    assert(!text.includes("renewPaidCloudService") && !text.includes("ovhRenewCall"), `${file} gọi gia hạn`);
  }
  const worker = readFileSync("scripts/worker.ts", "utf8");
  assert(worker.includes("startCloudOpsRenewalSweeper"), "worker chưa chạy gia hạn");
  console.log("PASS webhook và fulfillment không gọi gia hạn OVHcloud");

  process.env.OVH_APPLICATION_KEY = "phase8-ak";
  process.env.OVH_APPLICATION_SECRET = "phase8-as";
  process.env.OVH_CONSUMER_KEY = "phase8-ck";
  process.env.CLOUDOPS_AUTO_PROVISION = "1";

  const stamp = Date.now();
  const userA = await prisma.user.create({
    data: { email: `cloudops-p8-a-${stamp}@example.com`, passwordHash: "phase8", role: "CUSTOMER" },
  });
  const userB = await prisma.user.create({
    data: { email: `cloudops-p8-b-${stamp}@example.com`, passwordHash: "phase8", role: "CUSTOMER" },
  });
  const variant = await prisma.productVariant.findFirst({ where: { sku: "KYN-CS-VPS2-1M", active: true } });
  if (!variant) throw new Error("thiếu SKU pilot local");

  const order = await prisma.order.create({
    data: {
      code: `KO-P8-${stamp}`,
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
  const serviceName = `vps-phase8-${stamp}.example`;
  const cloudServiceId = await recordCloudOpsHandoff({
    orderItemId: order.items[0]!.id,
    record: {
      kind: "cloudops_vps",
      serviceName,
      ipv4: "203.0.113.80",
      os: "Ubuntu 24.04",
      datacenter: "Mumbai",
      username: "ubuntu",
      password: "phase8-secret",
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
  console.log("PASS khách B không gia hạn máy khách A");

  const renewCalls: string[] = [];
  let expiration = "2027-01-31";
  let renewMode: "ok" | "timeout" = "ok";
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
      expiration = "2027-02-28";
      return jsonResponse({});
    }
    if (method === "GET" && url.endsWith("/me/order/555/status")) return jsonResponse("delivered");
    if (method === "GET" && url.endsWith(`/vps/${serviceName}`)) {
      return jsonResponse({ state: "running", zone: "ynm", name: serviceName });
    }
    if (url.endsWith("/ips")) return jsonResponse(["203.0.113.80"]);
    if (url.endsWith("/datacenter")) return jsonResponse({ name: "ynm" });
    if (url.endsWith("/images/current")) return jsonResponse({ name: "Ubuntu 24.04" });
    if (method === "POST" && url.includes(`/vps/${serviceName}/`)) return new Response("");
    return jsonResponse({ error: "unexpected", url, method }, 500);
  });

  const created = await createCloudRenewalOrder({
    actor: { id: userA.id, email: userA.email },
    serviceId: service.id,
    sku: "KYN-CS-VPS2-1M",
  });
  const renewal = await prisma.cloudRenewal.findFirstOrThrow({
    where: { cloudServiceId: service.id },
    include: { orderItem: true },
  });
  assert(renewal.status === "PENDING_PAYMENT", "đơn gia hạn chưa chờ thanh toán");
  await runPaidCloudRenewals();
  assert(renewCalls.length === 0, "đơn chưa thanh toán đã gọi gia hạn OVHcloud");
  const provision = await prisma.cloudProvisionAttempt.findUnique({
    where: { orderItemId: renewal.orderItemId },
  });
  assert(!provision, "đơn gia hạn tạo lần cấp phát máy");
  console.log("PASS đơn gia hạn chưa thanh toán không gọi OVHcloud");

  await prisma.order.update({
    where: { id: created.orderId },
    data: { status: "PAID", paidAt: new Date() },
  });
  await prisma.payment.updateMany({
    where: { orderId: created.orderId },
    data: { status: "SUCCEEDED", succeededAt: new Date() },
  });
  await prisma.fulfillmentJob.create({
    data: {
      orderId: created.orderId,
      orderItemId: renewal.orderItemId,
      strategy: "MANUAL",
      status: "WAITING_HUMAN",
    },
  });
  await runPaidCloudAutoProvisions();
  const provisionAfter = await prisma.cloudProvisionAttempt.findUnique({
    where: { orderItemId: renewal.orderItemId },
  });
  assert(!provisionAfter, "worker cấp phát máy mới cho đơn gia hạn");

  await runPaidCloudRenewals();
  const paidRenewPosts = renewCalls.filter((body) => body.includes('"dryRun":false')).length;
  assert(paidRenewPosts === 1, "gia hạn đã thanh toán không tạo đúng một đơn OVHcloud");
  const renewed = await prisma.cloudRenewal.findUniqueOrThrow({ where: { id: renewal.id } });
  assert(renewed.status === "SUCCEEDED", `gia hạn chưa thành công: ${renewed.status} ${renewed.errorNote ?? ""}`);
  const after = await prisma.cloudService.findUniqueOrThrow({ where: { id: service.id } });
  assert(after.expiresAt.toISOString().startsWith("2027-02-28"), "hạn KEYON chưa được kéo theo lần gia hạn đã trả");
  await runPaidCloudRenewals();
  const paidRenewPostsAgain = renewCalls.filter((body) => body.includes('"dryRun":false')).length;
  assert(paidRenewPostsAgain === 1, "lần quét sau tạo đơn gia hạn OVHcloud thứ hai");
  console.log("PASS gia hạn đã thanh toán chỉ tạo một đơn OVHcloud");

  const timeoutOrder = await createCloudRenewalOrder({
    actor: { id: userA.id, email: userA.email },
    serviceId: service.id,
    sku: "KYN-CS-VPS2-1M",
  });
  await prisma.order.update({
    where: { id: timeoutOrder.orderId },
    data: { status: "PAID", paidAt: new Date() },
  });
  await prisma.payment.updateMany({
    where: { orderId: timeoutOrder.orderId },
    data: { status: "SUCCEEDED", succeededAt: new Date() },
  });
  renewMode = "timeout";
  const beforeTimeout = renewCalls.filter((body) => body.includes('"dryRun":false')).length;
  await runPaidCloudRenewals();
  const timeoutRenewal = await prisma.cloudRenewal.findFirstOrThrow({
    where: { orderItem: { orderId: timeoutOrder.orderId } },
  });
  assert(timeoutRenewal.status === "UNKNOWN", "timeout không chuyển UNKNOWN");
  await runPaidCloudRenewals();
  const afterTimeout = renewCalls.filter((body) => body.includes('"dryRun":false')).length;
  assert(afterTimeout === beforeTimeout + 1, "timeout bị gia hạn lại");
  console.log("PASS timeout gia hạn chỉ đối soát");

  await prisma.cloudRenewal.update({
    where: { id: timeoutRenewal.id },
    data: { status: "FAILED", renewStartedAt: null, errorNote: "closed for expiry test" },
  });
  await prisma.order.update({ where: { id: timeoutOrder.orderId }, data: { status: "CANCELLED" } });
  process.env.CLOUDOPS_LIVE_LIFECYCLE = "1";
  await prisma.cloudService.update({
    where: { id: service.id },
    data: { expiresAt: new Date(Date.now() - 60_000), status: "ACTIVE" },
  });
  const stopCalls: string[] = [];
  setOvhTransportForTest(async (input, init) => {
    const url = String(input);
    const method = (init?.method ?? "GET").toUpperCase();
    if (url.endsWith("/auth/time")) return new Response("1700000000");
    if (method === "POST" && url.endsWith(`/vps/${serviceName}/stop`)) {
      stopCalls.push(url);
      return new Response("");
    }
    return jsonResponse({});
  });
  await expireOverdueCloudServices();
  const expired = await prisma.cloudService.findUniqueOrThrow({ where: { id: service.id } });
  assert(expired.status === "EXPIRED", "máy quá hạn chưa chuyển EXPIRED");
  assert(stopCalls.length === 1, "máy quá hạn chưa bị dừng");
  const power = await runCustomerCloudPower({
    actor: { id: userA.id, email: userA.email },
    serviceId: service.id,
    action: "start",
  });
  assert(!power.ok, "máy hết hạn vẫn bật được");
  console.log("PASS quá hạn dừng máy và chặn bật lại");

  await prisma.cloudService.update({
    where: { id: service.id },
    data: { expiresAt: new Date("2027-01-31T23:59:59.000Z"), status: "ACTIVE" },
  });
  setOvhTransportForTest(async (input) => {
    const url = String(input);
    if (url.endsWith("/auth/time")) return new Response("1700000000");
    if (url.endsWith("/me")) return jsonResponse({ nichandle: "hidden" });
    if (url.endsWith("/vps")) return jsonResponse([serviceName]);
    if (url.endsWith(`/vps/${serviceName}`)) return jsonResponse({ state: "running", zone: "ynm" });
    if (url.endsWith("/ips")) return jsonResponse(["203.0.113.80"]);
    if (url.endsWith("/serviceInfos")) return jsonResponse({ expiration: "2027-06-01", serviceId: 99 });
    if (url.endsWith("/datacenter")) return jsonResponse({ name: "ynm" });
    if (url.endsWith("/images/current")) return jsonResponse({ name: "Ubuntu 24.04" });
    return jsonResponse({ error: "unexpected" }, 500);
  });
  await syncCloudOpsResources();
  const synced = await prisma.cloudService.findUniqueOrThrow({ where: { id: service.id } });
  assert(synced.expiresAt.toISOString().startsWith("2027-01-31"), "đồng bộ tự kéo dài hạn KEYON");
  console.log("PASS hạn OVHcloud dài hơn không tự đổi hạn KEYON");

  await prisma.cloudService.update({
    where: { id: service.id },
    data: { expiresAt: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000), status: "ACTIVE" },
  });
  const firstNotice = await sendCloudRenewalReminders();
  const secondNotice = await sendCloudRenewalReminders();
  assert(firstNotice >= 1, "chưa gửi nhắc gia hạn");
  assert(secondNotice === 0, "nhắc gia hạn bị gửi lặp");
  console.log("PASS nhắc gia hạn gửi một lần");

  setOvhTransportForTest(null);
  console.log("CLOUDOPS_PHASE8_EXIT_PASS");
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

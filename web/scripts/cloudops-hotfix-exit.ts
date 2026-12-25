/**
 * Focused CloudOps safety and product hotfix checks.
 * Run from web/: npx tsx --env-file=.env.local --env-file=.env scripts/cloudops-hotfix-exit.ts
 * Uses local DB and mock OVH transport only. Does not call the real provider.
 */
import { prisma } from "../src/lib/db";
import {
  decryptCloudOpsSecret,
  decryptPayload,
  encryptCloudOpsSecret,
  encryptPayload,
} from "../src/lib/crypto";
import { nextOrderCode } from "../src/lib/audit";
import { setOvhTransportForTest } from "../src/server/cloudops/ovh-client";
import { provisionPaidCloudOrder } from "../src/server/cloudops/provision";
import {
  expireOverdueCloudServices,
  renewPaidCloudService,
  reconcileCloudRenewal,
  retryFailedCloudRenewal,
  runPaidCloudRenewals,
} from "../src/server/cloudops/renewal";
import { runCustomerCloudPower } from "../src/server/cloudops/power";
import { restoreCustomerCloudBackup, runCustomerCloudSnapshot } from "../src/server/cloudops/recovery";
import { syncCloudOpsResources } from "../src/server/cloudops/sync";
import { reconcileAdminCloudOperation } from "../src/server/cloudops/admin-reconcile";
import { cloudOpsPaymentBlockReason, cloudOpsPaymentVerified } from "../src/server/cloudops/payment-gate";
import {
  cloudCustomerProvisionLabel,
  cloudCustomerResourceVerified,
} from "../src/server/cloudops/provision-view";
import { cloudOpsFamilyAllowsVpsWorkflow } from "../src/server/cloudops/family";
import { loadCloudOpsOrders } from "../src/server/cloudops/admin-query";
import { shutdownWorkerRuntime } from "../src/server/queue/shutdown";
import { CLOUDOPS_PROVIDER_ACCOUNT_ID } from "../src/server/cloudops/ovh-client";
import {
  cloudOpsLiveLifecycleEnabled,
  cloudOpsLiveProvisionEnabled,
  cloudOpsLiveRenewalEnabled,
} from "../src/server/cloudops/gates";

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(body == null ? "" : JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function localDatabase() {
  const url = process.env.DATABASE_URL ?? "";
  return url.includes("localhost") || url.includes("127.0.0.1");
}

async function main() {
  if (!localDatabase()) {
    console.log("HOTFIX_EXIT_REFUSE not a local database");
    return;
  }

  const previous = {
    provision: process.env.CLOUDOPS_LIVE_PROVISION,
    renewal: process.env.CLOUDOPS_LIVE_RENEWAL,
    lifecycle: process.env.CLOUDOPS_LIVE_LIFECYCLE,
    auto: process.env.CLOUDOPS_AUTO_PROVISION,
    reinstall: process.env.CLOUDOPS_REINSTALL,
    cloudKey: process.env.CLOUDOPS_CREDENTIAL_ENCRYPTION_KEY,
    ovhKey: process.env.OVH_APPLICATION_KEY,
    ovhSecret: process.env.OVH_APPLICATION_SECRET,
    ovhConsumer: process.env.OVH_CONSUMER_KEY,
  };
  const credential = await prisma.cloudProviderCredential.findUnique({
    where: { providerAccountId: CLOUDOPS_PROVIDER_ACCOUNT_ID },
  });
  let createdTempCredential = false;

  const calls: string[] = [];
  setOvhTransportForTest(async (input, init) => {
    const url = String(input);
    const method = (init?.method ?? "GET").toUpperCase();
    calls.push(`${method} ${url}`);
    if (url.endsWith("/auth/time")) return new Response("1700000000");
    if (method === "GET" && url.endsWith("/me")) return jsonResponse({ nichandle: "hidden" });
    if (method === "GET" && /\/vps\/[^/]+$/.test(url)) {
      return jsonResponse({ state: "running", name: url.split("/vps/")[1] });
    }
    if (method === "GET" && url.endsWith("/ips")) return jsonResponse(["203.0.113.80"]);
    if (method === "GET" && url.endsWith("/serviceInfos")) return jsonResponse({ expiration: "2027-01-31", serviceId: 44 });
    if (method === "GET" && url.endsWith("/tasks")) return jsonResponse([91]);
    if (method === "GET" && url.endsWith("/tasks/91")) {
      return jsonResponse({ id: 91, function: "restoreSnapshot", state: "done", date: "2020-01-01T00:00:00Z" });
    }
    if (method === "POST") return jsonResponse({ orderId: 1 });
    return jsonResponse({ error: "unexpected" }, 500);
  });

  delete process.env.OVH_APPLICATION_KEY;
  delete process.env.OVH_APPLICATION_SECRET;
  delete process.env.OVH_CONSUMER_KEY;
  if (!credential) {
    await prisma.cloudProviderCredential.create({
      data: {
        id: "cloudops-ovh-we-cred",
        providerAccountId: CLOUDOPS_PROVIDER_ACCOUNT_ID,
        applicationKeyEnc: encryptPayload("hotfix-ak"),
        applicationSecretEnc: encryptPayload("hotfix-as"),
        consumerKeyEnc: encryptPayload("hotfix-ck"),
      },
    });
    createdTempCredential = true;
  }
  process.env.CLOUDOPS_LIVE_PROVISION = "0";
  process.env.CLOUDOPS_LIVE_RENEWAL = "0";
  process.env.CLOUDOPS_LIVE_LIFECYCLE = "0";
  process.env.CLOUDOPS_AUTO_PROVISION = "0";
  process.env.CLOUDOPS_REINSTALL = "0";

  assert(!cloudOpsLiveProvisionEnabled(), "provision default");
  assert(!cloudOpsLiveRenewalEnabled(), "renewal default");
  assert(!cloudOpsLiveLifecycleEnabled(), "lifecycle default");

  const stamp = Date.now();
  const user = await prisma.user.create({
    data: { email: `cloudops-hotfix-${stamp}@example.com`, passwordHash: "hotfix", role: "CUSTOMER" },
  });
  const variant = await prisma.productVariant.findFirst({ where: { sku: "KYN-CS-VPS2-1M", active: true } });
  if (!variant) throw new Error("thiếu SKU pilot local");
  const account = await prisma.cloudProviderAccount.findUnique({ where: { id: CLOUDOPS_PROVIDER_ACCOUNT_ID } });
  if (!account) throw new Error("thiếu tài khoản provider local");

  async function createPaidCloudOrder(suffix: string, payment: "SUCCEEDED" | "AWAITING" | "NONE") {
    const order = await prisma.order.create({
      data: {
        code: `HF-${suffix}-${stamp}`,
        email: user.email,
        userId: user.id,
        status: "PAID",
        paidAt: new Date(),
        totalVnd: variant!.priceVnd,
        items: {
          create: {
            variantId: variant!.id,
            quantity: 1,
            unitPriceVnd: variant!.priceVnd,
            title: "VPS hotfix",
          },
        },
      },
      include: { items: true },
    });
    if (payment !== "NONE") {
      await prisma.payment.create({
        data: {
          orderId: order.id,
          provider: "stub",
          paymentReference: `pay-hf-${suffix}-${stamp}`,
          amountVnd: variant!.priceVnd,
          status: payment,
          succeededAt: payment === "SUCCEEDED" ? new Date() : null,
        },
      });
    }
    await prisma.fulfillmentJob.create({
      data: {
        orderId: order.id,
        orderItemId: order.items[0]!.id,
        strategy: "MANUAL",
        status: "WAITING_HUMAN",
      },
    });
    return order;
  }

  const createdOrderIds: string[] = [];
  const createdServiceIds: string[] = [];

  try {
    assert(
      !cloudOpsPaymentVerified({ status: "PAID", paidAt: new Date(), payments: [] }),
      "đơn paidAt không có payment vẫn qua cổng",
    );
    assert(
      !cloudOpsPaymentVerified({ status: "PAID", paidAt: new Date() }),
      "thiếu danh sách payment vẫn qua cổng",
    );
    assert(
      cloudOpsPaymentVerified({
        status: "PAID",
        paidAt: new Date(),
        payments: [{ status: "SUCCEEDED" }],
      }),
      "payment SUCCEEDED bị từ chối",
    );
    assert(
      cloudOpsPaymentBlockReason({
        status: "FULFILLING",
        paidAt: new Date(),
        payments: [{ status: "AWAITING" }],
      }) === "Thanh toán chưa thành công",
      "payment AWAITING không bị chặn",
    );
    console.log("PASS payment gate");

    const unpaidProvision = await createPaidCloudOrder("nopay", "NONE");
    createdOrderIds.push(unpaidProvision.id);
    const unpaidResult = await provisionPaidCloudOrder(unpaidProvision.items[0]!.id);
    assert(unpaidResult.status === "FAILED", "đơn không có payment vẫn cấp phát");
    assert(calls.every((call) => !call.includes("/order/cart")), "đơn không có payment đã gọi cart");
    console.log("PASS payment gate chặn cấp phát khi không có Payment SUCCEEDED");

    const gatedOrder = await createPaidCloudOrder("prov", "SUCCEEDED");
    createdOrderIds.push(gatedOrder.id);
    const beforeCart = calls.filter((call) => call.startsWith("POST ") && call.includes("/order/cart")).length;
    const gated = await provisionPaidCloudOrder(gatedOrder.items[0]!.id);
    assert(gated.note === "Cấp phát live đang tắt", `provision OFF note: ${gated.note}`);
    assert(
      calls.filter((call) => call.startsWith("POST ") && call.includes("/order/cart")).length === beforeCart,
      "provision OFF vẫn tạo VPS",
    );
    console.log("PASS provision OFF không tạo VPS");

    const serviceOrder = await createPaidCloudOrder("svc", "SUCCEEDED");
    createdOrderIds.push(serviceOrder.id);
    const service = await prisma.cloudService.create({
      data: {
        orderItemId: serviceOrder.items[0]!.id,
        orderId: serviceOrder.id,
        userId: user.id,
        customerEmail: user.email,
        sku: variant.sku,
        family: "VPS",
        planCode: "vps-2027-model2",
        osImage: "Ubuntu 24.04",
        datacenter: "YNM",
        status: "ACTIVE",
        salePriceVnd: variant.priceVnd,
        costVnd: variant.costVnd,
        startsAt: new Date(),
        expiresAt: new Date(Date.now() + 86400000),
        resources: {
          create: {
            providerAccountId: CLOUDOPS_PROVIDER_ACCOUNT_ID,
            providerResourceId: `vps-hotfix-${stamp}.example`,
            ipv4: "203.0.113.80",
            region: "YNM",
            osImage: "Ubuntu 24.04",
            hostname: `vps-hotfix-${stamp}.example`,
            status: "SYNCED",
            providerState: "running",
          },
        },
      },
      include: { resources: true },
    });
    createdServiceIds.push(service.id);

    const renewalOrder = await createPaidCloudOrder("renew", "SUCCEEDED");
    createdOrderIds.push(renewalOrder.id);
    const renewal = await prisma.cloudRenewal.create({
      data: {
        cloudServiceId: service.id,
        orderItemId: renewalOrder.items[0]!.id,
        sku: variant.sku,
        duration: "P1M",
        status: "PAID",
        previousExpiresAt: service.expiresAt,
      },
    });
    const renewPosts = () => calls.filter((call) => call.startsWith("POST ") && call.includes("/renew")).length;
    await renewPaidCloudService(renewal.id);
    const renewalOff = await prisma.cloudRenewal.findUniqueOrThrow({ where: { id: renewal.id } });
    assert(renewalOff.status === "PAID", `renewal OFF đổi trạng thái ${renewalOff.status}`);
    assert(renewPosts() === 0, "renewal OFF vẫn gọi gia hạn");
    let retryBlocked = false;
    try {
      await retryFailedCloudRenewal(renewal.id);
    } catch (error) {
      retryBlocked = error instanceof Error && error.message.includes("Gia hạn live đang tắt");
    }
    assert(retryBlocked, "retry không bị cổng gia hạn chặn");
    assert(renewPosts() === 0, "retry OFF vẫn gọi gia hạn");
    console.log("PASS renewal OFF và retry không gia hạn VPS");

    process.env.CLOUDOPS_LIVE_PROVISION = "1";
    process.env.CLOUDOPS_LIVE_RENEWAL = "0";
    await renewPaidCloudService(renewal.id);
    assert(renewPosts() === 0, "bật provision đã mở gia hạn");
    console.log("PASS cổng provision không mở gia hạn");

    await prisma.cloudRenewal.update({
      where: { id: renewal.id },
      data: { status: "UNKNOWN", renewStartedAt: new Date() },
    });
    process.env.CLOUDOPS_LIVE_RENEWAL = "1";
    const postsBeforeUnknown = renewPosts();
    await renewPaidCloudService(renewal.id);
    assert(renewPosts() === postsBeforeUnknown, "UNKNOWN bị gửi lại lệnh gia hạn");
    const unknownAfter = await prisma.cloudRenewal.findUniqueOrThrow({ where: { id: renewal.id } });
    assert(unknownAfter.status !== "SUCCEEDED" || unknownAfter.renewedUntil, "UNKNOWN bị đánh SUCCEEDED thiếu bằng chứng hạn");
    console.log("PASS UNKNOWN không tự gửi lại");

    process.env.CLOUDOPS_LIVE_PROVISION = "1";
    process.env.CLOUDOPS_LIVE_RENEWAL = "1";
    process.env.CLOUDOPS_LIVE_LIFECYCLE = "0";
    const power = await runCustomerCloudPower({
      actor: { id: user.id, email: user.email },
      serviceId: service.id,
      action: "stop",
    });
    assert(!power.ok && "error" in power && power.error === "Thao tác vòng đời máy đang tắt", "lifecycle OFF vẫn cho stop từ thao tác máy");
    console.log("PASS lifecycle OFF chặn stop kể cả khi provision và renewal bật");

    process.env.CLOUDOPS_LIVE_RENEWAL = "0";
    process.env.CLOUDOPS_LIVE_LIFECYCLE = "0";
    await prisma.cloudService.update({
      where: { id: service.id },
      data: { status: "ACTIVE", expiresAt: new Date(Date.now() - 60_000) },
    });
    const otherOverdue = await prisma.cloudService.count({
      where: {
        family: "VPS",
        status: "ACTIVE",
        expiresAt: { lt: new Date() },
        id: { not: service.id },
      },
    });
    assert(otherOverdue === 0, "có máy local khác quá hạn, không chạy expire toàn cục trong test");
    const stopsBefore = calls.filter((call) => call.startsWith("POST ") && call.endsWith("/stop")).length;
    const expired = await expireOverdueCloudServices();
    const expiredRow = await prisma.cloudService.findUniqueOrThrow({ where: { id: service.id } });
    assert(expiredRow.status === "EXPIRED", "hết hạn chưa cập nhật DB local");
    assert(
      calls.filter((call) => call.startsWith("POST ") && call.endsWith("/stop")).length === stopsBefore,
      "lifecycle OFF vẫn stop VPS",
    );
    assert(expired.stopped === 0, "lifecycle OFF vẫn đếm stop");
    console.log("PASS lifecycle OFF không stop VPS, DB local vẫn cập nhật");

    await prisma.cloudService.update({
      where: { id: service.id },
      data: { status: "ACTIVE", expiresAt: new Date(Date.now() + 86400000) },
    });
    const postsBeforeLifecycle = calls.filter((call) => call.startsWith("POST ")).length;
    const snapshot = await runCustomerCloudSnapshot({
      actor: { id: user.id, email: user.email },
      serviceId: service.id,
      action: "create",
      confirm: true,
    });
    const restoreCall = await restoreCustomerCloudBackup({
      actor: { id: user.id, email: user.email },
      serviceId: service.id,
      restorePoint: "2026-12-01",
      confirm: true,
    });
    assert(!snapshot.ok && "error" in snapshot && snapshot.error === "Thao tác vòng đời máy đang tắt", "lifecycle OFF vẫn cho snapshot");
    assert(!restoreCall.ok && "error" in restoreCall && restoreCall.error === "Thao tác vòng đời máy đang tắt", "lifecycle OFF vẫn cho restore");
    assert(calls.filter((call) => call.startsWith("POST ")).length === postsBeforeLifecycle, "lifecycle OFF vẫn gửi lệnh snapshot/restore");
    const workerPosts = calls.filter((call) => call.startsWith("POST ") && (call.includes("/renew") || call.endsWith("/stop"))).length;
    await runPaidCloudRenewals();
    assert(
      calls.filter((call) => call.startsWith("POST ") && (call.includes("/renew") || call.endsWith("/stop"))).length === workerPosts,
      "worker gia hạn bypass cổng",
    );
    console.log("PASS lifecycle OFF chặn snapshot/restore và worker không bypass cổng");

    process.env.CLOUDOPS_LIVE_PROVISION = "0";
    process.env.CLOUDOPS_LIVE_RENEWAL = "0";
    process.env.CLOUDOPS_LIVE_LIFECYCLE = "0";
    const getsBefore = calls.filter((call) => call.startsWith("GET ")).length;
    await reconcileCloudRenewal(renewal.id);
    const sync = await syncCloudOpsResources();
    assert(calls.filter((call) => call.startsWith("GET ")).length > getsBefore, "read-only không chạy khi live gate OFF");
    assert(sync.configured, "sync read-only không chạy");
    console.log("PASS read-only vẫn chạy khi live gate OFF");

    const restoreOp = await prisma.cloudOperation.create({
      data: {
        type: "BACKUP_RESTORE",
        status: "RUNNING",
        idempotencyKey: `hotfix-restore-${stamp}`,
        actorSource: "CUSTOMER",
        cloudServiceId: service.id,
        cloudResourceId: service.resources[0]!.id,
        providerResourceId: service.resources[0]!.providerResourceId,
        startedAt: new Date(Date.now() - 10_000),
      },
    });
    const restore = await reconcileAdminCloudOperation(restoreOp.id);
    assert(restore.status !== "SUCCEEDED", "restore bị SUCCEEDED chỉ vì máy đang chạy");
    assert((restore.reconciliationNote ?? "").includes("Không gửi lại"), "restore không ghi lý do đối soát");
    console.log("PASS restore reconcile không SUCCEEDED chỉ vì máy running");

    assert(
      cloudCustomerProvisionLabel({
        orderStatus: "PAID",
        paid: true,
        hasService: true,
        hasDelivery: true,
        resourceReady: false,
      }) !== "Đã sẵn sàng",
      "CloudService tồn tại đã hiện sẵn sàng",
    );
    assert(
      cloudCustomerProvisionLabel({
        orderStatus: "COMPLETED",
        paid: true,
        hasService: true,
        hasDelivery: true,
        resourceReady: true,
      }) === "Đã sẵn sàng",
      "máy đã xác minh không hiện sẵn sàng",
    );
    assert(
      !cloudCustomerResourceVerified({ status: "RECORDED", providerState: "running", ipv4: "203.0.113.80" }),
      "resource chưa SYNCED bị coi READY",
    );
    assert(
      cloudCustomerResourceVerified({ status: "SYNCED", providerState: "running", ipv4: "203.0.113.80" }),
      "resource đã xác minh không READY",
    );
    console.log("PASS nhãn READY");

    assert(cloudOpsFamilyAllowsVpsWorkflow("VPS"), "family VPS bị chặn");
    assert(!cloudOpsFamilyAllowsVpsWorkflow(null), "family null vẫn đi tiếp");
    assert(!cloudOpsFamilyAllowsVpsWorkflow(undefined), "family undefined vẫn đi tiếp");
    assert(!cloudOpsFamilyAllowsVpsWorkflow("DEDICATED"), "family Dedicated đi vào workflow VPS");
    console.log("PASS family validation");

    const previousDelivery = process.env.DELIVERY_ENCRYPTION_KEY;
    assert(previousDelivery && previousDelivery.length >= 32, "thiếu DELIVERY_ENCRYPTION_KEY local");
    const legacy = encryptPayload("legacy-secret");
    delete process.env.CLOUDOPS_CREDENTIAL_ENCRYPTION_KEY;
    assert(decryptCloudOpsSecret(legacy) === "legacy-secret", "không đọc được credential legacy");
    process.env.CLOUDOPS_CREDENTIAL_ENCRYPTION_KEY = "short";
    let shortFailed = false;
    try {
      encryptCloudOpsSecret("x");
    } catch {
      shortFailed = true;
    }
    assert(shortFailed, "key ngắn không fail closed");
    process.env.CLOUDOPS_CREDENTIAL_ENCRYPTION_KEY = "cloudops-credential-key-32chars!!";
    const sealed = encryptCloudOpsSecret("next-secret");
    assert(sealed.startsWith("ck1."), "credential mới không dùng prefix CloudOps");
    assert(decryptCloudOpsSecret(sealed) === "next-secret", "không giải mã credential mới");
    assert(decryptCloudOpsSecret(legacy) === "legacy-secret", "mất khả năng đọc credential cũ sau khi có key mới");
    let legacyDeliveryStill = false;
    try {
      legacyDeliveryStill = decryptPayload(legacy) === "legacy-secret";
    } catch {
      legacyDeliveryStill = false;
    }
    assert(legacyDeliveryStill, "delivery decrypt legacy bị hỏng");
    console.log("PASS encryption compatibility");

    const codes = await Promise.all(Array.from({ length: 8 }, () => nextOrderCode()));
    assert(new Set(codes).size === codes.length, "nextOrderCode đồng thời bị trùng");
    assert(codes.every((code) => /^KO[0-9]{6,}$/.test(code)), "định dạng mã đơn đổi");
    const concurrentOrders = await Promise.all(
      Array.from({ length: 6 }, async (_, index) => {
        const code = await nextOrderCode();
        return prisma.order.create({
          data: {
            code,
            email: `cloudops-hotfix-order-${stamp}-${index}@example.com`,
            status: "PENDING_PAYMENT",
            totalVnd: 1000,
          },
        });
      }),
    );
    createdOrderIds.push(...concurrentOrders.map((row) => row.id));
    const checkoutCodes = concurrentOrders.map((row) => row.code);
    assert(new Set(checkoutCodes).size === checkoutCodes.length, "tạo đơn đồng thời trùng mã");
    console.log("PASS tạo đơn đồng thời không trùng mã");

    const vpsOrders = await loadCloudOpsOrders({
      section: "orders",
      q: "",
      status: "",
      type: "",
      family: "VPS",
      page: 1,
    });
    const dedicatedOrders = await loadCloudOpsOrders({
      section: "orders",
      q: "",
      status: "",
      type: "",
      family: "DEDICATED",
      page: 1,
    });
    assert(
      vpsOrders.rows.every((row) => !row.cloudService || row.cloudService.family === "VPS" || row.variant.sku.startsWith("KYN-CS-")),
      "filter VPS trả dòng không thuộc CloudOps",
    );
    assert(vpsOrders.total >= vpsOrders.rows.length, "count VPS nhỏ hơn trang");
    assert(dedicatedOrders.total === dedicatedOrders.rows.length || dedicatedOrders.total >= dedicatedOrders.rows.length, "count Dedicated lệch");
    console.log("PASS admin orders family filter");

    let stopped = 0;
    let closed = 0;
    const exits: number[] = [];
    await shutdownWorkerRuntime({
      stopAccepting: [() => { stopped += 1; }],
      closeWorkers: async () => {
        closed += 1;
      },
      closeResources: async () => {
        closed += 1;
      },
      timeoutMs: 200,
      exit: (code) => exits.push(code),
    });
    assert(stopped === 1 && closed === 2 && exits[0] === 0, "graceful shutdown không đóng đủ");
    const timeoutExits: number[] = [];
    await Promise.race([
      shutdownWorkerRuntime({
        stopAccepting: [],
        closeWorkers: () => new Promise(() => undefined),
        closeResources: async () => undefined,
        timeoutMs: 30,
        exit: (code) => timeoutExits.push(code),
      }),
      new Promise((resolve) => setTimeout(resolve, 80)),
    ]);
    assert(timeoutExits[0] === 1, "shutdown không có timeout fallback");
    console.log("PASS worker graceful shutdown");
  } finally {
    setOvhTransportForTest(null);
    if (credential) {
      await prisma.cloudProviderCredential.update({
        where: { id: credential.id },
        data: {
          applicationKeyEnc: credential.applicationKeyEnc,
          applicationSecretEnc: credential.applicationSecretEnc,
          consumerKeyEnc: credential.consumerKeyEnc,
        },
      });
    } else if (createdTempCredential) {
      await prisma.cloudProviderCredential.deleteMany({
        where: { providerAccountId: CLOUDOPS_PROVIDER_ACCOUNT_ID },
      });
    }
    for (const serviceId of createdServiceIds) {
      await prisma.cloudOperation.deleteMany({ where: { cloudServiceId: serviceId } });
      await prisma.cloudRenewal.deleteMany({ where: { cloudServiceId: serviceId } });
      await prisma.cloudUsageRecord.deleteMany({ where: { cloudServiceId: serviceId } });
      await prisma.cloudResource.deleteMany({ where: { cloudServiceId: serviceId } });
      await prisma.cloudService.deleteMany({ where: { id: serviceId } });
    }
    for (const orderId of createdOrderIds) {
      await prisma.cloudRenewal.deleteMany({ where: { orderItem: { orderId } } });
      await prisma.fulfillmentJob.deleteMany({ where: { orderId } });
      await prisma.paymentDomainEvent.deleteMany({ where: { payment: { orderId } } });
      await prisma.payment.deleteMany({ where: { orderId } });
      await prisma.delivery.deleteMany({ where: { orderItem: { orderId } } });
      await prisma.orderItem.deleteMany({ where: { orderId } });
      await prisma.order.deleteMany({ where: { id: orderId } });
    }
    await prisma.userNotification.deleteMany({ where: { userId: user.id } });
    await prisma.user.deleteMany({ where: { id: user.id } });
    process.env.CLOUDOPS_LIVE_PROVISION = previous.provision ?? "0";
    process.env.CLOUDOPS_LIVE_RENEWAL = previous.renewal ?? "0";
    process.env.CLOUDOPS_LIVE_LIFECYCLE = previous.lifecycle ?? "0";
    process.env.CLOUDOPS_AUTO_PROVISION = previous.auto ?? "0";
    process.env.CLOUDOPS_REINSTALL = previous.reinstall ?? "0";
    if (previous.cloudKey === undefined) delete process.env.CLOUDOPS_CREDENTIAL_ENCRYPTION_KEY;
    else process.env.CLOUDOPS_CREDENTIAL_ENCRYPTION_KEY = previous.cloudKey;
    if (previous.ovhKey === undefined) delete process.env.OVH_APPLICATION_KEY;
    else process.env.OVH_APPLICATION_KEY = previous.ovhKey;
    if (previous.ovhSecret === undefined) delete process.env.OVH_APPLICATION_SECRET;
    else process.env.OVH_APPLICATION_SECRET = previous.ovhSecret;
    if (previous.ovhConsumer === undefined) delete process.env.OVH_CONSUMER_KEY;
    else process.env.OVH_CONSUMER_KEY = previous.ovhConsumer;
    await prisma.$disconnect();
  }
  process.exit(0);
}

main().catch(async (error) => {
  console.error(error instanceof Error ? error.message : error);
  await prisma.$disconnect();
  process.exit(1);
});

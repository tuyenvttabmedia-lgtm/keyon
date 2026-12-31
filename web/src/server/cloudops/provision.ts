import { prisma } from "@/lib/db";
import {
  CLOUDOPS_PILOT_DATACENTER,
  cloudOpsPlanCodeForSku,
} from "@/lib/cloudops-pilot";
import {
  cloudOpsOrderFamily,
  cloudOpsOrderPlanCode,
  cloudOpsLiveSkuIn,
  cloudOpsOrderSkuIn,
  cloudOpsProviderDuration,
  cloudOpsHostingDomainFromTitle,
  isCloudOpsOrderSku,
} from "@/lib/cloudops-order";
import { ensureOvhAutoRenewOff } from "@/server/cloudops/ovh-autorenew";
import { checkoutFamilyCart, readFamilyResource, recordFamilyService } from "@/server/cloudops/provision-family";
import {
  assertOvhCostWithinSale,
  createOvhCart,
  fillOvhVpsCart,
  ovhCheckoutPrice,
  readOvhOrderDomains,
} from "@/server/cloudops/ovh-cart";
import { readDedicatedPlanRegions, readVpsDatacenterRegions } from "@/server/cloudops/regions";
import {
  cloudOpsDatacenterCodeFromOrderTitle,
  cloudOpsOsFromOrderTitle,
} from "@/lib/cloudops-manual-delivery";
import { cloudOpsHostingDomainTaken } from "@/server/cloudops/sellable";
import { isCloudOpsVpsDatacenter } from "@/lib/cloudops-regions";
import { enqueueEmail } from "@/server/queue";
import { childLogger } from "@/lib/logger";
import { resolveOvhCredentials } from "@/server/cloudops/credentials";
import { cloudOpsPaymentBlockReason } from "@/server/cloudops/payment-gate";
import { mappingOsImages } from "@/server/cloudops/pricing";
import { notifyCloudCustomer } from "@/server/cloudops/customer-notice";
import {
  CLOUDOPS_PROVIDER_ACCOUNT_ID,
  OvhHttpError,
  ovhGet,
  ovhProvisionCall,
  ovhTransportMocked,
  type OvhCredentials,
} from "@/server/cloudops/ovh-client";
import { cloudOpsProvisionBlockReason } from "@/server/cloudops/gates";
import { CLOUDOPS_CLOUDNEST_ACCOUNT_ID, isOvhCloudAccount } from "@/lib/cloudops-providers";
import { isCloudOpsVnSku } from "@/lib/cloudops-vn";
import { provisionPaidCloudNestOrder, reconcileCloudNestProvision } from "@/server/cloudops/cloudnest/provision";
import {
  beginCloudOperation,
  finishCloudOperation,
} from "@/server/cloudops/operations";
import { verifyCloudOpsMachineReady } from "@/server/cloudops/ready";
import { recordCloudCostSnapshot } from "@/server/cloudops/pricing";

const log = childLogger("cloudops-provision");
const RUNNING_STALE_MS = 120_000;

export type CloudOpsProvisionResult = {
  orderItemId: string;
  status: string;
  serviceName: string | null;
  ipv4: string | null;
  note: string | null;
};

function note(text: string) {
  return text.replace(/\s+/g, " ").slice(0, 180);
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function durationForMonths(months: number) {
  if (months === 1) return "P1M";
  if (months === 6) return "P6M";
  if (months === 12) return "P12M";
  return "";
}

function ipv4FromList(value: unknown) {
  if (!Array.isArray(value)) return "";
  for (const item of value) {
    const ip = asString(item);
    if (/^(?:\d{1,3}\.){3}\d{1,3}$/.test(ip)) return ip;
  }
  return "";
}

function priceFromCheckout(value: unknown) {
  const order = asRecord(value);
  const prices = asRecord(order?.prices);
  const withTax = asRecord(prices?.withTax);
  const amount = typeof withTax?.value === "number" ? withTax.value : null;
  const currency = asString(withTax?.currencyCode) || "USD";
  const text = asString(withTax?.text) || (amount == null ? "" : `${amount} ${currency}`);
  if (amount == null) return null;
  return {
    currency,
    amountCents: Math.round(amount * 100),
    priceText: text,
    orderId: order?.orderId == null ? "" : String(order.orderId),
  };
}

async function saveCost(attemptId: string, orderItemId: string, checkout: unknown) {
  const price = priceFromCheckout(checkout);
  if (!price) return;
  const item = await prisma.orderItem.findUnique({
    where: { id: orderItemId },
    select: { unitPriceVnd: true, variant: { select: { sku: true } } },
  });
  await prisma.cloudCostRecord.upsert({
    where: { attemptId },
    create: {
      attemptId,
      orderItemId,
      providerOrderId: price.orderId || null,
      currency: price.currency,
      amountCents: price.amountCents,
      priceText: price.priceText,
    },
    update: {
      providerOrderId: price.orderId || null,
      currency: price.currency,
      amountCents: price.amountCents,
      priceText: price.priceText,
    },
  });
  if (item) {
    await recordCloudCostSnapshot({
      sku: item.variant.sku,
      salePriceVnd: item.unitPriceVnd,
      providerCurrency: price.currency,
      providerAmountCents: price.amountCents,
      orderItemId,
      note: "Snapshot từ báo giá checkout OVHcloud. Giá bán không đổi.",
    }).catch(() => undefined);
  }
}

/** Order lines also name addons, so only a name that exists as the ordered service counts. */
async function findServiceName(credentials: OvhCredentials, orderId: string, family: string | null) {
  const domains = await readOvhOrderDomains(credentials, orderId);
  if (domains.length <= 1) return domains[0] ?? "";
  const base = family === "dedicated" ? "/dedicated/server" : family === "hosting" ? "/hosting/web" : "/vps";
  for (const domain of domains) {
    try {
      await ovhGet(credentials, `${base}/${domain}`);
      return domain;
    } catch (error) {
      if (error instanceof OvhHttpError && (error.status === 404 || error.status === 403 || error.status === 400)) continue;
      throw error;
    }
  }
  return "";
}

function familyNoun(family: string | null) {
  if (family === "hosting") return "Hosting";
  if (family === "dedicated") return "máy chủ riêng";
  return "máy VPS";
}

async function readMachine(credentials: OvhCredentials, serviceName: string) {
  try {
    const detail = asRecord(await ovhGet(credentials, `/vps/${serviceName}`));
    const ips = await ovhGet(credentials, `/vps/${serviceName}/ips`);
    const infos = asRecord(await ovhGet(credentials, `/vps/${serviceName}/serviceInfos`));
    return {
      ipv4: ipv4FromList(ips),
      state: asString(detail?.state),
      expiration: asString(infos?.expiration),
    };
  } catch (error) {
    if (error instanceof OvhHttpError && (error.status === 404 || error.status === 0)) {
      return null;
    }
    throw error;
  }
}

async function recordProvisionedMachine(input: {
  orderItemId: string;
  serviceName: string;
  ipv4: string;
  osImage: string;
  datacenter: string;
  expiration: string;
}) {
  const item = await prisma.orderItem.findUnique({
    where: { id: input.orderItemId },
    include: { order: true, variant: true, cloudService: true },
  });
  if (!item) return;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.expiration)) {
    throw new Error("Chưa xác minh được hạn máy trên OVHcloud");
  }
  const expiresAt = new Date(`${input.expiration}T23:59:59.000Z`);
  const taken = await prisma.cloudResource.findFirst({
    where: {
      providerAccountId: CLOUDOPS_PROVIDER_ACCOUNT_ID,
      providerResourceId: input.serviceName,
      cloudService: { orderItemId: { not: item.id } },
    },
    select: { id: true },
  });
  if (taken) throw new Error("Máy này đã gắn với dịch vụ khác");

  if (item.cloudService) {
    await prisma.cloudResource.updateMany({
      where: { cloudServiceId: item.cloudService.id },
      data: {
        providerResourceId: input.serviceName,
        ipv4: input.ipv4,
        osImage: input.osImage,
        region: input.datacenter,
        status: "SYNCED",
        providerState: "running",
        providerExpiresAt: expiresAt,
        lastSyncedAt: new Date(),
      },
    });
    return;
  }

  await prisma.cloudService.create({
    data: {
      orderItemId: item.id,
      orderId: item.orderId,
      userId: item.order.userId,
      customerEmail: item.order.email,
      sku: item.variant.sku,
      planCode: cloudOpsOrderPlanCode(item.variant.sku) ?? cloudOpsPlanCodeForSku(item.variant.sku) ?? item.variant.sku,
      osImage: input.osImage,
      datacenter: input.datacenter,
      status: expiresAt.getTime() < Date.now() ? "EXPIRED" : "ACTIVE",
      salePriceVnd: item.unitPriceVnd,
      costVnd: item.variant.costVnd,
      startsAt: new Date(),
      expiresAt,
      resources: {
        create: {
          providerAccountId: CLOUDOPS_PROVIDER_ACCOUNT_ID,
          providerResourceId: input.serviceName,
          ipv4: input.ipv4,
          region: input.datacenter,
          osImage: input.osImage,
          hostname: input.serviceName,
          status: "SYNCED",
          providerState: "running",
          providerExpiresAt: expiresAt,
          lastSyncedAt: new Date(),
        },
      },
    },
  });
}

async function markAttempt(
  id: string,
  data: {
    status: "RUNNING" | "WAITING_MACHINE" | "SUCCEEDED" | "FAILED" | "UNKNOWN";
    cartId?: string | null;
    providerOrderId?: string | null;
    providerItemId?: string | null;
    serviceName?: string | null;
    errorNote?: string | null;
    checkoutStartedAt?: Date | null;
  },
) {
  await prisma.cloudProvisionAttempt.update({ where: { id }, data });
}

/** Writes made while building a cart never overwrite an attempt that already reached checkout. */
async function markPreCheckout(id: string, data: Parameters<typeof markAttempt>[1]) {
  await prisma.cloudProvisionAttempt.updateMany({
    where: { id, status: "RUNNING", checkoutStartedAt: null },
    data,
  });
}

async function notifyProvisionReady(orderItemId: string, serviceName: string) {
  const item = await prisma.orderItem.findUnique({
    where: { id: orderItemId },
    include: { order: { select: { id: true, code: true, email: true, userId: true } }, variant: { select: { sku: true } } },
  });
  if (!item) return;
  const noun = familyNoun(cloudOpsOrderFamily(item.variant.sku));
  const label = noun.charAt(0).toUpperCase() + noun.slice(1);
  const operation = await beginCloudOperation({
    type: "READY_CHECK",
    idempotencyKey: `cloudops-ready:${orderItemId}`,
    actorSource: "WORKER",
    orderId: item.orderId,
    orderItemId,
    providerResourceId: serviceName,
  });
  if (operation.status === "SUCCEEDED") return;
  await finishCloudOperation(operation.id, {
    status: "SUCCEEDED",
    providerResourceId: serviceName,
    reconciliationNote: "Máy READY trước khi giao thông tin truy cập",
  });
  await notifyCloudCustomer({
    userId: item.order.userId,
    email: item.order.email,
    title: `${label} đã sẵn sàng — ${item.order.code}`,
    body: `${label} của đơn ${item.order.code} đã được xác minh. Thông tin truy cập sẽ hiện trong Tài khoản KEYON sau khi bàn giao.`,
    href: `/account/orders/${item.order.id}`,
  });
}

async function notifyProvisionAttention(orderItemId: string, status: "FAILED" | "UNKNOWN") {
  const item = await prisma.orderItem.findUnique({
    where: { id: orderItemId },
    include: {
      order: { select: { id: true, code: true, email: true, userId: true, status: true, paidAt: true, payments: { select: { status: true } } } },
      variant: { select: { sku: true } },
    },
  });
  if (!item || cloudOpsPaymentBlockReason(item.order)) return;
  const unknown = status === "UNKNOWN";
  const family = cloudOpsOrderFamily(item.variant.sku);
  const short = family === "hosting" ? "Hosting" : family === "dedicated" ? "máy chủ" : "VPS";
  await notifyCloudCustomer({
    userId: item.order.userId,
    email: item.order.email,
    title: unknown
      ? `Đơn ${short} cần đối soát — ${item.order.code}`
      : `Cấp phát ${short} cần xử lý — ${item.order.code}`,
    body: unknown
      ? `KEYON đang đối soát kết quả cấp phát cho đơn ${item.order.code}. Thông tin truy cập chưa được giao.`
      : `Cấp phát ${familyNoun(family)} cho đơn ${item.order.code} chưa thành công. KEYON đang xử lý tiếp. Thông tin truy cập chưa được giao.`,
    href: `/account/orders/${item.order.id}`,
  });
}

export async function reconcileCloudProvision(orderItemId: string): Promise<CloudOpsProvisionResult> {
  const attempt = await prisma.cloudProvisionAttempt.findUnique({
    where: { orderItemId },
    include: { orderItem: true },
  });
  if (!attempt) {
    return { orderItemId, status: "FAILED", serviceName: null, ipv4: null, note: "Chưa có lần cấp phát" };
  }
  if (attempt.providerAccountId === CLOUDOPS_CLOUDNEST_ACCOUNT_ID) {
    return reconcileCloudNestProvision(orderItemId);
  }
  if (!isOvhCloudAccount(attempt.providerAccountId)) {
    return {
      orderItemId,
      status: attempt.status,
      serviceName: attempt.serviceName,
      ipv4: null,
      note: "Đối soát cho nhà cung cấp này chưa mở",
    };
  }
  const credentials = await resolveOvhCredentials();
  if (!credentials) {
    return {
      orderItemId,
      status: attempt.status,
      serviceName: attempt.serviceName,
      ipv4: null,
      note: "Chưa cấu hình kết nối OVHcloud",
    };
  }

  const family = cloudOpsOrderFamily(
    (
      await prisma.orderItem.findUnique({
        where: { id: orderItemId },
        select: { variant: { select: { sku: true } } },
      })
    )?.variant.sku,
  );

  let serviceName = attempt.serviceName ?? "";
  if (!serviceName && attempt.providerOrderId) {
    serviceName = await findServiceName(credentials, attempt.providerOrderId, family);
    if (!serviceName) {
      const orderStatus = asString(await ovhProvisionCall(credentials, "GET", `/me/order/${attempt.providerOrderId}/status`).catch(() => ""));
      if (orderStatus === "notPaid" || orderStatus === "documentsRequested" || orderStatus === "cancelled") {
        const message = `Đơn OVHcloud ${attempt.providerOrderId} đang ở trạng thái ${orderStatus}`;
        await markAttempt(attempt.id, { status: "UNKNOWN", errorNote: note(message) });
        return { orderItemId, status: "UNKNOWN", serviceName: null, ipv4: null, note: message };
      }
      if (attempt.status === "WAITING_MACHINE") {
        const message = "Đơn OVHcloud đã đặt, đang chờ bàn giao";
        await markAttempt(attempt.id, { status: "WAITING_MACHINE", errorNote: note(message) });
        return { orderItemId, status: "WAITING_MACHINE", serviceName: null, ipv4: null, note: message };
      }
    }
  }
  if (!serviceName) {
    const checkoutUnknown = attempt.status === "UNKNOWN" || Boolean(attempt.checkoutStartedAt);
    await markAttempt(attempt.id, {
      status: checkoutUnknown ? "UNKNOWN" : attempt.status === "WAITING_MACHINE" ? "WAITING_MACHINE" : "FAILED",
      errorNote: note(
        checkoutUnknown
          ? "Chưa thấy tên máy trên đơn OVHcloud. Giữ UNKNOWN, không đặt lại."
          : "Chưa thấy tên máy trên đơn OVHcloud",
      ),
    });
    const fresh = await prisma.cloudProvisionAttempt.findUnique({ where: { id: attempt.id } });
    return {
      orderItemId,
      status: fresh?.status ?? "UNKNOWN",
      serviceName: null,
      ipv4: null,
      note: fresh?.errorNote ?? null,
    };
  }

  if (family === "dedicated" || family === "hosting") {
    const resource = await readFamilyResource(credentials, family, serviceName);
    if (!resource || (family === "dedicated" && !resource.ipv4) || !resource.ready) {
      await markAttempt(attempt.id, {
        status: "WAITING_MACHINE",
        serviceName,
        errorNote: note(family === "hosting" ? "Hosting đã đặt, đang chờ sẵn sàng" : "Máy đã đặt, đang chờ IP"),
      });
      return {
        orderItemId,
        status: "WAITING_MACHINE",
        serviceName,
        ipv4: resource?.ipv4 ?? null,
        note: family === "hosting" ? "Hosting đã đặt, đang chờ sẵn sàng" : "Máy đã đặt, đang chờ IP",
      };
    }
    const osImage =
      family === "hosting"
        ? attempt.orderItem.title.split(" — ").at(-1) ?? ""
        : cloudOpsOsFromOrderTitle(attempt.orderItem.title) ?? attempt.orderItem.title;
    const datacenter = family === "hosting" ? "HOSTING" : cloudOpsDatacenterCodeFromOrderTitle(attempt.orderItem.title);
    try {
      await recordFamilyService({
        orderItemId,
        family,
        serviceName,
        ipv4: resource.ipv4,
        osImage,
        datacenter,
        expiration: resource.expiration,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Chưa gắn được dịch vụ";
      await markAttempt(attempt.id, { status: "UNKNOWN", serviceName, errorNote: note(message) });
      return { orderItemId, status: "UNKNOWN", serviceName, ipv4: resource.ipv4, note: message };
    }
    const renewNote = await ensureOvhAutoRenewOff(credentials, family, serviceName);
    await markAttempt(attempt.id, { status: "SUCCEEDED", serviceName, errorNote: null });
    await notifyProvisionReady(orderItemId, serviceName);
    await prisma.fulfillmentJob.updateMany({
      where: { orderItemId, status: "WAITING_HUMAN" },
      data: {
        notes: note(
          (family === "hosting"
            ? `Hosting ${serviceName}. Ghi thông tin truy cập để giao khách.`
            : `Máy ${serviceName}, IPv4 ${resource.ipv4}. Ghi tài khoản và mật khẩu để giao khách.`) + ` ${renewNote}`,
        ),
      },
    });
    return { orderItemId, status: "SUCCEEDED", serviceName, ipv4: resource.ipv4 || null, note: null };
  }

  const machine = await readMachine(credentials, serviceName);
  if (!machine?.ipv4) {
    await markAttempt(attempt.id, {
      status: "WAITING_MACHINE",
      serviceName,
      errorNote: note("Máy đã đặt, đang chờ IP"),
    });
    return {
      orderItemId,
      status: "WAITING_MACHINE",
      serviceName,
      ipv4: null,
      note: "Máy đã đặt, đang chờ IP",
    };
  }
  const ready = await verifyCloudOpsMachineReady({ serviceName, ipv4: machine.ipv4 });
  if (!ready.ok) {
    await markAttempt(attempt.id, {
      status: "WAITING_MACHINE",
      serviceName,
      errorNote: note(ready.note),
    });
    return {
      orderItemId,
      status: "WAITING_MACHINE",
      serviceName,
      ipv4: machine.ipv4,
      note: ready.note,
    };
  }

  const osImage = cloudOpsOsFromOrderTitle(attempt.orderItem.title) ?? attempt.orderItem.title;
  const datacenter = cloudOpsDatacenterCodeFromOrderTitle(attempt.orderItem.title);
  try {
    await recordProvisionedMachine({
      orderItemId,
      serviceName,
      ipv4: machine.ipv4,
      osImage,
      datacenter,
      expiration: machine.expiration,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Chưa gắn được máy vào dịch vụ";
    await markAttempt(attempt.id, {
      status: "UNKNOWN",
      serviceName,
      errorNote: note(message),
    });
    return {
      orderItemId,
      status: "UNKNOWN",
      serviceName,
      ipv4: machine.ipv4,
      note: message,
    };
  }
  await markAttempt(attempt.id, {
    status: "SUCCEEDED",
    serviceName,
    errorNote: null,
  });
  await notifyProvisionReady(orderItemId, serviceName);
  await prisma.fulfillmentJob.updateMany({
    where: { orderItemId, status: "WAITING_HUMAN" },
    data: {
      notes: note(`Máy ${serviceName}, IPv4 ${machine.ipv4}. Ghi tài khoản và mật khẩu để giao khách.`),
    },
  });
  return {
    orderItemId,
    status: "SUCCEEDED",
    serviceName,
    ipv4: machine.ipv4,
    note: null,
  };
}

export async function provisionPaidCloudOrder(orderItemId: string): Promise<CloudOpsProvisionResult> {
  const result = await provisionPaidCloudOrderInner(orderItemId);
  const item = await prisma.orderItem.findUnique({
    where: { id: orderItemId },
    select: { id: true, orderId: true, cloudService: { select: { id: true } } },
  });
  if (item && result.status !== "RUNNING" && result.status !== "WAITING_MACHINE") {
    const operation = await beginCloudOperation({
      type: "PROVISION",
      idempotencyKey: `cloudops-provision:${orderItemId}`,
      actorSource: "WORKER",
      cloudServiceId: item.cloudService?.id ?? null,
      orderId: item.orderId,
      orderItemId: item.id,
      providerResourceId: result.serviceName,
    });
    const status = result.status === "SUCCEEDED" ? "SUCCEEDED" : result.status === "UNKNOWN" ? "UNKNOWN" : "FAILED";
    if (operation.status !== "SUCCEEDED" || status !== "SUCCEEDED") {
      await finishCloudOperation(operation.id, {
        status,
        providerResourceId: result.serviceName,
        safeErrorMessage: result.note,
        retryEligible: status === "FAILED",
      });
    }
    if (status === "FAILED" || status === "UNKNOWN") {
      await notifyProvisionAttention(orderItemId, status);
    }
  }
  return result;
}

async function provisionPaidCloudOrderInner(orderItemId: string): Promise<CloudOpsProvisionResult> {
  const item = await prisma.orderItem.findUnique({
    where: { id: orderItemId },
    include: {
      order: { include: { payments: { select: { status: true } } } },
      variant: true,
      cloudService: { include: { resources: true } },
      cloudProvisionAttempt: true,
      cloudRenewal: { select: { id: true } },
    },
  });
  if (item && isCloudOpsVnSku(item.variant.sku)) {
    return provisionPaidCloudNestOrder(orderItemId);
  }
  if (!item || !isCloudOpsOrderSku(item.variant.sku)) {
    throw new Error("Đơn này không thuộc catalog cloud đang bán");
  }
  if (item.cloudRenewal) {
    throw new Error("Đơn gia hạn không cấp phát máy mới");
  }
  const orderFamily = cloudOpsOrderFamily(item.variant.sku);
  if (item.cloudService && orderFamily === "linux" && item.cloudService.family !== "VPS") {
    throw new Error("Provisioner VPS không dùng cho dòng sản phẩm này");
  }
  if (item.cloudService && orderFamily === "windows" && item.cloudService.family !== "VPS") {
    throw new Error("Provisioner VPS không dùng cho dòng sản phẩm này");
  }
  if (item.quantity !== 1) {
    throw new Error("Pilot chỉ cấp phát một máy mỗi đơn");
  }
  const paymentBlock = cloudOpsPaymentBlockReason(item.order);
  if (paymentBlock) {
    return { orderItemId, status: "FAILED", serviceName: null, ipv4: null, note: paymentBlock };
  }
  if (item.unitPriceVnd <= 0) {
    return {
      orderItemId,
      status: "FAILED",
      serviceName: null,
      ipv4: null,
      note: "Gói bán không hợp lệ để cấp phát",
    };
  }
  if (item.cloudService?.resources[0]) {
    const ready = await verifyCloudOpsMachineReady({
      serviceName: item.cloudService.resources[0].providerResourceId,
      ipv4: item.cloudService.resources[0].ipv4,
      sku: item.variant.sku,
    });
    if (!ready.ok) {
      return {
        orderItemId,
        status: "WAITING_MACHINE",
        serviceName: item.cloudService.resources[0].providerResourceId,
        ipv4: item.cloudService.resources[0].ipv4,
        note: ready.note,
      };
    }
    return {
      orderItemId,
      status: "SUCCEEDED",
      serviceName: item.cloudService.resources[0].providerResourceId,
      ipv4: item.cloudService.resources[0].ipv4,
      note: null,
    };
  }

  const existing = item.cloudProvisionAttempt;
  if (existing?.status === "SUCCEEDED") {
    return reconcileCloudProvision(orderItemId);
  }
  if (existing?.status === "UNKNOWN" || existing?.status === "WAITING_MACHINE") {
    return reconcileCloudProvision(orderItemId);
  }
  if (existing?.status === "RUNNING" && Date.now() - existing.updatedAt.getTime() < RUNNING_STALE_MS) {
    return {
      orderItemId,
      status: "RUNNING",
      serviceName: existing.serviceName,
      ipv4: null,
      note: "Đang cấp phát",
    };
  }
  if (existing?.checkoutStartedAt) {
    await markAttempt(existing.id, { status: "UNKNOWN", errorNote: note("Cần đối soát trước khi đặt lại") });
    return reconcileCloudProvision(orderItemId);
  }

  const blocked = cloudOpsProvisionBlockReason(item.variant.sku);
  if (blocked) {
    return {
      orderItemId,
      status: "FAILED",
      serviceName: null,
      ipv4: null,
      note: blocked,
    };
  }

  const mapping = await prisma.cloudPlanMapping.findUnique({ where: { sku: item.variant.sku } });
  if (
    (mapping && !isOvhCloudAccount(mapping.providerAccountId)) ||
    (existing && !isOvhCloudAccount(existing.providerAccountId))
  ) {
    return { orderItemId, status: "FAILED", serviceName: null, ipv4: null, note: "Nhà cung cấp của gói không khớp" };
  }
  const family = orderFamily ?? "linux";
  const duration =
    family === "linux" || family === "windows"
      ? durationForMonths(mapping?.durationMonths ?? 0)
      : cloudOpsProviderDuration(family, mapping?.durationMonths ?? 0);
  const osImage = family === "hosting" ? "" : cloudOpsOsFromOrderTitle(item.title);
  const allowedOs = mappingOsImages(mapping?.osImages);
  if (!mapping || !duration || mapping.planCode !== cloudOpsOrderPlanCode(item.variant.sku)) {
    return { orderItemId, status: "FAILED", serviceName: null, ipv4: null, note: "SKU chưa khớp plan cấp phát" };
  }
  const datacenter = family === "hosting" ? "HOSTING" : cloudOpsDatacenterCodeFromOrderTitle(item.title);
  if (family === "hosting") {
    if (mapping.datacenter !== "HOSTING" || mapping.family !== "HOSTING") {
      return { orderItemId, status: "FAILED", serviceName: null, ipv4: null, note: "Gói Hosting chưa khớp catalog" };
    }
    const domain = cloudOpsHostingDomainFromTitle(item.title);
    if (!domain || (await cloudOpsHostingDomainTaken(domain, { exceptOrderItemId: item.id }))) {
      return { orderItemId, status: "FAILED", serviceName: null, ipv4: null, note: "Tên miền Hosting đã gắn với đơn hoặc dịch vụ khác" };
    }
  } else if (family === "dedicated") {
    if (mapping.family !== "DEDICATED" || !["ynm", "sgp", "syd"].includes(datacenter.toLowerCase())) {
      return { orderItemId, status: "FAILED", serviceName: null, ipv4: null, note: "Region cấp phát không khớp catalog" };
    }
  } else if (mapping.datacenter !== CLOUDOPS_PILOT_DATACENTER || !isCloudOpsVpsDatacenter(datacenter)) {
    return { orderItemId, status: "FAILED", serviceName: null, ipv4: null, note: "Region cấp phát không khớp catalog" };
  }
  if (family !== "hosting" && (!osImage || !allowedOs.includes(osImage))) {
    return { orderItemId, status: "FAILED", serviceName: null, ipv4: null, note: "Đơn thiếu hệ điều hành hợp lệ" };
  }
  const account = await prisma.cloudProviderAccount.findUnique({
    where: { id: CLOUDOPS_PROVIDER_ACCOUNT_ID },
    select: { active: true, subsidiary: true },
  });
  if (!account?.active || account.subsidiary !== "WE") {
    return { orderItemId, status: "FAILED", serviceName: null, ipv4: null, note: "Tài khoản nhà cung cấp chưa sẵn sàng" };
  }

  if (!existing) {
    try {
      await prisma.cloudProvisionAttempt.create({
        data: {
          orderItemId,
          idempotencyKey: `cloudops-provision:${orderItemId}`,
          status: "QUEUED",
        },
      });
    } catch {
      // Another worker already created the attempt.
    }
  }
  const claimed = await prisma.cloudProvisionAttempt.updateMany({
    where: {
      orderItemId,
      checkoutStartedAt: null,
      OR: [
        { status: { in: ["QUEUED", "FAILED"] } },
        { status: "RUNNING", updatedAt: { lt: new Date(Date.now() - RUNNING_STALE_MS) } },
      ],
    },
    data: { status: "RUNNING", errorNote: null },
  });
  if (claimed.count !== 1) {
    const current = await prisma.cloudProvisionAttempt.findUnique({ where: { orderItemId } });
    if (current?.status === "UNKNOWN" || current?.status === "WAITING_MACHINE" || current?.checkoutStartedAt) {
      return reconcileCloudProvision(orderItemId);
    }
    return {
      orderItemId,
      status: current?.status ?? "RUNNING",
      serviceName: current?.serviceName ?? null,
      ipv4: null,
      note: current?.errorNote ?? "Đang cấp phát",
    };
  }
  const attempt = await prisma.cloudProvisionAttempt.findUniqueOrThrow({ where: { orderItemId } });

  const credentials = await resolveOvhCredentials();
  if (!credentials) {
    await markAttempt(attempt.id, { status: "FAILED", errorNote: note("Chưa cấu hình kết nối OVHcloud") });
    return { orderItemId, status: "FAILED", serviceName: null, ipv4: null, note: "Chưa cấu hình kết nối OVHcloud" };
  }

  let checkoutStarted = false;
  try {
    const methods = await ovhProvisionCall(credentials, "GET", "/me/payment/method");
    if (!Array.isArray(methods) || methods.length === 0) {
      await markAttempt(attempt.id, {
        status: "FAILED",
        errorNote: note("Tài khoản OVHcloud chưa có phương thức thanh toán"),
      });
      return {
        orderItemId,
        status: "FAILED",
        serviceName: null,
        ipv4: null,
        note: "Tài khoản OVHcloud chưa có phương thức thanh toán",
      };
    }

    if (family !== "hosting" && !ovhTransportMocked()) {
      const stock = family === "dedicated"
        ? await readDedicatedPlanRegions(mapping.planCode)
        : await readVpsDatacenterRegions({ planCode: mapping.planCode, osImage: osImage ?? undefined, family });
      const region = stock.regions.find((item) => item.code.toLowerCase() === datacenter.toLowerCase());
      if (stock.live && !region?.available) throw new Error(`OVHcloud hết hàng gói này tại ${datacenter}`);
    }

    if (family === "dedicated" || family === "hosting") {
      const placed = await checkoutFamilyCart({
        credentials,
        orderItemId,
        sku: item.variant.sku,
        title: item.title,
        durationMonths: mapping.durationMonths,
        salePriceVnd: item.unitPriceVnd,
        attempt: {
          id: attempt.id,
          cartId: null,
          providerItemId: null,
          idempotencyKey: attempt.idempotencyKey,
        },
        hooks: {
          markAttempt: (id, data) =>
            data.status === "RUNNING" || data.status === "FAILED" ? markPreCheckout(id, data) : markAttempt(id, data),
          saveCost,
          note,
        },
      });
      if (placed.status !== "WAITING_MACHINE") {
        return { orderItemId, status: placed.status, serviceName: null, ipv4: null, note: placed.note };
      }
      checkoutStarted = true;
      return await reconcileCloudProvision(orderItemId);
    }

    // OVHcloud rejects a second assign or a repeated configuration, so every attempt builds a new cart.
    const cartId = await createOvhCart(credentials, attempt.idempotencyKey);
    await markPreCheckout(attempt.id, { status: "RUNNING", cartId, providerItemId: null });
    const itemId = await fillOvhVpsCart(credentials, cartId, {
      planCode: mapping.planCode,
      months: mapping.durationMonths,
      datacenter,
      osImage: osImage ?? "",
    });
    await markPreCheckout(attempt.id, { status: "RUNNING", providerItemId: itemId });

    const preview = await ovhProvisionCall(credentials, "GET", `/order/cart/${cartId}/checkout`);
    await saveCost(attempt.id, orderItemId, preview);
    await assertOvhCostWithinSale(ovhCheckoutPrice(preview), item.unitPriceVnd);

    const starting = await prisma.cloudProvisionAttempt.updateMany({
      where: { id: attempt.id, status: "RUNNING", checkoutStartedAt: null, cartId },
      data: { checkoutStartedAt: new Date() },
    });
    if (starting.count !== 1) {
      return { orderItemId, status: "RUNNING", serviceName: null, ipv4: null, note: "Đang cấp phát" };
    }
    checkoutStarted = true;
    const checkedOut = await ovhProvisionCall(credentials, "POST", `/order/cart/${cartId}/checkout`, {
      autoPayWithPreferredPaymentMethod: true,
      waiveRetractationPeriod: true,
    });
    const orderId = priceFromCheckout(checkedOut)?.orderId ?? "";
    if (orderId) await markAttempt(attempt.id, { status: "WAITING_MACHINE", providerOrderId: orderId });
    await saveCost(attempt.id, orderItemId, checkedOut);
    if (!orderId) {
      await markAttempt(attempt.id, {
        status: "UNKNOWN",
        errorNote: note("Checkout không trả mã đơn OVHcloud"),
      });
      return await reconcileCloudProvision(orderItemId);
    }
    return await reconcileCloudProvision(orderItemId);
  } catch (error) {
    const http = error instanceof OvhHttpError ? error : null;
    const timedOut = http?.status === 0 || (error instanceof Error && error.name === "TimeoutError");
    if (checkoutStarted) {
      const placed = await prisma.cloudProvisionAttempt.findUnique({ where: { id: attempt.id } });
      if (placed?.providerOrderId) {
        const message = "Đơn OVHcloud đã đặt, đang chờ bàn giao";
        await markAttempt(attempt.id, { status: "WAITING_MACHINE", errorNote: note(message) });
        return { orderItemId, status: "WAITING_MACHINE", serviceName: placed.serviceName, ipv4: null, note: message };
      }
      await markAttempt(attempt.id, {
        status: "UNKNOWN",
        errorNote: note("Chưa xác định kết quả đặt máy"),
      });
      return {
        orderItemId,
        status: "UNKNOWN",
        serviceName: null,
        ipv4: null,
        note: "Chưa xác định kết quả đặt máy",
      };
    }
    const message =
      http?.status === 403
        ? "Khóa API chưa có quyền đặt máy"
        : error instanceof Error
          ? error.message
          : "Không cấp phát được";
    if (timedOut) {
      await markPreCheckout(attempt.id, {
        status: "FAILED",
        errorNote: note("Gọi đọc OVHcloud bị timeout trước khi tạo tài nguyên"),
      });
      return {
        orderItemId,
        status: "FAILED",
        serviceName: null,
        ipv4: null,
        note: "Gọi đọc OVHcloud bị timeout trước khi tạo tài nguyên",
      };
    }
    await markPreCheckout(attempt.id, { status: "FAILED", errorNote: note(message) });
    return { orderItemId, status: "FAILED", serviceName: null, ipv4: null, note: note(message) };
  }
}

export async function reconcileOpenCloudProvisions() {
  const stale = await prisma.cloudProvisionAttempt.findMany({
    where: {
      providerAccountId: CLOUDOPS_PROVIDER_ACCOUNT_ID,
      status: "RUNNING",
      updatedAt: { lt: new Date(Date.now() - RUNNING_STALE_MS) },
    },
    orderBy: { updatedAt: "asc" },
    take: 20,
  });
  const open = await prisma.cloudProvisionAttempt.findMany({
    where: {
      providerAccountId: CLOUDOPS_PROVIDER_ACCOUNT_ID,
      status: { in: ["WAITING_MACHINE", "UNKNOWN"] },
    },
    orderBy: { updatedAt: "asc" },
    take: 20,
  });
  for (const row of [...stale, ...open]) {
    if (row.status === "RUNNING") {
      const moved = await prisma.cloudProvisionAttempt.updateMany({
        where: {
          id: row.id,
          status: "RUNNING",
          updatedAt: row.updatedAt,
          checkoutStartedAt: row.checkoutStartedAt,
        },
        data: {
          status: row.checkoutStartedAt ? "UNKNOWN" : "FAILED",
          errorNote: note(
            row.checkoutStartedAt
              ? "Cần đối soát sau khi bị gián đoạn"
              : "Lần cấp phát bị gián đoạn trước khi đặt máy",
          ),
        },
      });
      if (moved.count !== 1 || !row.checkoutStartedAt) continue;
    }
    try {
      await reconcileCloudProvision(row.orderItemId);
    } catch (error) {
      log.warn({ orderItemId: row.orderItemId, err: error instanceof Error ? error.message : "error" }, "provision reconcile failed");
      await prisma.cloudProvisionAttempt.update({ where: { id: row.id }, data: { updatedAt: new Date() } }).catch(() => undefined);
    }
  }
}

export async function queuePaidCloudProvisionIntents() {
  const jobs = await prisma.fulfillmentJob.findMany({
    where: {
      status: "WAITING_HUMAN",
      order: { status: { in: ["PAID", "FULFILLING", "COMPLETED"] } },
      orderItem: {
        quantity: 1,
        variant: { sku: cloudOpsOrderSkuIn() },
        cloudRenewal: { is: null },
        cloudService: { is: null },
        cloudProvisionAttempt: { is: null },
      },
    },
    include: {
      order: { select: { status: true, paidAt: true, payments: { select: { status: true } } } },
      orderItem: { select: { id: true } },
    },
    orderBy: { createdAt: "asc" },
    take: 20,
  });
  let queued = 0;
  for (const job of jobs) {
    if (cloudOpsPaymentBlockReason(job.order)) continue;
    try {
      await prisma.cloudProvisionAttempt.create({
        data: {
          orderItemId: job.orderItem.id,
          idempotencyKey: `cloudops-provision:${job.orderItem.id}`,
          status: "QUEUED",
        },
      });
      queued += 1;
    } catch {
      // Unique order item already has an intent.
    }
  }
  return queued;
}

export async function listPendingCloudProvisionJobs() {
  return prisma.fulfillmentJob.findMany({
    where: {
      status: "WAITING_HUMAN",
      orderItem: {
        variant: { sku: cloudOpsLiveSkuIn() },
        cloudRenewal: { is: null },
      },
    },
    include: {
      order: { select: { id: true, code: true, email: true, status: true } },
      orderItem: {
        include: {
          variant: { select: { sku: true } },
          cloudProvisionAttempt: true,
          cloudService: { include: { resources: { take: 1 } } },
        },
      },
    },
    orderBy: { createdAt: "asc" },
    take: 50,
  });
}

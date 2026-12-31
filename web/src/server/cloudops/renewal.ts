import { Prisma } from "@prisma/client";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { CLOUDOPS_CLOUDNEST_ACCOUNT_ID, CLOUDOPS_OVH_ACCOUNT_ID, isOvhCloudAccount } from "@/lib/cloudops-providers";
import { isCloudOpsVnSku } from "@/lib/cloudops-vn";
import { cloudNestGateOpen, cloudNestProvider } from "@/server/cloudops/cloudnest/common";
import {
  assertCloudNestRenewalOrder,
  cloudNestRenewalChoices,
  reconcileCloudNestRenewal,
  renewPaidCloudNestService,
  runCloudNestRenewals,
  sendCloudNestReminders,
} from "@/server/cloudops/cloudnest/renewal";
import { AppError } from "@/lib/errors";
import {
  CLOUDOPS_RENEWAL_ABANDONED,
  cloudOpsOvhRenewSamePlan,
  cloudOpsOvhRenewSkus,
  cloudOpsRenewDuration,
} from "@/lib/cloudops-renewal";
import { cloudOpsOrderOsAllowed, cloudOpsSkuTermMonths } from "@/lib/cloudops-order";
import { assertOvhCostWithinSale } from "@/server/cloudops/ovh-cart";
import { childLogger } from "@/lib/logger";
import { createCheckoutOrder } from "@/server/checkout";
import { refreshOrderCompletion } from "@/server/fulfillment/engine";
import { encryptPayload } from "@/lib/crypto";
import { enqueueEmail } from "@/server/queue";
import { getCustomerCloudService } from "@/server/cloudops/access";
import {
  cloudOpsGraceHours,
  cloudOpsGraceMs,
  cloudOpsLifecycleBlockReason,
  cloudOpsRenewalBlockReason,
} from "@/server/cloudops/gates";
import { cloudOpsPaymentVerified } from "@/server/cloudops/payment-gate";
import { resolveOvhCredentials } from "@/server/cloudops/credentials";
import {
  beginCloudOperation,
  cloudOperationBlocksRetry,
  finishCloudOperation,
} from "@/server/cloudops/operations";
import {
  OvhHttpError,
  ovhPowerCall,
  ovhRenewCall,
  type OvhCredentials,
} from "@/server/cloudops/ovh-client";
import type { CustomerActor } from "@/server/org/customer-order-access";

const log = childLogger("cloudops-renew");
const RETRY_FAILED_MS = 60_000;
const DAY_MS = 24 * 60 * 60 * 1000;
const PAY_MEANS = new Set([
  "CREDIT_CARD",
  "CURRENT_ACCOUNT",
  "DEFERRED_PAYMENT_ACCOUNT",
  "DOMESTIC_CARD",
  "ENTERPRISE",
  "INTERNAL_TRUSTED_ACCOUNT",
  "PAYPAL",
  "RUPAY",
  "SEPA_DIRECT_DEBIT",
  "bankAccount",
  "creditCard",
  "deferredPaymentAccount",
  "fidelityAccount",
  "ovhAccount",
  "paypal",
]);

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function asId(value: unknown) {
  if (typeof value === "number" && Number.isFinite(value)) return String(Math.trunc(value));
  if (typeof value === "string" && /^[0-9]+$/.test(value.trim())) return value.trim();
  return "";
}

function note(text: string) {
  return text.slice(0, 240);
}

const OPEN_RENEWAL = ["PENDING_PAYMENT", "PAID", "RENEWING", "UNKNOWN"] as const;
const STALE_CLAIM_MS = 120_000;

export function cloudRenewalPaymentValid(order: {
  status: string;
  paidAt: Date | null;
  payments?: { status: string }[];
}) {
  return cloudOpsPaymentVerified(order);
}

function renewOperationKey(renewalId: string) {
  return `cloudops-renew:${renewalId}`;
}

function expireStopKey(serviceId: string, expiresAt: Date) {
  return `cloudops-expire-stop:${serviceId}:${expiresAt.toISOString()}`;
}

async function finishRenewOperation(
  renewalId: string,
  status: "SUCCEEDED" | "FAILED" | "UNKNOWN",
  message?: string | null,
) {
  const operation = await prisma.cloudOperation.findUnique({
    where: { idempotencyKey: renewOperationKey(renewalId) },
    select: { id: true, status: true },
  });
  if (!operation || operation.status === "SUCCEEDED") return;
  await finishCloudOperation(operation.id, {
    status,
    safeErrorMessage: message ?? null,
    retryEligible: status === "FAILED",
    reconciliationNote: status === "UNKNOWN" ? "Cần đối soát hạn máy trước khi gia hạn lại" : null,
  });
}

function expiryFromDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  return new Date(`${value}T23:59:59.000Z`);
}

function paymentMean(paymentType: string) {
  if (PAY_MEANS.has(paymentType)) return paymentType;
  const upper = paymentType.toUpperCase();
  if (PAY_MEANS.has(upper)) return upper;
  return "";
}

async function markRenewal(
  id: string,
  data: {
    status?: "PENDING_PAYMENT" | "PAID" | "RENEWING" | "SUCCEEDED" | "FAILED" | "UNKNOWN";
    providerServiceId?: string | null;
    providerOrderId?: string | null;
    currency?: string | null;
    amountCents?: number | null;
    priceText?: string | null;
    errorNote?: string | null;
    renewStartedAt?: Date | null;
    renewedUntil?: Date | null;
  },
) {
  await prisma.cloudRenewal.update({ where: { id }, data });
}

async function readServiceInfos(credentials: OvhCredentials, serviceName: string) {
  const infos = asRecord(await ovhRenewCall(credentials, "GET", `/vps/${serviceName}/serviceInfos`));
  return {
    serviceId: asId(infos?.serviceId),
    expiration: expiryFromDate(asString(infos?.expiration)),
    automatic: asRecord(infos?.renew)?.automatic === true,
  };
}

async function choosePaymentMean(credentials: OvhCredentials) {
  const methods = await ovhRenewCall(credentials, "GET", "/me/payment/method");
  if (!Array.isArray(methods) || methods.length === 0) return null;
  const ids = methods.map(asId).filter(Boolean);
  const usable: Array<{ paymentMethodId: string; paymentMean: string; paymentMeanId?: string; preferred: boolean }> = [];
  for (const id of ids) {
    const detail = asRecord(await ovhRenewCall(credentials, "GET", `/me/payment/method/${id}`));
    const status = asString(detail?.status).toUpperCase();
    if (!detail || (status && status !== "VALID")) continue;
    usable.push({
      paymentMethodId: id,
      paymentMean: paymentMean(asString(detail.paymentType)),
      paymentMeanId: asId(detail.paymentMeanId) || undefined,
      preferred: detail.default === true,
    });
  }
  return usable.find((item) => item.preferred) ?? usable.find((item) => item.paymentMean) ?? usable[0] ?? null;
}

/** The largest strategy that contains the machine, so its addons renew with it. */
function renewServices(choice: Record<string, unknown> | null, serviceId: string) {
  const main = Number(serviceId);
  const strategies = Array.isArray(choice?.strategies) ? choice.strategies : [];
  let best = [main];
  for (const strategy of strategies) {
    const list = asRecord(strategy)?.services;
    if (!Array.isArray(list)) continue;
    const ids = [...new Set(list.map(asId).filter(Boolean).map(Number))];
    if (ids.includes(main) && ids.length > best.length) best = ids;
  }
  return best;
}

function renewPrice(value: unknown) {
  const order = asRecord(value);
  const withTax = asRecord(order?.priceWithTax);
  const amount = typeof withTax?.value === "number" ? withTax.value : null;
  const currency = asString(withTax?.currencyCode) || "USD";
  const text = asString(withTax?.text) || (amount == null ? "" : `${amount} ${currency}`);
  return {
    orderId: asId(order?.orderId),
    currency,
    amountCents: amount == null ? null : Math.round(amount * 100),
    priceText: text || null,
  };
}

async function finishRenewal(renewalId: string, renewedUntil: Date) {
  const renewal = await prisma.cloudRenewal.findUnique({
    where: { id: renewalId },
    include: {
      cloudService: { include: { resources: { take: 1 } } },
      orderItem: { include: { fulfillmentJobs: true, order: true, variant: true } },
    },
  });
  if (!renewal) return;
  await prisma.cloudService.update({
    where: { id: renewal.cloudServiceId },
    data: { expiresAt: renewedUntil, status: "ACTIVE" },
  });
  await markRenewal(renewal.id, {
    status: "SUCCEEDED",
    renewedUntil,
    errorNote: null,
  });

  const resource = renewal.cloudService.resources[0];
  const serviceName = resource?.providerResourceId ?? "";
  if (resource && isOvhCloudAccount(resource.providerAccountId) && /^[A-Za-z0-9._-]+$/.test(serviceName) && resource.providerState === "stopped") {
    const lifecycleBlock = cloudOpsLifecycleBlockReason();
    if (lifecycleBlock) {
      log.info({ serviceId: renewal.cloudServiceId }, "cloudops renew start skipped because lifecycle gate is off");
    } else {
      const credentials = await resolveOvhCredentials();
      if (credentials) {
        try {
          await ovhPowerCall(credentials, `/vps/${serviceName}/start`);
          await prisma.cloudResource.update({
            where: { id: resource.id },
            data: { providerState: "running", lastSyncedAt: new Date() },
          });
        } catch (error) {
          log.warn({ err: error instanceof Error ? error.message : "start failed" }, "cloudops renew start failed");
        }
      }
    }
  }

  const job = renewal.orderItem.fulfillmentJobs[0];
  const emailed = Boolean(job && job.status !== "SUCCEEDED");
  if (emailed && job) {
    const untilLabel = renewedUntil.toLocaleDateString("vi-VN");
    const existingDelivery = await prisma.delivery.findFirst({
      where: { orderItemId: renewal.orderItemId },
      select: { id: true },
    });
    if (!existingDelivery) {
      await prisma.delivery.create({
        data: {
          orderItemId: renewal.orderItemId,
          fulfillmentJobId: job.id,
          deliverableType: renewal.orderItem.variant?.deliverableType ?? "ACCOUNT",
          payloadEnc: encryptPayload(`Gia hạn máy đến ${untilLabel}. Thông tin truy cập giữ nguyên.`),
          displayHint: `Gia hạn đến ${untilLabel}`,
        },
      });
    }
    await prisma.fulfillmentJob.update({
      where: { id: job.id },
      data: { status: "SUCCEEDED", finishedAt: new Date(), notes: "Gia hạn máy" },
    });
    await refreshOrderCompletion(renewal.orderItem.orderId);
    await enqueueEmail({
      type: "generic",
      to: renewal.orderItem.order.email,
      subject: `[KEYON] Đã gia hạn máy — ${renewal.orderItem.order.code}`,
      text: `Đơn ${renewal.orderItem.order.code} đã gia hạn máy đến ${untilLabel}.`,
      html: `<p>Đơn <strong>${renewal.orderItem.order.code}</strong> đã gia hạn máy đến <strong>${untilLabel}</strong>.</p>`,
    }).catch((err) => log.warn({ err }, "renewal email enqueue failed"));
  }
  await recordRenewalNotice({
    cloudServiceId: renewal.cloudServiceId,
    userId: renewal.cloudService.userId,
    email: renewal.orderItem.order.email,
    kind: "RENEW_OK",
    expiresAt: renewal.previousExpiresAt,
    subject: `[KEYON] Đã gia hạn máy — ${renewal.orderItem.order.code}`,
    text: `Máy VPS đã gia hạn đến ${renewedUntil.toLocaleDateString("vi-VN")}.`,
    skipEmail: emailed,
  });
  await finishRenewOperation(renewal.id, "SUCCEEDED");
  await audit("cloudops.renewal_succeeded", "CloudRenewal", renewal.id, null, {
    orderCode: renewal.orderItem.order.code,
    renewedUntil: renewedUntil.toISOString(),
  });
}

/** Renewal terms and prices a customer can order online for this service. */
export async function cloudRenewalOffers(service: {
  sku: string;
  family: string;
  providerAccountId: string;
  orderItemId: string;
  resources: Array<{ providerResourceId: string }>;
}) {
  if (service.family !== "VPS") return [];
  const skus =
    service.providerAccountId === CLOUDOPS_CLOUDNEST_ACCOUNT_ID
      ? await cloudNestRenewalChoices(service)
      : isOvhCloudAccount(service.providerAccountId) && !cloudOpsRenewalBlockReason()
        ? cloudOpsOvhRenewSkus(service.sku)
        : [];
  if (skus.length === 0) return [];
  const variants = await prisma.productVariant.findMany({
    where: { sku: { in: skus }, priceVnd: { gt: 0 } },
    select: { sku: true, priceVnd: true },
  });
  const prices = new Map(variants.map((row) => [row.sku, row.priceVnd]));
  if (service.providerAccountId !== CLOUDOPS_CLOUDNEST_ACCOUNT_ID) {
    return skus.flatMap((sku) => (prices.has(sku) ? [{ sku, priceVnd: prices.get(sku)! }] : []));
  }
  const { readCloudVnOrderConfig, priceCloudVnSoldAddons } = await import("@/server/cloudops/cloudnest/addons");
  const addons = await readCloudVnOrderConfig(service.orderItemId);
  const offers = [];
  for (const sku of skus) {
    const base = prices.get(sku);
    if (base == null) continue;
    const priced = await priceCloudVnSoldAddons(sku, addons);
    if (!priced) continue;
    offers.push({ sku, priceVnd: base + priced.saleVnd });
  }
  return offers;
}

/** Frees a machine whose renewal order expired or failed payment. */
export async function releaseAbandonedCloudRenewals(cloudServiceId?: string) {
  const released = await prisma.cloudRenewal.updateMany({
    where: {
      ...(cloudServiceId ? { cloudServiceId } : {}),
      status: "PENDING_PAYMENT",
      renewStartedAt: null,
      orderItem: { order: { status: { in: ["CANCELLED", "PAYMENT_FAILED"] }, paidAt: null } },
    },
    data: { status: "FAILED", errorNote: CLOUDOPS_RENEWAL_ABANDONED },
  });
  return released.count;
}

export async function createCloudRenewalOrder(input: {
  actor: CustomerActor;
  serviceId: string;
  sku: string;
}) {
  const duration = cloudOpsRenewDuration(input.sku);
  if (!duration) throw new AppError("Chọn thời hạn gia hạn.", 400, "RENEW_SKU");
  const service = await getCustomerCloudService(input.actor, input.serviceId);
  if (!service) throw new AppError("Không tìm thấy máy", 404, "SERVICE_NOT_FOUND");
  if (service.family !== "VPS") throw new AppError("Gia hạn VPS không áp dụng cho dòng sản phẩm này.", 409, "FAMILY_NOT_VPS");
  if (service.status === "CANCELLED") throw new AppError("Máy đã hủy, không gia hạn được.", 409, "SERVICE_CANCELLED");
  const cloudNest = service.providerAccountId === CLOUDOPS_CLOUDNEST_ACCOUNT_ID;
  if (cloudNest) {
    await assertCloudNestRenewalOrder(service, input.sku);
  } else {
    if (!isOvhCloudAccount(service.providerAccountId) || !cloudOpsOvhRenewSamePlan(service.sku, input.sku)) {
      throw new AppError("Chọn thời hạn của đúng gói VPS đang dùng.", 400, "RENEW_PLAN");
    }
    if (!cloudOpsOrderOsAllowed(input.sku, service.osImage)) {
      throw new AppError("Máy thiếu hệ điều hành để gia hạn.", 409, "OS_REQUIRED");
    }
    if (cloudOpsRenewalBlockReason()) {
      throw new AppError("Gia hạn trực tuyến cho máy này chưa mở. Vui lòng liên hệ hỗ trợ.", 409, "RENEW_CLOSED");
    }
  }

  await releaseAbandonedCloudRenewals(service.id);
  const reused = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "CloudService" WHERE id = ${service.id} FOR UPDATE`;
    const paidFailure = await tx.cloudRenewal.findFirst({
      where: {
        cloudServiceId: service.id,
        status: "FAILED",
        orderItem: { order: { status: { in: ["PAID", "FULFILLING"] } } },
      },
      select: { id: true },
    });
    if (paidFailure) throw new AppError("Máy đang có một lần gia hạn đã thanh toán đang được xử lý.", 409, "RENEW_OPEN");
    const open = await tx.cloudRenewal.findFirst({
      where: {
        cloudServiceId: service.id,
        status: { in: [...OPEN_RENEWAL] },
      },
      include: { orderItem: { include: { order: { select: { id: true, status: true } } } } },
      orderBy: { createdAt: "desc" },
    });
    if (open?.status === "PENDING_PAYMENT" && open.orderItem.order.status === "PENDING_PAYMENT") {
      return { orderId: open.orderItem.order.id, reused: true as const };
    }
    if (open) {
      throw new AppError("Máy đang có một lần gia hạn chưa xong.", 409, "RENEW_OPEN");
    }
    return null;
  });
  if (reused) return reused;

  const variant = await prisma.productVariant.findFirst({
    where: { sku: input.sku, priceVnd: { gt: 0 } },
    select: { id: true, priceVnd: true },
  });
  if (!variant) throw new AppError("Gói gia hạn chưa mở bán.", 404, "VARIANT_MISSING");

  let created: Awaited<ReturnType<typeof createCheckoutOrder>> | null = null;
  for (let attempt = 0; attempt < 4; attempt++) {
    const open = await prisma.cloudRenewal.findFirst({
      where: { cloudServiceId: service.id, status: { in: [...OPEN_RENEWAL] } },
      include: { orderItem: { include: { order: { select: { id: true, status: true } } } } },
      orderBy: { createdAt: "desc" },
    });
    if (open?.status === "PENDING_PAYMENT" && open.orderItem.order.status === "PENDING_PAYMENT") {
      return { orderId: open.orderItem.order.id, reused: true };
    }
    if (open) throw new AppError("Máy đang có một lần gia hạn chưa xong.", 409, "RENEW_OPEN");
    try {
      created = await createCheckoutOrder({
        variantId: variant.id,
        email: input.actor.email,
        userId: input.actor.id,
        quantity: 1,
        osImage: service.osImage,
        datacenter: service.datacenter,
        cloudRenewal: true,
        cloudServiceId: service.id,
      });
      break;
    } catch (error) {
      const duplicateCode =
        error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
      if (!duplicateCode || attempt === 3) throw error;
    }
  }
  if (!created) throw new AppError("Không tạo được đơn gia hạn.", 500, "RENEW_ORDER");
  const orderItemId = created.order.items[0]?.id;
  if (!orderItemId) throw new AppError("Không tạo được đơn gia hạn.", 500, "RENEW_ORDER");

  try {
    await prisma.cloudRenewal.create({
      data: {
        cloudServiceId: service.id,
        orderItemId,
        sku: input.sku,
        duration: duration.duration,
        status: "PENDING_PAYMENT",
        previousExpiresAt: service.expiresAt,
      },
    });
  } catch (error) {
    await prisma.payment.updateMany({
      where: { orderId: created.order.id, status: "AWAITING" },
      data: { status: "CANCELLED" },
    });
    await prisma.order.update({
      where: { id: created.order.id },
      data: { status: "CANCELLED" },
    });
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const open = await prisma.cloudRenewal.findFirst({
        where: { cloudServiceId: service.id, status: { in: [...OPEN_RENEWAL] } },
        include: { orderItem: { include: { order: { select: { id: true, status: true } } } } },
        orderBy: { createdAt: "desc" },
      });
      if (open?.status === "PENDING_PAYMENT" && open.orderItem.order.status === "PENDING_PAYMENT") {
        return { orderId: open.orderItem.order.id, reused: true };
      }
      throw new AppError("Máy đang có một lần gia hạn chưa xong.", 409, "RENEW_OPEN");
    }
    throw error;
  }

  await audit("cloudops.renewal_ordered", "CloudService", service.id, input.actor.id, {
    orderId: created.order.id,
    sku: input.sku,
    salePriceVnd: variant.priceVnd,
  });
  return { orderId: created.order.id, reused: false };
}

export async function reconcileCloudRenewal(renewalId: string) {
  const renewal = await prisma.cloudRenewal.findUnique({
    where: { id: renewalId },
    include: { cloudService: { include: { resources: { take: 1 } } } },
  });
  if (renewal?.cloudService.providerAccountId === CLOUDOPS_CLOUDNEST_ACCOUNT_ID) {
    await reconcileCloudNestRenewal(renewal.id, finishRenewal);
    return;
  }
  if (!renewal || !isOvhCloudAccount(renewal.cloudService.providerAccountId)) return;
  const serviceName = renewal.cloudService.resources[0]?.providerResourceId ?? "";
  const credentials = await resolveOvhCredentials();
  if (!credentials || !/^[A-Za-z0-9._-]+$/.test(serviceName)) {
    await markRenewal(renewal.id, { status: "UNKNOWN", errorNote: note("Chưa đối soát được hạn máy") });
    return;
  }
  try {
    const infos = await readServiceInfos(credentials, serviceName);
    if (infos.expiration && infos.expiration.getTime() > renewal.previousExpiresAt.getTime() + DAY_MS) {
      await finishRenewal(renewal.id, infos.expiration);
      return;
    }
    if (renewal.providerOrderId) {
      const status = asString(await ovhRenewCall(credentials, "GET", `/me/order/${renewal.providerOrderId}/status`));
      const errorNote = note(status ? `Đơn gia hạn OVHcloud: ${status}` : "Đơn gia hạn OVHcloud chưa đổi hạn máy");
      await markRenewal(renewal.id, { status: "UNKNOWN", errorNote });
      await finishRenewOperation(renewal.id, "UNKNOWN", errorNote);
      return;
    }
    const errorNote = note("Cần đối soát trước khi gia hạn lại");
    await markRenewal(renewal.id, { status: "UNKNOWN", errorNote });
    await finishRenewOperation(renewal.id, "UNKNOWN", errorNote);
  } catch (error) {
    const errorNote = note(error instanceof OvhHttpError ? "OVHcloud chưa trả kết quả gia hạn" : "Đối soát gia hạn lỗi");
    await markRenewal(renewal.id, { status: "UNKNOWN", errorNote });
    await finishRenewOperation(renewal.id, "UNKNOWN", errorNote);
  }
}

export async function renewPaidCloudService(renewalId: string, force = false) {
  const renewal = await prisma.cloudRenewal.findUnique({
    where: { id: renewalId },
    include: {
      orderItem: { include: { order: { include: { payments: { select: { status: true } } } } } },
      cloudService: { include: { resources: { take: 1 } } },
    },
  });
  if (renewal?.cloudService.providerAccountId === CLOUDOPS_CLOUDNEST_ACCOUNT_ID) {
    await renewPaidCloudNestService(renewal.id, finishRenewal, true);
    return;
  }
  if (!renewal || !isOvhCloudAccount(renewal.cloudService.providerAccountId)) return;
  if (!cloudRenewalPaymentValid(renewal.orderItem.order)) return;
  if (renewal.status === "SUCCEEDED") return;
  if (renewal.status === "UNKNOWN" || renewal.renewStartedAt) {
    await reconcileCloudRenewal(renewal.id);
    return;
  }
  if (cloudOpsRenewalBlockReason()) return;
  if (renewal.status === "RENEWING" && Date.now() - renewal.updatedAt.getTime() < STALE_CLAIM_MS) return;
  if (renewal.status === "FAILED" && !force) {
    const delay = Math.min(30 * 60_000, Math.max(RETRY_FAILED_MS, renewal.updatedAt.getTime() - renewal.createdAt.getTime()));
    if (Date.now() - renewal.updatedAt.getTime() < delay) return;
  }

  const claimed = await prisma.cloudRenewal.updateMany({
    where: {
      id: renewal.id,
      renewStartedAt: null,
      OR: [
        { status: { in: ["PAID", "FAILED"] } },
        { status: "RENEWING", updatedAt: { lt: new Date(Date.now() - STALE_CLAIM_MS) } },
      ],
    },
    data: { status: "RENEWING", errorNote: null },
  });
  if (claimed.count !== 1) return;

  const serviceName = renewal.cloudService.resources[0]?.providerResourceId ?? "";
  if (!/^[A-Za-z0-9._-]+$/.test(serviceName)) {
    await markRenewal(renewal.id, { status: "FAILED", errorNote: note("Máy chưa có tên để gia hạn") });
    await finishRenewOperation(renewal.id, "FAILED", "Máy chưa có tên để gia hạn");
    return;
  }
  const credentials = await resolveOvhCredentials();
  if (!credentials) {
    await markRenewal(renewal.id, { status: "FAILED", errorNote: note("Chưa cấu hình kết nối OVHcloud") });
    return;
  }

  const operation = await beginCloudOperation({
    type: "RENEW",
    idempotencyKey: renewOperationKey(renewal.id),
    actorSource: "WORKER",
    cloudServiceId: renewal.cloudServiceId,
    cloudResourceId: renewal.cloudService.resources[0]?.id,
    orderId: renewal.orderItem.orderId,
    orderItemId: renewal.orderItemId,
    providerResourceId: serviceName,
  });
  if (operation.status === "SUCCEEDED") {
    await reconcileCloudRenewal(renewal.id);
    return;
  }
  if (cloudOperationBlocksRetry(operation.status) && operation.attemptCount > 1 && renewal.renewStartedAt) {
    await reconcileCloudRenewal(renewal.id);
    return;
  }

  try {
    const pay = await choosePaymentMean(credentials);
    if (!pay) {
      const errorNote = note("Tài khoản OVHcloud chưa có phương thức thanh toán");
      await markRenewal(renewal.id, { status: "FAILED", errorNote });
      await finishRenewOperation(renewal.id, "FAILED", errorNote);
      return;
    }
    const infos = await readServiceInfos(credentials, serviceName);
    if (!infos.serviceId) {
      const errorNote = note("Chưa đọc được mã dịch vụ OVHcloud");
      await markRenewal(renewal.id, { status: "FAILED", errorNote });
      await finishRenewOperation(renewal.id, "FAILED", errorNote);
      return;
    }
    const choices = await ovhRenewCall(credentials, "GET", `/service/${infos.serviceId}/renew?includeOptions=true`);
    const choice = Array.isArray(choices)
      ? choices.map(asRecord).find((item) => {
          const period = asString(item?.renewPeriod);
          return period === renewal.duration || (renewal.duration === "P1Y" && period === "P12M");
        }) ?? null
      : null;
    if (!choice) {
      const errorNote = note("OVHcloud không nhận thời hạn gia hạn này");
      await markRenewal(renewal.id, { status: "FAILED", errorNote });
      await finishRenewOperation(renewal.id, "FAILED", errorNote);
      return;
    }

    const services = renewServices(choice, infos.serviceId);
    const preview = renewPrice(
      await ovhRenewCall(credentials, "POST", `/service/${infos.serviceId}/renew`, {
        dryRun: true,
        duration: asString(choice.renewPeriod),
        services,
      }),
    );
    try {
      await assertOvhCostWithinSale(preview, renewal.orderItem.unitPriceVnd);
    } catch (error) {
      const errorNote = note(error instanceof Error ? error.message : "Giá gia hạn OVHcloud không hợp lệ");
      await markRenewal(renewal.id, {
        status: "FAILED",
        currency: preview.currency,
        amountCents: preview.amountCents,
        priceText: preview.priceText,
        errorNote,
      });
      await finishRenewOperation(renewal.id, "FAILED", errorNote);
      return;
    }
    await markRenewal(renewal.id, {
      status: "RENEWING",
      providerServiceId: infos.serviceId,
      currency: preview.currency,
      amountCents: preview.amountCents,
      priceText: preview.priceText,
      renewStartedAt: new Date(),
    });

    const created = renewPrice(
      await ovhRenewCall(credentials, "POST", `/service/${infos.serviceId}/renew`, {
        dryRun: false,
        duration: asString(choice.renewPeriod),
        services,
      }),
    );
    if (!created.orderId) {
      const errorNote = note("OVHcloud không trả mã đơn gia hạn");
      await markRenewal(renewal.id, { status: "UNKNOWN", errorNote });
      await finishRenewOperation(renewal.id, "UNKNOWN", errorNote);
      return;
    }
    await markRenewal(renewal.id, {
      providerOrderId: created.orderId,
      currency: created.currency,
      amountCents: created.amountCents,
      priceText: created.priceText,
    });
    if (pay.paymentMean) {
      await ovhRenewCall(credentials, "POST", `/me/order/${created.orderId}/payWithRegisteredPaymentMean`, {
        paymentMean: pay.paymentMean,
        ...(pay.paymentMeanId ? { paymentMeanId: Number(pay.paymentMeanId) } : {}),
      });
    } else {
      await ovhRenewCall(credentials, "POST", `/me/order/${created.orderId}/pay`, {
        paymentMethod: { id: Number(pay.paymentMethodId) },
      });
    }
    await reconcileCloudRenewal(renewal.id);
  } catch (error) {
    const started = await prisma.cloudRenewal.findUnique({
      where: { id: renewal.id },
      select: { renewStartedAt: true },
    });
    const status = started?.renewStartedAt ? "UNKNOWN" : "FAILED";
    const errorNote = note(error instanceof OvhHttpError ? "Chưa gia hạn được trên OVHcloud" : "Gia hạn lỗi");
    await markRenewal(renewal.id, { status, errorNote });
    await finishRenewOperation(renewal.id, status, errorNote);
  }
}

export async function reconcileAdminCloudRenewal(renewalId: string) {
  const renewal = await prisma.cloudRenewal.findUnique({ where: { id: renewalId } });
  if (!renewal) throw new AppError("Không tìm thấy lần gia hạn", 404, "RENEWAL_NOT_FOUND");
  if (renewal.status !== "UNKNOWN" && renewal.status !== "RENEWING" && !renewal.renewStartedAt) {
    throw new AppError("Lần gia hạn này chưa cần đối soát.", 409, "RENEWAL_NOT_UNKNOWN");
  }
  await reconcileCloudRenewal(renewal.id);
  return prisma.cloudRenewal.findUniqueOrThrow({ where: { id: renewal.id } });
}

export async function retryFailedCloudRenewal(renewalId: string) {
  const renewal = await prisma.cloudRenewal.findUnique({
    where: { id: renewalId },
    include: { orderItem: { include: { order: { include: { payments: { select: { status: true } } } } } } },
  });
  if (!renewal) throw new AppError("Không tìm thấy lần gia hạn", 404, "RENEWAL_NOT_FOUND");
  if (!cloudRenewalPaymentValid(renewal.orderItem.order)) {
    throw new AppError("Đơn gia hạn chưa có thanh toán hợp lệ.", 409, "PAYMENT_REQUIRED");
  }
  if (renewal.status === "UNKNOWN" || renewal.renewStartedAt) {
    throw new AppError("Cần đối soát trước khi gửi lại lệnh gia hạn.", 409, "RENEWAL_RECONCILE_FIRST");
  }
  if (renewal.status !== "FAILED" && renewal.status !== "PAID") {
    throw new AppError("Chỉ gửi lại lần gia hạn đã lỗi hoặc đã thanh toán.", 409, "RENEWAL_NOT_RETRYABLE");
  }
  let blocked = cloudOpsRenewalBlockReason();
  if (isCloudOpsVnSku(renewal.sku)) {
    const provider = await cloudNestProvider();
    blocked = provider && cloudNestGateOpen(provider, "renewal") ? null : "Gia hạn live CloudNest đang tắt";
  }
  if (blocked) {
    throw new AppError(blocked, 409, "RENEWAL_LIVE_OFF");
  }
  await renewPaidCloudService(renewal.id, true);
  return prisma.cloudRenewal.findUniqueOrThrow({ where: { id: renewal.id } });
}

export async function runPaidCloudRenewals() {
  await releaseAbandonedCloudRenewals().catch((err) => log.warn({ err }, "cloudops renewal release failed"));
  const cloudNestStarted = await runCloudNestRenewals(finishRenewal).catch((err) => {
    log.warn({ err }, "cloudnest renewal sweep failed");
    return 0;
  });
  const rows = await prisma.cloudRenewal.findMany({
    where: {
      status: { in: ["PENDING_PAYMENT", "PAID", "RENEWING", "FAILED", "UNKNOWN"] },
      cloudService: { providerAccountId: CLOUDOPS_OVH_ACCOUNT_ID },
      orderItem: { order: { status: { in: ["PAID", "FULFILLING", "COMPLETED"] } } },
    },
    include: {
      orderItem: { include: { order: { include: { payments: { select: { status: true } } } } } },
    },
    orderBy: { updatedAt: "asc" },
    take: 50,
  });
  let started = cloudNestStarted;
  for (const row of rows) {
    if (!cloudRenewalPaymentValid(row.orderItem.order)) continue;
    try {
      if (row.status === "PENDING_PAYMENT") {
        await markRenewal(row.id, { status: "PAID" });
      }
      await renewPaidCloudService(row.id);
      started += 1;
    } catch (error) {
      log.warn({ err: error instanceof Error ? error.message : "renewal failed", renewalId: row.id }, "cloudops renewal failed");
    }
  }
  return started;
}

const PAID_OPEN_RENEWAL: Prisma.CloudRenewalWhereInput = {
  OR: [
    { status: { in: ["PAID", "RENEWING", "UNKNOWN"] } },
    { status: { in: ["PENDING_PAYMENT", "FAILED"] }, orderItem: { order: { status: { in: ["PAID", "FULFILLING", "COMPLETED"] } } } },
  ],
};

export async function expireOverdueCloudServices() {
  const rows = await prisma.cloudService.findMany({
    where: {
      family: { in: ["VPS", "DEDICATED", "HOSTING"] },
      status: "ACTIVE",
      expiresAt: { lt: new Date(Date.now() - cloudOpsGraceMs()) },
      renewals: { none: PAID_OPEN_RENEWAL },
    },
    include: { resources: { take: 1 } },
    orderBy: { expiresAt: "asc" },
    take: 20,
  });
  const credentials = await resolveOvhCredentials();
  let expired = 0;
  let stopped = 0;
  for (const service of rows) {
    const marked = await prisma.cloudService.updateMany({
      where: { id: service.id, status: "ACTIVE", expiresAt: service.expiresAt, renewals: { none: PAID_OPEN_RENEWAL } },
      data: { status: "EXPIRED" },
    });
    if (marked.count !== 1) continue;
    expired += 1;
    if (service.family !== "VPS") continue;
    const resource = service.resources[0];
    const serviceName = resource?.providerResourceId ?? "";
    if (!credentials || !resource || !isOvhCloudAccount(resource.providerAccountId) || !/^[A-Za-z0-9._-]+$/.test(serviceName)) continue;
    if (resource.providerState === "stopped") continue;
    if (cloudOpsLifecycleBlockReason()) continue;
    const operation = await beginCloudOperation({
      type: "EXPIRE_STOP",
      idempotencyKey: expireStopKey(service.id, service.expiresAt),
      actorSource: "WORKER",
      cloudServiceId: service.id,
      cloudResourceId: resource.id,
      providerResourceId: serviceName,
    });
    if (operation.status === "SUCCEEDED") continue;
    if (cloudOperationBlocksRetry(operation.status) && operation.attemptCount > 1) continue;
    try {
      await ovhPowerCall(credentials, `/vps/${serviceName}/stop`);
      await prisma.cloudResource.update({
        where: { id: resource.id },
        data: { providerState: "stopped", lastSyncedAt: new Date() },
      });
      await finishCloudOperation(operation.id, { status: "SUCCEEDED" });
      stopped += 1;
    } catch (error) {
      const timedOut = (error instanceof OvhHttpError && error.status === 0) || (error instanceof Error && error.name === "TimeoutError");
      await finishCloudOperation(operation.id, {
        status: timedOut ? "UNKNOWN" : "FAILED",
        safeErrorMessage: timedOut ? "Dừng máy hết hạn chưa xác định kết quả" : "Chưa dừng được máy hết hạn",
        retryEligible: !timedOut,
      });
      log.warn({ err: error instanceof Error ? error.message : "stop failed", serviceId: service.id }, "cloudops expiry stop failed");
    }
  }
  return { expired, stopped };
}

async function recordRenewalNotice(input: {
  cloudServiceId: string;
  userId?: string | null;
  email: string;
  kind: string;
  expiresAt: Date;
  subject: string;
  text: string;
  skipEmail?: boolean;
}) {
  const existing = await prisma.cloudRenewalNotice.findUnique({
    where: {
      cloudServiceId_kind_expiresAt: {
        cloudServiceId: input.cloudServiceId,
        kind: input.kind,
        expiresAt: input.expiresAt,
      },
    },
  });
  if (existing) return false;
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL ?? "https://keyon.vn").replace(/\/$/, "");
  try {
    if (!input.skipEmail) {
      await enqueueEmail({
        type: "generic",
        to: input.email,
        subject: input.subject,
        text: `${input.text} Gia hạn tại ${appUrl}/account/assets.`,
        html: `<p>${input.text}</p><p>Gia hạn tại <a href="${appUrl}/account/assets">${appUrl}/account/assets</a>.</p>`,
      });
    }
    await prisma.cloudRenewalNotice.create({
      data: { cloudServiceId: input.cloudServiceId, kind: input.kind, expiresAt: input.expiresAt },
    });
    if (input.userId) {
      await prisma.userNotification.create({
        data: {
          userId: input.userId,
          title: input.subject.replace(/^\[KEYON\]\s*/, ""),
          body: input.text,
          href: "/account/assets",
        },
      });
    }
    return true;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return false;
    log.warn({ err: error instanceof Error ? error.message : "notice failed" }, "cloudops renewal notice failed");
    return false;
  }
}

function serviceNoun(family: string) {
  if (family === "HOSTING") return "Hosting";
  if (family === "DEDICATED") return "Máy chủ riêng";
  return "Máy VPS";
}

/** Walks matching services and returns up to 50 that have not had this notice for their current expiry. */
export async function servicesWithoutNotice(
  where: Prisma.CloudServiceWhereInput,
  kindFor: (service: { expiresAt: Date; family: string; sku: string }) => string,
) {
  const found: Array<Awaited<ReturnType<typeof prisma.cloudService.findFirstOrThrow>>> = [];
  let cursor: string | undefined;
  while (found.length < 50) {
    const page = await prisma.cloudService.findMany({
      where,
      include: { notices: { select: { kind: true, expiresAt: true } } },
      orderBy: { id: "asc" },
      take: 200,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
    for (const { notices, ...service } of page) {
      const kind = kindFor(service);
      if (notices.some((row) => row.kind === kind && row.expiresAt.getTime() === service.expiresAt.getTime())) continue;
      found.push(service);
      if (found.length >= 50) break;
    }
    if (page.length < 200) break;
    cursor = page[page.length - 1]!.id;
  }
  return found;
}

/** Yearly hosting and dedicated terms are renewed through support, so their reminders start earlier. */
export function cloudReminderKind(service: { expiresAt: Date; family: string; sku: string }, now = Date.now()) {
  const remaining = service.expiresAt.getTime() - now;
  if (remaining <= DAY_MS) return "D1";
  if (remaining <= 7 * DAY_MS) return "D7";
  if (service.family === "VPS" || cloudOpsSkuTermMonths(service.sku) !== 12) return null;
  if (remaining <= 14 * DAY_MS) return "D14";
  return remaining <= 30 * DAY_MS ? "D30" : null;
}

export async function sendCloudRenewalReminders() {
  const now = Date.now();
  const graceMs = cloudOpsGraceMs();
  const graceHours = cloudOpsGraceHours();
  let sent = await sendCloudNestReminders(recordRenewalNotice).catch((err) => {
    log.warn({ err }, "cloudnest reminder sweep failed");
    return 0;
  });

  const families = { in: ["VPS" as const, "DEDICATED" as const, "HOSTING" as const] };
  const upcoming = await servicesWithoutNotice(
    {
      providerAccountId: { not: CLOUDOPS_CLOUDNEST_ACCOUNT_ID },
      family: families,
      status: "ACTIVE",
      OR: [
        { expiresAt: { gt: new Date(now), lte: new Date(now + 7 * DAY_MS) } },
        {
          family: { in: ["DEDICATED", "HOSTING"] },
          OR: [{ sku: { endsWith: "-1Y" } }, { sku: { endsWith: "-12M" } }],
          expiresAt: { gt: new Date(now), lte: new Date(now + 30 * DAY_MS) },
        },
      ],
    },
    (service) => cloudReminderKind(service, now) ?? "D7",
  );
  for (const service of upcoming) {
    const kind = cloudReminderKind(service, now) ?? "D7";
    const until = service.expiresAt.toLocaleDateString("vi-VN");
    const noun = serviceNoun(service.family);
    const ok = await recordRenewalNotice({
      cloudServiceId: service.id,
      userId: service.userId,
      email: service.customerEmail,
      kind,
      expiresAt: service.expiresAt,
      subject: `[KEYON] ${noun} hết hạn ngày ${until}`,
      text:
        kind === "D1"
          ? `${noun} của bạn đến hạn gia hạn ngày ${until}.`
          : service.family === "VPS"
            ? `${noun} của bạn sắp hết hạn ngày ${until}.`
            : `${noun} của bạn sắp hết hạn ngày ${until}. Liên hệ hỗ trợ KEYON sớm để gia hạn kịp thời.`,
    });
    if (ok) sent += 1;
  }

  if (graceMs > 0) {
    const inGrace = await servicesWithoutNotice(
      {
        providerAccountId: { not: CLOUDOPS_CLOUDNEST_ACCOUNT_ID },
        family: families,
        status: "ACTIVE",
        expiresAt: { lt: new Date(now), gte: new Date(now - graceMs) },
      },
      () => "DUE",
    );
    for (const service of inGrace) {
      const until = service.expiresAt.toLocaleDateString("vi-VN");
      const noun = serviceNoun(service.family);
      const ok = await recordRenewalNotice({
        cloudServiceId: service.id,
        userId: service.userId,
        email: service.customerEmail,
        kind: "DUE",
        expiresAt: service.expiresAt,
        subject: `[KEYON] ${noun} đã tới hạn ngày ${until}`,
        text: `${noun} của bạn đã tới hạn ngày ${until}. Thời hạn gia hạn thêm hiện là ${graceHours} giờ.`,
      });
      if (ok) sent += 1;
    }
  }

  const unpaid = await prisma.cloudRenewal.findMany({
    where: { status: "PENDING_PAYMENT", orderItem: { order: { status: "PENDING_PAYMENT" } } },
    include: { cloudService: true, orderItem: { include: { order: { select: { code: true } } } } },
    take: 50,
  });
  for (const renewal of unpaid) {
    const ok = await recordRenewalNotice({
      cloudServiceId: renewal.cloudServiceId,
      userId: renewal.cloudService.userId,
      email: renewal.cloudService.customerEmail,
      kind: "PAY_PENDING",
      expiresAt: renewal.previousExpiresAt,
      subject: `[KEYON] Đơn gia hạn chưa thanh toán — ${renewal.orderItem.order.code}`,
      text: `Đơn gia hạn ${renewal.orderItem.order.code} chưa hoàn tất thanh toán. Máy chưa được gia hạn trên nhà cung cấp.`,
    });
    if (ok) sent += 1;
  }

  const failed = await prisma.cloudRenewal.findMany({
    where: {
      status: "FAILED",
      orderItem: { order: { status: { in: ["PAID", "FULFILLING", "COMPLETED"] } } },
    },
    include: {
      cloudService: { include: { notices: { where: { kind: "RENEW_FAIL" } } } },
      orderItem: { include: { order: { select: { code: true } } } },
    },
    orderBy: { updatedAt: "desc" },
    take: 200,
  });
  for (const renewal of failed) {
    if (renewal.cloudService.notices.some((row) => row.expiresAt.getTime() === renewal.previousExpiresAt.getTime())) continue;
    const ok = await recordRenewalNotice({
      cloudServiceId: renewal.cloudServiceId,
      userId: renewal.cloudService.userId,
      email: renewal.cloudService.customerEmail,
      kind: "RENEW_FAIL",
      expiresAt: renewal.previousExpiresAt,
      subject: `[KEYON] Gia hạn máy chưa thành công — ${renewal.orderItem.order.code}`,
      text: `Gia hạn máy cho đơn ${renewal.orderItem.order.code} chưa thành công. Hạn dùng hiện tại được giữ nguyên.`,
    });
    if (ok) sent += 1;
  }

  const expired = await servicesWithoutNotice(
    { providerAccountId: { not: CLOUDOPS_CLOUDNEST_ACCOUNT_ID }, family: families, status: "EXPIRED" },
    () => "EXPIRED",
  );
  for (const service of expired) {
    const until = service.expiresAt.toLocaleDateString("vi-VN");
    const noun = serviceNoun(service.family);
    const ok = await recordRenewalNotice({
      cloudServiceId: service.id,
      userId: service.userId,
      email: service.customerEmail,
      kind: "EXPIRED",
      expiresAt: service.expiresAt,
      subject: `[KEYON] ${noun} đã hết hạn ngày ${until}`,
      text: service.family === "VPS"
        ? `${noun} của bạn đã hết hạn ngày ${until}. KEYON đã ghi nhận hết hạn. Thanh toán gia hạn để dùng tiếp.`
        : `${noun} của bạn đã hết hạn ngày ${until}. Liên hệ hỗ trợ KEYON để gia hạn và dùng tiếp.`,
    });
    if (ok) sent += 1;
  }

  return sent;
}

export async function reconcileCloudExpiry() {
  const rows = await prisma.cloudResource.findMany({
    where: {
      providerAccountId: CLOUDOPS_OVH_ACCOUNT_ID,
      providerExpiresAt: { not: null },
      cloudService: { status: "ACTIVE" },
    },
    include: { cloudService: { select: { id: true, expiresAt: true, status: true } } },
    orderBy: { lastSyncedAt: "desc" },
    take: 500,
  });
  let mismatched = 0;
  for (const resource of rows) {
    if (!resource.providerExpiresAt) continue;
    const drift = Math.abs(resource.providerExpiresAt.getTime() - resource.cloudService.expiresAt.getTime());
    if (drift <= 2 * DAY_MS) continue;
    mismatched += 1;
    if (resource.syncNote !== "Hạn OVHcloud lệch hạn KEYON") {
      await prisma.cloudResource.update({
        where: { id: resource.id },
        data: { syncNote: "Hạn OVHcloud lệch hạn KEYON" },
      });
    }
  }
  return mismatched;
}

export function startCloudOpsRenewalSweeper() {
  const everyMs = Number(process.env.CLOUDOPS_RENEWAL_MS ?? 30_000);
  if (!Number.isFinite(everyMs) || everyMs <= 0) return () => {};
  let running = false;
  const tick = () => {
    if (running) return;
    running = true;
    const warn = (err: unknown) => log.warn({ err }, "cloudops renewal sweep failed");
    void runPaidCloudRenewals()
      .catch(warn)
      .then(() => expireOverdueCloudServices())
      .catch(warn)
      .then(() => sendCloudRenewalReminders())
      .catch(warn)
      .then(() => reconcileCloudExpiry())
      .catch(warn)
      .finally(() => {
        running = false;
      });
  };
  tick();
  const timer = setInterval(tick, everyMs);
  timer.unref?.();
  return () => clearInterval(timer);
}

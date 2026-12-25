import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { cloudOpsRenewDuration } from "@/lib/cloudops-renewal";
import { isCloudOpsPilotOs } from "@/lib/cloudops-pilot";
import { childLogger } from "@/lib/logger";
import { createCheckoutOrder } from "@/server/checkout";
import { refreshOrderCompletion } from "@/server/fulfillment/engine";
import { encryptPayload } from "@/lib/crypto";
import { enqueueEmail } from "@/server/queue";
import { getCustomerCloudService } from "@/server/cloudops/access";
import { cloudOpsGraceMs } from "@/server/cloudops/gates";
import { resolveOvhCredentials } from "@/server/cloudops/credentials";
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
  "PAYPAL",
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
  for (const id of ids) {
    const detail = asRecord(await ovhRenewCall(credentials, "GET", `/me/payment/method/${id}`));
    const status = asString(detail?.status).toUpperCase();
    if (status && status !== "VALID") continue;
    const mean = paymentMean(asString(detail?.paymentType));
    if (!mean) continue;
    const paymentMeanId = asId(detail?.paymentMeanId);
    return { paymentMean: mean, paymentMeanId: paymentMeanId || undefined };
  }
  return null;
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
  if (resource && /^[A-Za-z0-9._-]+$/.test(serviceName) && resource.providerState === "stopped") {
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

  const job = renewal.orderItem.fulfillmentJobs[0];
  if (job && job.status !== "SUCCEEDED") {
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
  await audit("cloudops.renewal_succeeded", "CloudRenewal", renewal.id, null, {
    orderCode: renewal.orderItem.order.code,
    renewedUntil: renewedUntil.toISOString(),
  });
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
  if (service.status === "CANCELLED") throw new AppError("Máy đã hủy, không gia hạn được.", 409, "SERVICE_CANCELLED");
  if (!isCloudOpsPilotOs(service.osImage)) {
    throw new AppError("Máy thiếu hệ điều hành để gia hạn.", 409, "OS_REQUIRED");
  }

  const open = await prisma.cloudRenewal.findFirst({
    where: {
      cloudServiceId: service.id,
      status: { in: ["PENDING_PAYMENT", "PAID", "RENEWING", "UNKNOWN"] },
    },
    include: { orderItem: { include: { order: { select: { id: true, status: true } } } } },
    orderBy: { createdAt: "desc" },
  });
  if (open?.status === "PENDING_PAYMENT" && open.orderItem.order.status === "PENDING_PAYMENT") {
    return { orderId: open.orderItem.order.id, reused: true };
  }
  if (open && open.status !== "PENDING_PAYMENT") {
    throw new AppError("Máy đang có một lần gia hạn chưa xong.", 409, "RENEW_OPEN");
  }

  const variant = await prisma.productVariant.findFirst({
    where: { sku: input.sku, active: true },
    select: { id: true },
  });
  if (!variant) throw new AppError("Gói gia hạn chưa mở bán.", 404, "VARIANT_MISSING");

  const created = await createCheckoutOrder({
    variantId: variant.id,
    email: input.actor.email,
    userId: input.actor.id,
    quantity: 1,
    osImage: service.osImage,
  });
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
    throw error;
  }

  await audit("cloudops.renewal_ordered", "CloudService", service.id, input.actor.id, {
    orderId: created.order.id,
    sku: input.sku,
  });
  return { orderId: created.order.id, reused: false };
}

export async function reconcileCloudRenewal(renewalId: string) {
  const renewal = await prisma.cloudRenewal.findUnique({
    where: { id: renewalId },
    include: { cloudService: { include: { resources: { take: 1 } } } },
  });
  if (!renewal) return;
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
      await markRenewal(renewal.id, {
        status: "UNKNOWN",
        errorNote: note(status ? `Đơn gia hạn OVHcloud: ${status}` : "Đơn gia hạn OVHcloud chưa đổi hạn máy"),
      });
      return;
    }
    await markRenewal(renewal.id, { status: "UNKNOWN", errorNote: note("Cần đối soát trước khi gia hạn lại") });
  } catch (error) {
    await markRenewal(renewal.id, {
      status: "UNKNOWN",
      errorNote: note(error instanceof OvhHttpError ? "OVHcloud chưa trả kết quả gia hạn" : "Đối soát gia hạn lỗi"),
    });
  }
}

export async function renewPaidCloudService(renewalId: string) {
  const renewal = await prisma.cloudRenewal.findUnique({
    where: { id: renewalId },
    include: {
      orderItem: { include: { order: true } },
      cloudService: { include: { resources: { take: 1 } } },
    },
  });
  if (!renewal) return;
  if (!["PAID", "FULFILLING", "COMPLETED"].includes(renewal.orderItem.order.status)) return;
  if (renewal.status === "SUCCEEDED") return;
  if (renewal.status === "UNKNOWN" || renewal.renewStartedAt) {
    await reconcileCloudRenewal(renewal.id);
    return;
  }
  if (renewal.status === "FAILED" && Date.now() - renewal.updatedAt.getTime() < RETRY_FAILED_MS) return;

  const serviceName = renewal.cloudService.resources[0]?.providerResourceId ?? "";
  if (!/^[A-Za-z0-9._-]+$/.test(serviceName)) {
    await markRenewal(renewal.id, { status: "FAILED", errorNote: note("Máy chưa có tên để gia hạn") });
    return;
  }
  const credentials = await resolveOvhCredentials();
  if (!credentials) {
    await markRenewal(renewal.id, { status: "FAILED", errorNote: note("Chưa cấu hình kết nối OVHcloud") });
    return;
  }

  await markRenewal(renewal.id, { status: "RENEWING", errorNote: null });
  try {
    const pay = await choosePaymentMean(credentials);
    if (!pay) {
      await markRenewal(renewal.id, {
        status: "FAILED",
        errorNote: note("Tài khoản OVHcloud chưa có phương thức thanh toán"),
      });
      return;
    }
    const infos = await readServiceInfos(credentials, serviceName);
    if (!infos.serviceId) {
      await markRenewal(renewal.id, { status: "FAILED", errorNote: note("Chưa đọc được mã dịch vụ OVHcloud") });
      return;
    }
    const choices = await ovhRenewCall(credentials, "GET", `/service/${infos.serviceId}/renew`);
    const allowed = Array.isArray(choices)
      ? choices.some((choice) => asString(asRecord(choice)?.renewPeriod) === renewal.duration)
      : false;
    if (!allowed) {
      await markRenewal(renewal.id, { status: "FAILED", errorNote: note("OVHcloud không nhận thời hạn gia hạn này") });
      return;
    }

    const preview = renewPrice(
      await ovhRenewCall(credentials, "POST", `/service/${infos.serviceId}/renew`, {
        dryRun: true,
        duration: renewal.duration,
        services: [Number(infos.serviceId)],
      }),
    );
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
        duration: renewal.duration,
        services: [Number(infos.serviceId)],
      }),
    );
    if (!created.orderId) {
      await markRenewal(renewal.id, { status: "UNKNOWN", errorNote: note("OVHcloud không trả mã đơn gia hạn") });
      return;
    }
    await markRenewal(renewal.id, {
      providerOrderId: created.orderId,
      currency: created.currency,
      amountCents: created.amountCents,
      priceText: created.priceText,
    });
    await ovhRenewCall(credentials, "POST", `/me/order/${created.orderId}/payWithRegisteredPaymentMean`, {
      paymentMean: pay.paymentMean,
      ...(pay.paymentMeanId ? { paymentMeanId: Number(pay.paymentMeanId) } : {}),
    });
    await reconcileCloudRenewal(renewal.id);
  } catch (error) {
    const started = await prisma.cloudRenewal.findUnique({
      where: { id: renewal.id },
      select: { renewStartedAt: true },
    });
    await markRenewal(renewal.id, {
      status: started?.renewStartedAt ? "UNKNOWN" : "FAILED",
      errorNote: note(error instanceof OvhHttpError ? "Chưa gia hạn được trên OVHcloud" : "Gia hạn lỗi"),
    });
  }
}

export async function runPaidCloudRenewals() {
  const rows = await prisma.cloudRenewal.findMany({
    where: {
      status: { in: ["PENDING_PAYMENT", "PAID", "RENEWING", "FAILED", "UNKNOWN"] },
      orderItem: { order: { status: { in: ["PAID", "FULFILLING", "COMPLETED"] } } },
    },
    orderBy: { createdAt: "asc" },
    take: 10,
  });
  for (const row of rows) {
    if (row.status === "PENDING_PAYMENT") {
      await markRenewal(row.id, { status: "PAID" });
    }
    await renewPaidCloudService(row.id);
  }
  return rows.length;
}

export async function expireOverdueCloudServices() {
  const rows = await prisma.cloudService.findMany({
    where: { status: "ACTIVE", expiresAt: { lt: new Date(Date.now() - cloudOpsGraceMs()) } },
    include: { resources: { take: 1 } },
    take: 20,
  });
  const credentials = await resolveOvhCredentials();
  let stopped = 0;
  for (const service of rows) {
    await prisma.cloudService.update({
      where: { id: service.id },
      data: { status: "EXPIRED" },
    });
    const resource = service.resources[0];
    const serviceName = resource?.providerResourceId ?? "";
    if (!credentials || !resource || !/^[A-Za-z0-9._-]+$/.test(serviceName)) continue;
    if (resource.providerState === "stopped") continue;
    try {
      await ovhPowerCall(credentials, `/vps/${serviceName}/stop`);
      await prisma.cloudResource.update({
        where: { id: resource.id },
        data: { providerState: "stopped", lastSyncedAt: new Date() },
      });
      stopped += 1;
    } catch (error) {
      log.warn({ err: error instanceof Error ? error.message : "stop failed", serviceId: service.id }, "cloudops expiry stop failed");
    }
  }
  return { expired: rows.length, stopped };
}

export async function sendCloudRenewalReminders() {
  const now = Date.now();
  const rows = await prisma.cloudService.findMany({
    where: {
      status: "ACTIVE",
      expiresAt: { gt: new Date(now), lte: new Date(now + 7 * DAY_MS) },
    },
    take: 50,
  });
  let sent = 0;
  for (const service of rows) {
    const remaining = service.expiresAt.getTime() - now;
    const kind = remaining <= DAY_MS ? "D1" : "D7";
    const existing = await prisma.cloudRenewalNotice.findUnique({
      where: {
        cloudServiceId_kind_expiresAt: {
          cloudServiceId: service.id,
          kind,
          expiresAt: service.expiresAt,
        },
      },
    });
    if (existing) continue;
    const until = service.expiresAt.toLocaleDateString("vi-VN");
    const appUrl = (process.env.NEXT_PUBLIC_APP_URL ?? "https://keyon.vn").replace(/\/$/, "");
    try {
      await enqueueEmail({
        type: "generic",
        to: service.customerEmail,
        subject: `[KEYON] Máy VPS hết hạn ngày ${until}`,
        text: `Máy VPS của bạn hết hạn ngày ${until}. Gia hạn tại ${appUrl}/account/assets trước khi máy bị dừng.`,
        html: `<p>Máy VPS của bạn hết hạn ngày <strong>${until}</strong>.</p><p>Gia hạn tại <a href="${appUrl}/account/assets">${appUrl}/account/assets</a> trước khi máy bị dừng.</p>`,
      });
      await prisma.cloudRenewalNotice.create({
        data: { cloudServiceId: service.id, kind, expiresAt: service.expiresAt },
      });
      sent += 1;
    } catch (error) {
      log.warn({ err: error instanceof Error ? error.message : "notice failed" }, "cloudops renewal notice failed");
    }
  }
  return sent;
}

export async function reconcileCloudExpiry() {
  const rows = await prisma.cloudResource.findMany({
    where: { providerExpiresAt: { not: null } },
    include: { cloudService: { select: { id: true, expiresAt: true, status: true } } },
    take: 100,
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
  if (!Number.isFinite(everyMs) || everyMs <= 0) return;
  const tick = () => {
    void runPaidCloudRenewals()
      .then(() => expireOverdueCloudServices())
      .then(() => sendCloudRenewalReminders())
      .then(() => reconcileCloudExpiry())
      .catch((err) => log.warn({ err }, "cloudops renewal sweep failed"));
  };
  tick();
  const timer = setInterval(tick, everyMs);
  timer.unref?.();
}

import { prisma } from "@/lib/db";
import {
  CLOUDOPS_PILOT_DATACENTER,
  isCloudOpsPilotSku,
} from "@/lib/cloudops-pilot";
import { cloudOpsOsFromOrderTitle } from "@/lib/cloudops-manual-delivery";
import { resolveOvhCredentials } from "@/server/cloudops/credentials";
import {
  CLOUDOPS_PROVIDER_ACCOUNT_ID,
  OvhHttpError,
  ovhGet,
  ovhProvisionCall,
  type OvhCredentials,
} from "@/server/cloudops/ovh-client";
import { cloudOpsProvisionBlockReason } from "@/server/cloudops/gates";
import {
  beginCloudOperation,
  finishCloudOperation,
} from "@/server/cloudops/operations";
import { verifyCloudOpsMachineReady } from "@/server/cloudops/ready";
import { recordCloudCostSnapshot } from "@/server/cloudops/pricing";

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

function pickOffer(offers: unknown, planCode: string, duration: string) {
  if (!Array.isArray(offers)) return null;
  for (const offer of offers) {
    const row = asRecord(offer);
    if (asString(row?.planCode) !== planCode || !Array.isArray(row?.prices)) continue;
    for (const price of row.prices) {
      const item = asRecord(price);
      if (asString(item?.duration) !== duration) continue;
      const pricingMode = asString(item?.pricingMode);
      if (!pricingMode) continue;
      return { planCode, duration, pricingMode };
    }
  }
  return null;
}

function configValue(required: unknown, label: string, wanted: string) {
  if (!Array.isArray(required)) return wanted;
  const row = required.map(asRecord).find((item) => asString(item?.label) === label);
  const fields = Array.isArray(row?.fields) ? row.fields.map(asString) : [];
  const match = fields.find((field) => field.toLowerCase() === wanted.toLowerCase());
  return match || wanted;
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

async function findServiceName(credentials: OvhCredentials, orderId: string) {
  const details = await ovhProvisionCall(credentials, "GET", `/me/order/${orderId}/details`);
  if (!Array.isArray(details)) return "";
  for (const detailId of details) {
    const detail = asRecord(
      await ovhProvisionCall(
        credentials,
        "GET",
        `/me/order/${orderId}/details/${String(detailId)}`,
      ),
    );
    const domain = asString(detail?.domain);
    if (domain.startsWith("vps")) return domain;
  }
  return "";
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
  expiration: string;
}) {
  const item = await prisma.orderItem.findUnique({
    where: { id: input.orderItemId },
    include: { order: true, variant: true, cloudService: true },
  });
  if (!item) return;
  const expiresAt = /^\d{4}-\d{2}-\d{2}$/.test(input.expiration)
    ? new Date(`${input.expiration}T23:59:59.000Z`)
    : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  if (item.cloudService) {
    await prisma.cloudResource.updateMany({
      where: { cloudServiceId: item.cloudService.id },
      data: {
        providerResourceId: input.serviceName,
        ipv4: input.ipv4,
        osImage: input.osImage,
        region: CLOUDOPS_PILOT_DATACENTER,
        status: "SYNCED",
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
      planCode: "vps-2027-model2",
      osImage: input.osImage,
      datacenter: CLOUDOPS_PILOT_DATACENTER,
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
          region: CLOUDOPS_PILOT_DATACENTER,
          osImage: input.osImage,
          status: "SYNCED",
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

export async function reconcileCloudProvision(orderItemId: string): Promise<CloudOpsProvisionResult> {
  const attempt = await prisma.cloudProvisionAttempt.findUnique({
    where: { orderItemId },
    include: { orderItem: true },
  });
  if (!attempt) {
    return { orderItemId, status: "FAILED", serviceName: null, ipv4: null, note: "Chưa có lần cấp phát" };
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

  let serviceName = attempt.serviceName ?? "";
  if (!serviceName && attempt.providerOrderId) {
    serviceName = await findServiceName(credentials, attempt.providerOrderId);
  }
  if (!serviceName) {
    await markAttempt(attempt.id, {
      status:
        attempt.status === "UNKNOWN" || attempt.checkoutStartedAt
          ? "UNKNOWN"
          : attempt.status === "RUNNING" || attempt.status === "QUEUED"
            ? "FAILED"
            : attempt.status,
      errorNote: note("Chưa thấy tên máy trên đơn OVHcloud"),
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
  await recordProvisionedMachine({
    orderItemId,
    serviceName,
    ipv4: machine.ipv4,
    osImage,
    expiration: machine.expiration,
  });
  await markAttempt(attempt.id, {
    status: "SUCCEEDED",
    serviceName,
    errorNote: null,
  });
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
  if (item && result.status !== "RUNNING") {
    const operation = await beginCloudOperation({
      type: "PROVISION",
      idempotencyKey: `cloudops-provision:${orderItemId}`,
      actorSource: "WORKER",
      cloudServiceId: item.cloudService?.id ?? null,
      orderId: item.orderId,
      orderItemId: item.id,
      providerResourceId: result.serviceName,
    });
    const status =
      result.status === "SUCCEEDED"
        ? "SUCCEEDED"
        : result.status === "UNKNOWN" || result.status === "WAITING_MACHINE"
          ? "UNKNOWN"
          : "FAILED";
    if (operation.status !== "SUCCEEDED" || status !== "SUCCEEDED") {
      await finishCloudOperation(operation.id, {
        status,
        providerResourceId: result.serviceName,
        safeErrorMessage: result.note,
        retryEligible: status === "FAILED",
      });
    }
  }
  return result;
}

async function provisionPaidCloudOrderInner(orderItemId: string): Promise<CloudOpsProvisionResult> {
  const item = await prisma.orderItem.findUnique({
    where: { id: orderItemId },
    include: {
      order: true,
      variant: true,
      cloudService: { include: { resources: true } },
      cloudProvisionAttempt: true,
      cloudRenewal: { select: { id: true } },
    },
  });
  if (!item || !isCloudOpsPilotSku(item.variant.sku)) {
    throw new Error("Đơn này không thuộc pilot VPS");
  }
  if (item.cloudRenewal) {
    throw new Error("Đơn gia hạn không cấp phát máy mới");
  }
  if (item.quantity !== 1) {
    throw new Error("Pilot chỉ cấp phát một máy mỗi đơn");
  }
  if (!["PAID", "FULFILLING", "COMPLETED"].includes(item.order.status)) {
    throw new Error("Chỉ cấp phát đơn đã thanh toán");
  }
  if (item.cloudService?.resources[0]) {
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

  const attempt = await prisma.cloudProvisionAttempt.upsert({
    where: { orderItemId },
    create: {
      orderItemId,
      idempotencyKey: `cloudops-provision:${orderItemId}`,
      status: "RUNNING",
    },
    update: { status: "RUNNING", errorNote: null },
  });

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

    const mapping = await prisma.cloudPlanMapping.findUnique({ where: { sku: item.variant.sku } });
    const duration = durationForMonths(mapping?.durationMonths ?? 0);
    const osImage = cloudOpsOsFromOrderTitle(item.title);
    if (!mapping || !duration || !osImage) {
      throw new Error("Đơn thiếu plan, thời hạn hoặc hệ điều hành");
    }

    let cartId = attempt.cartId ?? "";
    if (!cartId) {
      const cart = asRecord(
        await ovhProvisionCall(credentials, "POST", "/order/cart", {
          ovhSubsidiary: "WE",
          description: attempt.idempotencyKey,
        }),
      );
      cartId = asString(cart?.cartId);
      if (!cartId) throw new Error("OVHcloud không trả mã giỏ");
      await markAttempt(attempt.id, { status: "RUNNING", cartId });
    }

    await ovhProvisionCall(credentials, "POST", `/order/cart/${cartId}/assign`, {});
    const offers = await ovhProvisionCall(credentials, "GET", `/order/cart/${cartId}/vps`);
    const offer = pickOffer(offers, mapping.planCode, duration);
    if (!offer) throw new Error("Giỏ OVHcloud không có đúng plan và thời hạn");

    let itemId = attempt.providerItemId ?? "";
    if (!itemId) {
      const created = asRecord(
        await ovhProvisionCall(credentials, "POST", `/order/cart/${cartId}/vps`, {
          planCode: offer.planCode,
          duration: offer.duration,
          pricingMode: offer.pricingMode,
          quantity: 1,
        }),
      );
      itemId = created?.itemId == null ? "" : String(created.itemId);
      if (!itemId) throw new Error("OVHcloud không trả mã dòng giỏ");
      await markAttempt(attempt.id, { status: "RUNNING", providerItemId: itemId });
    }

    const required = await ovhProvisionCall(
      credentials,
      "GET",
      `/order/cart/${cartId}/item/${itemId}/requiredConfiguration`,
    );
    await ovhProvisionCall(credentials, "POST", `/order/cart/${cartId}/item/${itemId}/configuration`, {
      label: "vps_datacenter",
      value: configValue(required, "vps_datacenter", CLOUDOPS_PILOT_DATACENTER),
    });
    await ovhProvisionCall(credentials, "POST", `/order/cart/${cartId}/item/${itemId}/configuration`, {
      label: "vps_os",
      value: configValue(required, "vps_os", osImage),
    });

    const preview = await ovhProvisionCall(credentials, "GET", `/order/cart/${cartId}/checkout`);
    await saveCost(attempt.id, orderItemId, preview);

    await markAttempt(attempt.id, { status: "RUNNING", checkoutStartedAt: new Date() });
    checkoutStarted = true;
    const checkedOut = await ovhProvisionCall(credentials, "POST", `/order/cart/${cartId}/checkout`, {
      autoPayWithPreferredPaymentMethod: true,
      waiveRetractationPeriod: true,
    });
    await saveCost(attempt.id, orderItemId, checkedOut);
    const orderId = priceFromCheckout(checkedOut)?.orderId ?? "";
    if (!orderId) {
      await markAttempt(attempt.id, {
        status: "UNKNOWN",
        errorNote: note("Checkout không trả mã đơn OVHcloud"),
      });
      return reconcileCloudProvision(orderItemId);
    }
    await markAttempt(attempt.id, { status: "WAITING_MACHINE", providerOrderId: orderId });
    return reconcileCloudProvision(orderItemId);
  } catch (error) {
    const http = error instanceof OvhHttpError ? error : null;
    const timedOut = http?.status === 0;
    if (checkoutStarted || timedOut && checkoutStarted) {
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
      await markAttempt(attempt.id, {
        status: "UNKNOWN",
        errorNote: note("Chưa xác định kết quả gọi OVHcloud trước khi đặt máy"),
      });
      return {
        orderItemId,
        status: "UNKNOWN",
        serviceName: null,
        ipv4: null,
        note: "Chưa xác định kết quả gọi OVHcloud trước khi đặt máy",
      };
    }
    await markAttempt(attempt.id, { status: "FAILED", errorNote: note(message) });
    return { orderItemId, status: "FAILED", serviceName: null, ipv4: null, note: note(message) };
  }
}

export async function reconcileOpenCloudProvisions() {
  const rows = await prisma.cloudProvisionAttempt.findMany({
    where: { status: { in: ["WAITING_MACHINE", "UNKNOWN", "RUNNING"] } },
    take: 20,
  });
  for (const row of rows) {
    if (row.status === "RUNNING" && Date.now() - row.updatedAt.getTime() < RUNNING_STALE_MS) continue;
    if (row.status === "RUNNING" && !row.checkoutStartedAt) {
      await markAttempt(row.id, { status: "FAILED", errorNote: note("Lần cấp phát bị gián đoạn trước khi đặt máy") });
      continue;
    }
    if (row.status === "RUNNING") {
      await markAttempt(row.id, { status: "UNKNOWN", errorNote: note("Cần đối soát sau khi bị gián đoạn") });
    }
    await reconcileCloudProvision(row.orderItemId);
  }
}

export async function listPendingCloudProvisionJobs() {
  return prisma.fulfillmentJob.findMany({
    where: {
      status: "WAITING_HUMAN",
      orderItem: {
        variant: { sku: { startsWith: "KYN-CS-VPS2-" } },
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

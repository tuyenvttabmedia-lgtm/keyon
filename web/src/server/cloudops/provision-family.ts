import { prisma } from "@/lib/db";
import {
  CLOUDOPS_DEDICATED_PROVIDER_OS,
  cloudOpsDedicatedPlanCode,
  cloudOpsHostingDomainFromTitle,
  cloudOpsOrderFamily,
  cloudOpsOrderPlanCode,
  cloudOpsProviderDuration,
} from "@/lib/cloudops-order";
import { cloudOpsDatacenterCodeFromOrderTitle } from "@/lib/cloudops-manual-delivery";
import { attachIncludedHostingOptions } from "@/server/cloudops/hosting-options";
import { assertOvhCostWithinSale, createOvhCart, ovhCheckoutPrice } from "@/server/cloudops/ovh-cart";
import {
  CLOUDOPS_PROVIDER_ACCOUNT_ID,
  OvhHttpError,
  ovhProvisionCall,
  type OvhCredentials,
} from "@/server/cloudops/ovh-client";

export type FamilyProvisionHooks = {
  markAttempt: (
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
  ) => Promise<void>;
  saveCost: (attemptId: string, orderItemId: string, checkout: unknown) => Promise<void>;
  note: (text: string) => string;
};

type AttemptState = {
  id: string;
  cartId: string | null;
  providerItemId: string | null;
  idempotencyKey: string;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function configValue(required: unknown, label: string, wanted: string) {
  if (!Array.isArray(required)) return wanted;
  const row = required.map(asRecord).find((item) => asString(item?.label) === label);
  const fields = Array.isArray(row?.fields) ? row.fields.map(asString).filter(Boolean) : [];
  const match = fields.find((field) => field.toLowerCase() === wanted.toLowerCase());
  if (!match && fields.length > 0) throw new Error(`OVHcloud không nhận giá trị ${label} của đơn`);
  return match || wanted;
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
      if (duration === "P1Y" && pricingMode !== "upfront12" && pricingMode !== "default") continue;
      return { planCode, duration, pricingMode };
    }
  }
  return null;
}

function orderIdFromCheckout(value: unknown) {
  const order = asRecord(value);
  return order?.orderId == null ? "" : String(order.orderId);
}

export async function readFamilyResource(credentials: OvhCredentials, family: "dedicated" | "hosting", serviceName: string) {
  try {
    if (family === "dedicated") {
      const detail = asRecord(await ovhProvisionCall(credentials, "GET", `/dedicated/server/${serviceName}`));
      const infos = asRecord(await ovhProvisionCall(credentials, "GET", `/dedicated/server/${serviceName}/serviceInfos`));
      const ip = asString(detail?.ip);
      return {
        ipv4: /^(?:\d{1,3}\.){3}\d{1,3}$/.test(ip) ? ip : "",
        state: asString(detail?.state),
        expiration: asString(infos?.expiration).slice(0, 10),
        ready: Boolean(detail) && asString(detail?.state) === "ok",
      };
    }
    const detail = asRecord(await ovhProvisionCall(credentials, "GET", `/hosting/web/${serviceName}`));
    const infos = asRecord(await ovhProvisionCall(credentials, "GET", `/hosting/web/${serviceName}/serviceInfos`));
    const ip = asString(detail?.hostingIp) || asString(detail?.clusterIp);
    const state = asString(detail?.state);
    return {
      ipv4: /^(?:\d{1,3}\.){3}\d{1,3}$/.test(ip) ? ip : "",
      state,
      expiration: asString(infos?.expiration).slice(0, 10),
      ready: state === "active",
    };
  } catch (error) {
    if (error instanceof OvhHttpError && (error.status === 404 || error.status === 0)) return null;
    throw error;
  }
}

export async function recordFamilyService(input: {
  orderItemId: string;
  family: "dedicated" | "hosting";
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
    throw new Error("Chưa xác minh được hạn dịch vụ trên OVHcloud");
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
  if (taken) throw new Error("Dịch vụ này đã gắn với đơn khác");

  const family = input.family === "dedicated" ? "DEDICATED" : "HOSTING";
  const kind = input.family === "dedicated" ? "DEDICATED_SERVER" : "HOSTING";
  if (item.cloudService) {
    await prisma.cloudService.update({ where: { id: item.cloudService.id }, data: { family } });
    await prisma.cloudResource.updateMany({
      where: { cloudServiceId: item.cloudService.id },
      data: {
        kind,
        providerExpiresAt: expiresAt,
        providerResourceId: input.serviceName,
        ipv4: input.ipv4,
        osImage: input.osImage,
        region: input.datacenter,
        status: "SYNCED",
        providerState: "running",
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
      family,
      planCode: cloudOpsOrderPlanCode(item.variant.sku) ?? item.variant.sku,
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
          kind,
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

export async function checkoutFamilyCart(input: {
  credentials: OvhCredentials;
  orderItemId: string;
  sku: string;
  title: string;
  durationMonths: number;
  salePriceVnd: number;
  attempt: AttemptState;
  hooks: FamilyProvisionHooks;
}): Promise<{ status: "WAITING_MACHINE" | "UNKNOWN" | "FAILED"; orderId: string; note: string | null; checkoutStarted: boolean }> {
  const family = cloudOpsOrderFamily(input.sku);
  if (family !== "dedicated" && family !== "hosting") {
    return { status: "FAILED", orderId: "", note: "Dòng sản phẩm không dùng adapter này", checkoutStarted: false };
  }

  let checkoutStarted = false;
  try {
    const cartId = await createOvhCart(input.credentials, input.attempt.idempotencyKey);
    await input.hooks.markAttempt(input.attempt.id, { status: "RUNNING", cartId, providerItemId: null });
    const cartPath = family === "dedicated" ? "eco" : "webHosting";
    const planCode =
      family === "dedicated"
        ? cloudOpsDedicatedPlanCode(input.sku, cloudOpsDatacenterCodeFromOrderTitle(input.title))
        : cloudOpsOrderPlanCode(input.sku);
    const duration = cloudOpsProviderDuration(family, input.durationMonths);
    if (!planCode || !duration) throw new Error("SKU chưa khớp plan cấp phát");

    const offers = await ovhProvisionCall(input.credentials, "GET", `/order/cart/${cartId}/${cartPath}`);
    const offer = pickOffer(offers, planCode, duration);
    if (!offer) throw new Error("Giỏ OVHcloud không có đúng plan và thời hạn");

    const created = asRecord(
      await ovhProvisionCall(input.credentials, "POST", `/order/cart/${cartId}/${cartPath}`, {
        planCode: offer.planCode,
        duration: offer.duration,
        pricingMode: offer.pricingMode,
        quantity: 1,
      }),
    );
    const itemId = created?.itemId == null ? "" : String(created.itemId);
    if (!itemId) throw new Error("OVHcloud không trả mã dòng giỏ");
    await input.hooks.markAttempt(input.attempt.id, { status: "RUNNING", providerItemId: itemId });

    const required = await ovhProvisionCall(
      input.credentials,
      "GET",
      `/order/cart/${cartId}/item/${itemId}/requiredConfiguration`,
    );
    if (family === "dedicated") {
      const datacenter = cloudOpsDatacenterCodeFromOrderTitle(input.title).toLowerCase();
      await ovhProvisionCall(input.credentials, "POST", `/order/cart/${cartId}/item/${itemId}/configuration`, {
        label: "dedicated_datacenter",
        value: configValue(required, "dedicated_datacenter", datacenter),
      });
      await ovhProvisionCall(input.credentials, "POST", `/order/cart/${cartId}/item/${itemId}/configuration`, {
        label: "dedicated_os",
        value: configValue(required, "dedicated_os", CLOUDOPS_DEDICATED_PROVIDER_OS),
      });
      await ovhProvisionCall(input.credentials, "POST", `/order/cart/${cartId}/item/${itemId}/configuration`, {
        label: "region",
        value: configValue(required, "region", "canada"),
      });
    } else {
      const domain = cloudOpsHostingDomainFromTitle(input.title);
      if (!domain) throw new Error("Đơn Hosting thiếu tên miền");
      await ovhProvisionCall(input.credentials, "POST", `/order/cart/${cartId}/item/${itemId}/configuration`, {
        label: "webhosting_domain",
        value: configValue(required, "webhosting_domain", domain),
      });
      await attachIncludedHostingOptions(input.credentials, { cartId, itemId, offer, domain });
    }

    const preview = await ovhProvisionCall(input.credentials, "GET", `/order/cart/${cartId}/checkout`);
    await input.hooks.saveCost(input.attempt.id, input.orderItemId, preview);
    await assertOvhCostWithinSale(ovhCheckoutPrice(preview), input.salePriceVnd);
    const starting = await prisma.cloudProvisionAttempt.updateMany({
      where: { id: input.attempt.id, status: "RUNNING", checkoutStartedAt: null, cartId },
      data: { checkoutStartedAt: new Date() },
    });
    if (starting.count !== 1) {
      return { status: "FAILED", orderId: "", note: "Lần cấp phát đã bị gián đoạn trước khi đặt", checkoutStarted };
    }
    checkoutStarted = true;
    const checkedOut = await ovhProvisionCall(input.credentials, "POST", `/order/cart/${cartId}/checkout`, {
      autoPayWithPreferredPaymentMethod: true,
      waiveRetractationPeriod: true,
    });
    const orderId = orderIdFromCheckout(checkedOut);
    if (!orderId) {
      await input.hooks.markAttempt(input.attempt.id, {
        status: "UNKNOWN",
        errorNote: input.hooks.note("Checkout không trả mã đơn OVHcloud"),
      });
      return { status: "UNKNOWN", orderId: "", note: "Checkout không trả mã đơn OVHcloud", checkoutStarted };
    }
    await input.hooks.markAttempt(input.attempt.id, { status: "WAITING_MACHINE", providerOrderId: orderId });
    await input.hooks.saveCost(input.attempt.id, input.orderItemId, checkedOut).catch(() => undefined);
    return { status: "WAITING_MACHINE", orderId, note: null, checkoutStarted };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Không cấp phát được";
    if (checkoutStarted) {
      await input.hooks.markAttempt(input.attempt.id, {
        status: "UNKNOWN",
        errorNote: input.hooks.note("Chưa xác định kết quả đặt dịch vụ"),
      });
      return { status: "UNKNOWN", orderId: "", note: "Chưa xác định kết quả đặt dịch vụ", checkoutStarted };
    }
    await input.hooks.markAttempt(input.attempt.id, { status: "FAILED", errorNote: input.hooks.note(message) });
    return { status: "FAILED", orderId: "", note: message, checkoutStarted };
  }
}

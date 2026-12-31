import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { CLOUDOPS_PILOT_DATACENTER } from "@/lib/cloudops-pilot";
import { isOvhCloudAccount } from "@/lib/cloudops-providers";
import { openCloudOpsAlert } from "@/server/cloudops/alerts";
import { resolveOvhCredentials } from "@/server/cloudops/credentials";
import { cloudOpsLiveProvisionEnabled, cloudOpsLiveRenewalEnabled, cloudOpsRenewalBlockReason } from "@/server/cloudops/gates";
import { ovhProvisionCall } from "@/server/cloudops/ovh-client";
import { assertOvhCheckoutCost } from "@/server/cloudops/ovh-cost";
import {
  CLOUDOPS_DEDICATED_OS,
  CLOUDOPS_WINDOWS_DEFAULT_OS,
  cloudOpsDedicatedPlanCode,
  cloudOpsOrderFamily,
  cloudOpsOrderOsAllowed,
  cloudOpsOrderOsChoices,
  cloudOpsOrderPlanCode,
  isCloudOpsHostingDomain,
  isCloudOpsOrderSku,
  normalizeCloudOpsHostingDomain,
} from "@/lib/cloudops-order";
import {
  cloudOpsRegionLabel,
  isCloudOpsVpsDatacenter,
  normalizeCloudOpsVpsDatacenter,
} from "@/lib/cloudops-regions";
import { mappingOsImages } from "@/server/cloudops/pricing";
import { isCloudOpsVnSku } from "@/lib/cloudops-vn";
import { assertCloudNestCheckout, cloudNestSkuSellable, readCloudNestOffer } from "@/server/cloudops/cloudnest/checkout";
import {
  assertDedicatedDatacenterAvailable,
  assertVpsDatacenterAvailable,
  pickDefaultRegion,
  readDedicatedPlanRegions,
  readVpsDatacenterRegions,
} from "@/server/cloudops/regions";

export function cloudOpsDatacenterLabel(code: string | null | undefined) {
  return cloudOpsRegionLabel(code);
}

const HOSTING_DOMAIN_HOLD = ["PENDING_PAYMENT", "PAID", "FULFILLING", "COMPLETED"] as const;
const CLOUD_UNAVAILABLE = "Gói này tạm thời chưa nhận đơn mới. Vui lòng thử lại sau.";
const STOCK_UNKNOWN = "Chưa kiểm tra được tình trạng còn hàng. Vui lòng thử lại sau ít phút.";

type HostingDomainDb = Pick<Prisma.TransactionClient, "orderItem" | "cloudResource">;

/** True when another open hosting order or delivered hosting service already uses this domain. */
export async function cloudOpsHostingDomainTaken(
  domain: string,
  opts?: { exceptOrderItemId?: string; db?: HostingDomainDb },
) {
  const normalized = normalizeCloudOpsHostingDomain(domain);
  if (!normalized) return false;
  const db = opts?.db ?? prisma;
  const except = opts?.exceptOrderItemId;
  const [order, resource] = await Promise.all([
    db.orderItem.findFirst({
      where: {
        ...(except ? { id: { not: except } } : {}),
        variant: { sku: { startsWith: "KYN-HOST-" } },
        title: { endsWith: ` — ${normalized}` },
        order: { status: { in: [...HOSTING_DOMAIN_HOLD] } },
      },
      select: { id: true },
    }),
    db.cloudResource.findFirst({
      where: {
        kind: "HOSTING",
        cloudService: {
          status: { not: "CANCELLED" },
          ...(except ? { orderItemId: { not: except } } : {}),
        },
        OR: [{ hostname: normalized }, { providerResourceId: normalized }, { osImage: normalized }],
      },
      select: { id: true },
    }),
  ]);
  return Boolean(order || resource);
}

/** Live OVH checkout must be able to pay the provider before KEYON takes the customer's money. */
export async function assertOvhCloudChargeReady() {
  const credentials = await resolveOvhCredentials();
  if (!credentials) {
    throw new AppError(CLOUD_UNAVAILABLE, 503, "CLOUD_UNAVAILABLE");
  }
  try {
    const methods = await ovhProvisionCall(credentials, "GET", "/me/payment/method");
    if (Array.isArray(methods) && methods.length > 0) return;
  } catch {
    throw new AppError(CLOUD_UNAVAILABLE, 503, "CLOUD_UNAVAILABLE");
  }
  await openCloudOpsAlert({
    level: "error",
    code: "OVH_NO_PAYMENT_METHOD",
    message: "Tài khoản OVHcloud chưa có phương thức thanh toán. Đã chặn đơn cloud mới.",
    correlationId: "cloudops-ovh-payment",
  });
  throw new AppError(CLOUD_UNAVAILABLE, 409, "CLOUD_UNAVAILABLE");
}

function expectedFamily(sku: string) {
  const family = cloudOpsOrderFamily(sku);
  if (family === "dedicated") return "DEDICATED";
  if (family === "hosting") return "HOSTING";
  if (family === "linux" || family === "windows") return "VPS";
  return null;
}

export async function cloudOpsSkuSellable(sku: string | null | undefined) {
  if (sku && isCloudOpsVnSku(sku)) return cloudNestSkuSellable(sku);
  if (!isCloudOpsOrderSku(sku) || !sku) return false;
  const mapping = await prisma.cloudPlanMapping.findUnique({ where: { sku } });
  const family = expectedFamily(sku);
  if (!mapping || !mapping.enabled || !family || mapping.family !== family) return false;
  if (!isOvhCloudAccount(mapping.providerAccountId)) return false;
  if (mapping.planCode !== cloudOpsOrderPlanCode(sku)) return false;
  if (family === "HOSTING") return mapping.datacenter === "HOSTING";
  return mapping.datacenter === CLOUDOPS_PILOT_DATACENTER;
}

export type CloudOpsCheckoutOffer = {
  family: "linux" | "windows" | "dedicated" | "hosting";
  osImage: string;
  datacenter: string;
  datacenterLabel: string;
  domain: string;
  osImages: string[];
  regions: Array<{ code: string; label: string; available: boolean }>;
  saleExtraVnd?: number;
  addons?: {
    addCpu: number;
    addRamGb: number;
    addDiskGb: number;
    addIp: number;
    backup: "" | "7d" | "30d";
    region: "auto" | "hcm" | "hn";
  };
};

export async function assertCloudOpsCheckout(input: {
  sku: string;
  quantity: number;
  osImage?: string;
  datacenter?: string;
  domain?: string;
  addons?: unknown;
  renewal?: boolean;
}): Promise<CloudOpsCheckoutOffer | null> {
  const cloudPrefix = /^(KYN-CS-|KYN-VPSW-|KYN-DS-|KYN-HOST-)/.test(input.sku);
  if (!cloudPrefix) return null;
  if (isCloudOpsVnSku(input.sku)) return assertCloudNestCheckout(input);
  if (input.addons != null) throw new AppError("Cấu hình thêm chỉ áp dụng cho VPS Việt Nam.", 400, "ADDON_INVALID");
  if (!isCloudOpsOrderSku(input.sku)) {
    throw new AppError("Sản phẩm cloud này chưa mở bán.", 400, "CLOUD_NOT_FOR_SALE");
  }
  if (input.quantity !== 1) {
    throw new AppError("Mỗi đơn cloud mua một dịch vụ.", 400, "QUANTITY_RULE");
  }
  if (input.renewal) {
    const family = cloudOpsOrderFamily(input.sku);
    const mapping = await prisma.cloudPlanMapping.findUnique({ where: { sku: input.sku } });
    const osImage = input.osImage?.trim() ?? "";
    if ((family !== "linux" && family !== "windows") || !mapping || !isOvhCloudAccount(mapping.providerAccountId) ||
      mapping.planCode !== cloudOpsOrderPlanCode(input.sku) || cloudOpsRenewalBlockReason()) {
      throw new AppError("Gia hạn trực tuyến cho máy này chưa mở. Vui lòng liên hệ hỗ trợ.", 409, "RENEW_CLOSED");
    }
    if (cloudOpsLiveRenewalEnabled()) await assertOvhCloudChargeReady();
    if (!cloudOpsOrderOsAllowed(input.sku, osImage)) throw new AppError("Chọn hệ điều hành cho máy chủ.", 400, "OS_REQUIRED");
    const requested = normalizeCloudOpsVpsDatacenter(input.datacenter);
    const datacenter = isCloudOpsVpsDatacenter(requested) ? requested : CLOUDOPS_PILOT_DATACENTER;
    if (cloudOpsLiveRenewalEnabled()) await assertOvhCheckoutCost({ sku: input.sku, datacenter, renewal: true });
    return {
      family,
      osImage,
      datacenter,
      datacenterLabel: cloudOpsRegionLabel(datacenter),
      domain: "",
      osImages: [osImage],
      regions: [],
    };
  }
  if (!(await cloudOpsSkuSellable(input.sku))) {
    throw new AppError("Gói cloud này hiện chưa mở bán.", 400, "CLOUD_SKU_DISABLED");
  }
  if (cloudOpsLiveProvisionEnabled()) await assertOvhCloudChargeReady();

  const family = cloudOpsOrderFamily(input.sku)!;
  const mapping = await prisma.cloudPlanMapping.findUniqueOrThrow({ where: { sku: input.sku } });

  if (family === "hosting") {
    const domain = normalizeCloudOpsHostingDomain(input.domain);
    if (!isCloudOpsHostingDomain(domain)) {
      throw new AppError("Nhập tên miền sẽ gắn vào gói Hosting.", 400, "DOMAIN_REQUIRED");
    }
    if (await cloudOpsHostingDomainTaken(domain)) {
      throw new AppError("Tên miền này đã được dùng cho một gói Hosting khác.", 409, "DOMAIN_TAKEN");
    }
    if (cloudOpsLiveProvisionEnabled()) await assertOvhCheckoutCost({ sku: input.sku, datacenter: "HOSTING" });
    return {
      family,
      osImage: "",
      datacenter: "HOSTING",
      datacenterLabel: domain,
      domain,
      osImages: [],
      regions: [],
    };
  }

  const osImage = (input.osImage?.trim() || (family === "dedicated" ? CLOUDOPS_DEDICATED_OS : "")).trim();
  const allowed = mappingOsImages(mapping.osImages).filter((item) => cloudOpsOrderOsAllowed(input.sku, item));
  const choices = allowed.length ? allowed : cloudOpsOrderOsChoices(input.sku);
  if (!cloudOpsOrderOsAllowed(input.sku, osImage) || !choices.includes(osImage)) {
    throw new AppError("Chọn hệ điều hành cho máy chủ.", 400, "OS_REQUIRED");
  }

  if (family === "dedicated") {
    const requested = (input.datacenter ?? "").trim().toLowerCase();
    const offer = await readDedicatedPlanRegions(cloudOpsOrderPlanCode(input.sku) ?? "");
    if (!offer.live && !offer.regions.some((item) => item.available)) throw new AppError(STOCK_UNKNOWN, 503, "CLOUD_UNAVAILABLE");
    const selected = requested ? offer.regions.find((item) => item.code === requested) : pickDefaultRegion(offer.regions);
    if (!selected || !cloudOpsDedicatedPlanCode(input.sku, selected.code)) {
      throw new AppError("Chọn khu vực đặt máy chủ.", 400, "DATACENTER_REQUIRED");
    }
    const available = await assertDedicatedDatacenterAvailable({
      planCode: cloudOpsOrderPlanCode(input.sku) ?? "",
      datacenter: selected.code,
    });
    if (!available) {
      throw new AppError("Khu vực này hiện hết hàng cho gói đã chọn.", 400, "DATACENTER_UNAVAILABLE");
    }
    if (cloudOpsLiveProvisionEnabled()) await assertOvhCheckoutCost({ sku: input.sku, datacenter: available.code });
    return {
      family,
      osImage,
      datacenter: available.code,
      datacenterLabel: available.label,
      domain: "",
      osImages: choices,
      regions: offer.regions,
    };
  }

  const offer = await readVpsDatacenterRegions({
    planCode: mapping.planCode,
    osImage,
    family: family === "windows" ? "windows" : "linux",
  });
  if (!offer.live && !offer.regions.some((item) => item.available)) throw new AppError(STOCK_UNKNOWN, 503, "CLOUD_UNAVAILABLE");
  const requested = normalizeCloudOpsVpsDatacenter(input.datacenter) || pickDefaultRegion(offer.regions)?.code || "";
  if (!isCloudOpsVpsDatacenter(requested)) {
    throw new AppError("Chọn khu vực đặt máy chủ.", 400, "DATACENTER_REQUIRED");
  }
  const available = await assertVpsDatacenterAvailable({
    datacenter: requested,
    osImage,
    planCode: mapping.planCode,
    family: family === "windows" ? "windows" : "linux",
  });
  if (!available) {
    throw new AppError("Khu vực này hiện hết hàng cho gói và hệ điều hành đã chọn.", 400, "DATACENTER_UNAVAILABLE");
  }
  if (cloudOpsLiveProvisionEnabled()) await assertOvhCheckoutCost({ sku: input.sku, datacenter: available.code });

  return {
    family,
    osImage,
    datacenter: available.code,
    datacenterLabel: available.label,
    domain: "",
    osImages: choices,
    regions: offer.regions,
  };
}

export async function readCloudOpsOffer(sku: string | null | undefined) {
  if (!(await cloudOpsSkuSellable(sku)) || !sku) return null;
  if (isCloudOpsVnSku(sku)) return readCloudNestOffer(sku);
  const family = cloudOpsOrderFamily(sku);
  const mapping = await prisma.cloudPlanMapping.findUnique({ where: { sku } });
  if (!family || !mapping) return null;

  if (family === "hosting") {
    return {
      family,
      datacenter: "",
      datacenterLabel: "",
      osImages: [] as string[],
      regions: [] as Array<{ code: string; label: string; available: boolean }>,
      regionsLive: true,
    };
  }

  const osImages = mappingOsImages(mapping.osImages).filter((item) => cloudOpsOrderOsAllowed(sku, item));
  const fallbackOs =
    family === "windows"
      ? osImages.includes(CLOUDOPS_WINDOWS_DEFAULT_OS)
        ? CLOUDOPS_WINDOWS_DEFAULT_OS
        : osImages[0]
      : family === "dedicated"
        ? CLOUDOPS_DEDICATED_OS
        : osImages.includes("Ubuntu 24.04")
          ? "Ubuntu 24.04"
          : osImages[0];

  const offer =
    family === "dedicated"
      ? await readDedicatedPlanRegions(mapping.planCode)
      : await readVpsDatacenterRegions({
          planCode: mapping.planCode,
          osImage: fallbackOs,
          family: family === "windows" ? "windows" : "linux",
        });
  const selected = pickDefaultRegion(offer.regions);
  return {
    family,
    datacenter: selected?.code ?? mapping.datacenter,
    datacenterLabel: selected?.label ?? cloudOpsDatacenterLabel(mapping.datacenter),
    osImages: osImages.length ? osImages : cloudOpsOrderOsChoices(sku),
    regions: offer.regions,
    regionsLive: offer.live,
  };
}

export async function readCloudOpsPilotOffer(sku: string | null | undefined) {
  return readCloudOpsOffer(sku);
}

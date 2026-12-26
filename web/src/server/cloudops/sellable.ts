import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import {
  CLOUDOPS_PILOT_DATACENTER,
  cloudOpsPlanCodeForSku,
  isCloudOpsPilotOs,
  isCloudOpsPilotSku,
} from "@/lib/cloudops-pilot";
import {
  cloudOpsRegionLabel,
  isCloudOpsVpsDatacenter,
  normalizeCloudOpsVpsDatacenter,
} from "@/lib/cloudops-regions";
import { mappingOsImages } from "@/server/cloudops/pricing";
import {
  assertVpsDatacenterAvailable,
  pickDefaultRegion,
  readVpsDatacenterRegions,
} from "@/server/cloudops/regions";

export function cloudOpsDatacenterLabel(code: string | null | undefined) {
  return cloudOpsRegionLabel(code);
}

export async function cloudOpsSkuSellable(sku: string | null | undefined) {
  if (!isCloudOpsPilotSku(sku)) return false;
  const mapping = await prisma.cloudPlanMapping.findUnique({ where: { sku: sku! } });
  if (!mapping || !mapping.enabled || mapping.family !== "VPS") return false;
  if (mapping.planCode !== cloudOpsPlanCodeForSku(sku)) return false;
  if (mapping.datacenter !== CLOUDOPS_PILOT_DATACENTER) return false;
  return true;
}

export async function assertCloudOpsCheckout(input: {
  sku: string;
  quantity: number;
  osImage?: string;
  datacenter?: string;
}) {
  if (!input.sku.startsWith("KYN-CS-")) return null;
  if (!isCloudOpsPilotSku(input.sku)) {
    throw new AppError("Sản phẩm cloud này chưa mở bán.", 400, "CLOUD_NOT_FOR_SALE");
  }
  if (input.quantity !== 1) {
    throw new AppError("Mỗi đơn VPS mua một máy.", 400, "QUANTITY_RULE");
  }
  const mapping = await prisma.cloudPlanMapping.findUnique({ where: { sku: input.sku } });
  if (!mapping || !mapping.enabled || mapping.family !== "VPS") {
    throw new AppError("Gói VPS này hiện chưa mở bán.", 400, "CLOUD_SKU_DISABLED");
  }
  if (mapping.planCode !== cloudOpsPlanCodeForSku(input.sku) || mapping.datacenter !== CLOUDOPS_PILOT_DATACENTER) {
    throw new AppError("Cấu hình gói VPS chưa khớp catalog đang bán.", 400, "CLOUD_MAPPING");
  }
  const osImage = input.osImage?.trim() ?? "";
  const allowed = mappingOsImages(mapping.osImages).filter((item) => isCloudOpsPilotOs(item));
  if (!isCloudOpsPilotOs(osImage) || !allowed.includes(osImage)) {
    throw new AppError("Chọn hệ điều hành cho VPS.", 400, "OS_REQUIRED");
  }

  const offer = await readVpsDatacenterRegions({
    planCode: mapping.planCode,
    osImage,
    family: "linux",
  });
  const requested = normalizeCloudOpsVpsDatacenter(input.datacenter) || pickDefaultRegion(offer.regions)?.code || "";
  if (!isCloudOpsVpsDatacenter(requested)) {
    throw new AppError("Chọn khu vực đặt máy chủ.", 400, "DATACENTER_REQUIRED");
  }
  const available = await assertVpsDatacenterAvailable({
    datacenter: requested,
    osImage,
    planCode: mapping.planCode,
  });
  if (!available) {
    throw new AppError("Khu vực này hiện hết hàng cho gói và hệ điều hành đã chọn.", 400, "DATACENTER_UNAVAILABLE");
  }

  return {
    osImage,
    datacenter: available.code,
    datacenterLabel: available.label,
    osImages: allowed,
    regions: offer.regions,
  };
}

export async function readCloudOpsPilotOffer(sku: string | null | undefined) {
  if (!(await cloudOpsSkuSellable(sku))) return null;
  const mapping = await prisma.cloudPlanMapping.findUnique({ where: { sku: sku! } });
  if (!mapping) return null;
  const osImages = mappingOsImages(mapping.osImages).filter((item) => isCloudOpsPilotOs(item));
  const offer = await readVpsDatacenterRegions({
    planCode: mapping.planCode,
    osImage: osImages.includes("Ubuntu 24.04") ? "Ubuntu 24.04" : osImages[0],
    family: "linux",
  });
  const selected = pickDefaultRegion(offer.regions);
  return {
    datacenter: selected?.code ?? mapping.datacenter,
    datacenterLabel: selected?.label ?? cloudOpsDatacenterLabel(mapping.datacenter),
    osImages,
    regions: offer.regions,
    regionsLive: offer.live,
  };
}

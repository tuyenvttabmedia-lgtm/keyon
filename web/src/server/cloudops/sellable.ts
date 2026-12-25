import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import {
  CLOUDOPS_PILOT_DATACENTER,
  CLOUDOPS_PILOT_DATACENTER_LABEL,
  CLOUDOPS_PILOT_PLAN_CODE,
  isCloudOpsPilotOs,
  isCloudOpsPilotSku,
} from "@/lib/cloudops-pilot";
import { mappingOsImages } from "@/server/cloudops/pricing";

export function cloudOpsDatacenterLabel(code: string | null | undefined) {
  if (code === CLOUDOPS_PILOT_DATACENTER) return CLOUDOPS_PILOT_DATACENTER_LABEL;
  return code?.trim() || "";
}

export async function cloudOpsSkuSellable(sku: string | null | undefined) {
  if (!isCloudOpsPilotSku(sku)) return false;
  const mapping = await prisma.cloudPlanMapping.findUnique({ where: { sku: sku! } });
  if (!mapping || !mapping.enabled || mapping.family !== "VPS") return false;
  if (mapping.planCode !== CLOUDOPS_PILOT_PLAN_CODE) return false;
  if (mapping.datacenter !== CLOUDOPS_PILOT_DATACENTER) return false;
  return true;
}

export async function assertCloudOpsCheckout(input: {
  sku: string;
  quantity: number;
  osImage?: string;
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
  if (mapping.planCode !== CLOUDOPS_PILOT_PLAN_CODE || mapping.datacenter !== CLOUDOPS_PILOT_DATACENTER) {
    throw new AppError("Cấu hình gói VPS chưa khớp catalog đang bán.", 400, "CLOUD_MAPPING");
  }
  const osImage = input.osImage?.trim() ?? "";
  const allowed = mappingOsImages(mapping.osImages).filter((item) => isCloudOpsPilotOs(item));
  if (!isCloudOpsPilotOs(osImage) || !allowed.includes(osImage)) {
    throw new AppError("Chọn hệ điều hành cho VPS.", 400, "OS_REQUIRED");
  }
  return {
    osImage,
    datacenter: mapping.datacenter,
    datacenterLabel: cloudOpsDatacenterLabel(mapping.datacenter),
    osImages: allowed,
  };
}

export async function readCloudOpsPilotOffer(sku: string | null | undefined) {
  if (!(await cloudOpsSkuSellable(sku))) return null;
  const mapping = await prisma.cloudPlanMapping.findUnique({ where: { sku: sku! } });
  if (!mapping) return null;
  return {
    datacenter: mapping.datacenter,
    datacenterLabel: cloudOpsDatacenterLabel(mapping.datacenter),
    osImages: mappingOsImages(mapping.osImages).filter((item) => isCloudOpsPilotOs(item)),
  };
}

import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { CLOUDOPS_VN_REGION, CLOUDOPS_VN_REGION_LABEL, cloudOpsVnOsAllowed, parseCloudOpsVnSku } from "@/lib/cloudops-vn";
import { openCloudOpsAlert } from "@/server/cloudops/alerts";
import {
  cloudNestCostAcceptable,
  cloudNestErrorCode,
  cloudNestFailureNote,
  cloudNestGateOpen,
  cloudNestOrderInput,
  cloudNestProvider,
  readCloudNestPlan,
} from "@/server/cloudops/cloudnest/common";
import { readMappedVnPlan } from "@/server/cloudops/providers";
import type { CloudOpsCheckoutOffer } from "@/server/cloudops/sellable";

const UNAVAILABLE = "Gói VPS này tạm thời chưa nhận đơn mới. Vui lòng thử lại sau.";

export async function cloudNestSkuSellable(sku: string) {
  const mapping = await readMappedVnPlan(sku);
  if (!mapping?.enabled) return false;
  const provider = await cloudNestProvider();
  return Boolean(provider && cloudNestGateOpen(provider, "provision") && cloudNestGateOpen(provider, "auto_provision"));
}

export async function readCloudNestOffer(sku: string) {
  const parsed = parseCloudOpsVnSku(sku);
  const mapping = await readMappedVnPlan(sku);
  if (!parsed || !mapping) return null;
  return {
    family: parsed.family,
    datacenter: CLOUDOPS_VN_REGION,
    datacenterLabel: CLOUDOPS_VN_REGION_LABEL,
    osImages: mapping.osImages.filter((os) => cloudOpsVnOsAllowed(sku, os)),
    regions: [{ code: CLOUDOPS_VN_REGION, label: CLOUDOPS_VN_REGION_LABEL, available: true }],
    regionsLive: true,
  };
}

export async function assertCloudNestCheckout(input: {
  sku: string;
  quantity: number;
  osImage?: string;
  renewal?: boolean;
}): Promise<CloudOpsCheckoutOffer> {
  if (input.quantity !== 1) throw new AppError("Mỗi đơn cloud mua một dịch vụ.", 400, "QUANTITY_RULE");
  const parsed = parseCloudOpsVnSku(input.sku);
  const mapping = await readMappedVnPlan(input.sku);
  const provider = await cloudNestProvider();
  if (!parsed || !mapping || !provider) throw new AppError("Gói cloud này hiện chưa mở bán.", 400, "CLOUD_SKU_DISABLED");
  const open = input.renewal ? cloudNestGateOpen(provider, "renewal") : mapping.enabled && cloudNestGateOpen(provider, "provision") && cloudNestGateOpen(provider, "auto_provision");
  if (!open) throw new AppError("Gói cloud này hiện chưa mở bán.", 400, "CLOUD_SKU_DISABLED");

  const osImage = input.osImage?.trim() ?? "";
  const allowed = cloudOpsVnOsAllowed(input.sku, osImage);
  const order = allowed && !input.renewal ? cloudNestOrderInput(mapping, osImage) : null;
  if (!allowed || (!input.renewal && !order)) throw new AppError("Chọn hệ điều hành cho máy chủ.", 400, "OS_REQUIRED");

  if (order) {
    const variant = await prisma.productVariant.findUnique({ where: { sku: input.sku }, select: { priceVnd: true } });
    try {
      const plan = await readCloudNestPlan(provider, mapping.planCode);
      if (plan === null || plan?.soldOut || plan?.termsOff.includes(String(mapping.termMonths))) {
        throw new AppError(UNAVAILABLE, 409, "CLOUD_UNAVAILABLE");
      }
      const quote = await provider.quote(order);
      if (!quote.osFits) throw new AppError("Hệ điều hành này chưa phù hợp với gói đã chọn.", 400, "OS_REQUIRED");
      if (!variant || !cloudNestCostAcceptable(input.sku, variant.priceVnd, quote.total.amount)) {
        await openCloudOpsAlert({
          level: "error",
          code: "CLOUDNEST_COST_HIGH",
          message: `Giá vốn CloudNest cho ${input.sku} là ${quote.total.amount.toLocaleString("vi-VN")}đ, vượt ngưỡng. Đã chặn đơn mới.`,
          correlationId: `cloudnest-cost:${input.sku}`,
        });
        throw new AppError(UNAVAILABLE, 409, "CLOUD_UNAVAILABLE");
      }
      if (!quote.affordable) {
        await openCloudOpsAlert({
          level: "error",
          code: "CLOUDNEST_LOW_BALANCE",
          message: "Số dư ví CloudNest không đủ cho đơn VPS mới. Đã chặn đơn mới.",
          correlationId: "cloudnest-balance",
        });
        throw new AppError(UNAVAILABLE, 409, "CLOUD_UNAVAILABLE");
      }
    } catch (error) {
      if (error instanceof AppError) throw error;
      if (cloudNestErrorCode(error) === "invalid_os") throw new AppError("Hệ điều hành này hiện chưa khả dụng.", 400, "OS_REQUIRED");
      await openCloudOpsAlert({
        level: "warn",
        code: "CLOUDNEST_CHECKOUT_BLOCKED",
        message: `Không kiểm tra được gói ${input.sku}: ${cloudNestFailureNote(error)}`,
        correlationId: "cloudnest-checkout",
      });
      throw new AppError(UNAVAILABLE, 503, "CLOUD_UNAVAILABLE");
    }
  }

  return {
    family: parsed.family,
    osImage,
    datacenter: CLOUDOPS_VN_REGION,
    datacenterLabel: CLOUDOPS_VN_REGION_LABEL,
    domain: "",
    osImages: mapping.osImages.filter((os) => cloudOpsVnOsAllowed(input.sku, os)),
    regions: [{ code: CLOUDOPS_VN_REGION, label: CLOUDOPS_VN_REGION_LABEL, available: true }],
  };
}

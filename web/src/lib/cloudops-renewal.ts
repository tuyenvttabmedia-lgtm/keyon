import { cloudOpsRenewSkusFor, isCloudOpsPilotSku, type CloudOpsPilotSku } from "@/lib/cloudops-pilot";
import {
  CLOUDOPS_ORDER_SKUS,
  cloudOpsOrderPlanCode,
  cloudOpsSkuTermMonths,
  isCloudOpsOrderSku,
  isCloudOpsWindowsSku,
} from "@/lib/cloudops-order";
import { parseCloudOpsVnPublicSku } from "@/lib/cloudops-vn-public";

/** Marks a renewal order that was never paid and has been released. */
export const CLOUDOPS_RENEWAL_ABANDONED = "Đơn gia hạn chưa thanh toán đã hết hạn";

function renewDuration(sku: CloudOpsPilotSku) {
  if (sku.endsWith("-6M")) return { months: 6, duration: "P6M" };
  if (sku.endsWith("-1Y")) return { months: 12, duration: "P1Y" };
  return { months: 1, duration: "P1M" };
}

export const CLOUDOPS_RENEW_DURATIONS = Object.fromEntries(
  (
    [
      "KYN-CS-VPS1-1M",
      "KYN-CS-VPS1-6M",
      "KYN-CS-VPS1-1Y",
      "KYN-CS-VPS2-1M",
      "KYN-CS-VPS2-6M",
      "KYN-CS-VPS2-1Y",
      "KYN-CS-VPS3-1M",
      "KYN-CS-VPS3-6M",
      "KYN-CS-VPS3-1Y",
      "KYN-CS-VPS4-1M",
      "KYN-CS-VPS4-6M",
      "KYN-CS-VPS4-1Y",
    ] as const
  ).map((sku) => [sku, renewDuration(sku)]),
) as Record<CloudOpsPilotSku, { months: number; duration: string }>;

export function cloudOpsRenewDuration(sku: string | null | undefined) {
  const vn = parseCloudOpsVnPublicSku(sku);
  if (vn) return { months: vn.term, duration: vn.term === 12 ? "P1Y" : `P${vn.term}M` };
  if (isCloudOpsWindowsSku(sku)) {
    const months = cloudOpsSkuTermMonths(sku);
    if (months === 1) return { months, duration: "P1M" };
    if (months === 6) return { months, duration: "P6M" };
    if (months === 12) return { months, duration: "P1Y" };
    return null;
  }
  if (!isCloudOpsPilotSku(sku)) return null;
  return CLOUDOPS_RENEW_DURATIONS[sku as CloudOpsPilotSku];
}

/** Renewal terms of the same OVHcloud VPS plan and operating system family. */
export function cloudOpsOvhRenewSkus(sku: string | null | undefined): string[] {
  if (isCloudOpsWindowsSku(sku)) {
    const plan = cloudOpsOrderPlanCode(sku);
    return CLOUDOPS_ORDER_SKUS.filter((item) => isCloudOpsWindowsSku(item) && cloudOpsOrderPlanCode(item) === plan);
  }
  return cloudOpsRenewSkusFor(sku);
}

export function cloudOpsOvhRenewSamePlan(left: string | null | undefined, right: string | null | undefined) {
  return Boolean(right && cloudOpsOvhRenewSkus(left).includes(right));
}

export function cloudOpsBillingCycleLabel(sku: string | null | undefined) {
  const months = cloudOpsRenewDuration(sku)?.months ?? (isCloudOpsOrderSku(sku) ? cloudOpsSkuTermMonths(sku) : null);
  if (!months) return "Theo gói đã mua";
  return `${months} tháng`;
}

export function cloudOpsDurationLabel(duration: string | null | undefined, sku?: string | null) {
  if (duration === "P1M") return "1 tháng";
  if (duration === "P6M") return "6 tháng";
  if (duration === "P1Y") return "12 tháng";
  return cloudOpsBillingCycleLabel(sku);
}

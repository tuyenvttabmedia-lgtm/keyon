import { isCloudOpsPilotSku, type CloudOpsPilotSku } from "@/lib/cloudops-pilot";

export const CLOUDOPS_RENEW_DURATIONS: Record<CloudOpsPilotSku, { months: number; duration: string }> = {
  "KYN-CS-VPS2-1M": { months: 1, duration: "P1M" },
  "KYN-CS-VPS2-6M": { months: 6, duration: "P6M" },
  "KYN-CS-VPS2-1Y": { months: 12, duration: "P1Y" },
};

export function cloudOpsRenewDuration(sku: string | null | undefined) {
  if (!isCloudOpsPilotSku(sku)) return null;
  return CLOUDOPS_RENEW_DURATIONS[sku as CloudOpsPilotSku];
}

export function cloudOpsBillingCycleLabel(sku: string | null | undefined) {
  const duration = cloudOpsRenewDuration(sku);
  if (!duration) return "Theo gói đã mua";
  if (duration.months === 1) return "1 tháng";
  if (duration.months === 6) return "6 tháng";
  return "12 tháng";
}

export function cloudOpsDurationLabel(duration: string | null | undefined, sku?: string | null) {
  if (duration === "P1M") return "1 tháng";
  if (duration === "P6M") return "6 tháng";
  if (duration === "P1Y") return "12 tháng";
  return cloudOpsBillingCycleLabel(sku);
}

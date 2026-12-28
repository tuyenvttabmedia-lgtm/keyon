import { isCloudOpsPilotSku, type CloudOpsPilotSku } from "@/lib/cloudops-pilot";
import { parseCloudOpsVnPublicSku } from "@/lib/cloudops-vn-public";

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

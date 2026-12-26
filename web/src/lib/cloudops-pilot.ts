/**
 * CloudOps VPS Linux catalog sold on KEYON.
 * Four OVHcloud 2027 plans, quantity 1. No provider purchase here.
 */

export const CLOUDOPS_PILOT_PLAN_CODE = "vps-2027-model2";
export const CLOUDOPS_PILOT_DATACENTER = "YNM";
export const CLOUDOPS_PILOT_DATACENTER_LABEL = "Mumbai";
export const CLOUDOPS_PILOT_DEFAULT_OS = "Ubuntu 24.04";

export const CLOUDOPS_LINUX_PLAN_CODES = [
  "vps-2027-model1",
  "vps-2027-model2",
  "vps-2027-model3",
  "vps-2027-model4",
] as const;

export const CLOUDOPS_PILOT_SKUS = [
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
] as const;

/** Linux and BSD images from the WE catalog for the 2027 VPS models. Windows and app images stay out of this Linux catalog. */
export const CLOUDOPS_PILOT_OS = [
  "Ubuntu 26.04",
  "Ubuntu 24.04",
  "Ubuntu 22.04",
  "Debian 13",
  "Debian 12",
  "Fedora 44",
  "Fedora 43",
  "AlmaLinux 10",
  "AlmaLinux 9",
  "AlmaLinux 8",
  "Rocky Linux 10",
  "Rocky Linux 9",
  "Rocky Linux 8",
  "FreeBSD-15-ufs - UEFI",
  "FreeBSD-15-zfs - UEFI",
  "FreeBSD-14.5-ufs - UEFI",
  "FreeBSD-14.5-zfs - UEFI",
  "FreeBSD-14.3 - UEFI",
] as const;

export type CloudOpsPilotSku = (typeof CLOUDOPS_PILOT_SKUS)[number];
export type CloudOpsPilotOs = (typeof CLOUDOPS_PILOT_OS)[number];
export type CloudOpsLinuxPlanCode = (typeof CLOUDOPS_LINUX_PLAN_CODES)[number];

const PLAN_CODE_BY_PREFIX: Record<string, CloudOpsLinuxPlanCode> = {
  "KYN-CS-VPS1-": "vps-2027-model1",
  "KYN-CS-VPS2-": "vps-2027-model2",
  "KYN-CS-VPS3-": "vps-2027-model3",
  "KYN-CS-VPS4-": "vps-2027-model4",
};

export function isCloudOpsPilotSku(sku: string | null | undefined): boolean {
  return Boolean(sku && (CLOUDOPS_PILOT_SKUS as readonly string[]).includes(sku));
}

export function cloudOpsPilotSkuIn() {
  return { in: [...CLOUDOPS_PILOT_SKUS] };
}

export function cloudOpsPlanCodeForSku(sku: string | null | undefined): CloudOpsLinuxPlanCode | null {
  if (!isCloudOpsPilotSku(sku) || !sku) return null;
  for (const [prefix, planCode] of Object.entries(PLAN_CODE_BY_PREFIX)) {
    if (sku.startsWith(prefix)) return planCode;
  }
  return null;
}

export function isCloudOpsLinuxPlanCode(value: string | null | undefined): value is CloudOpsLinuxPlanCode {
  return Boolean(value && (CLOUDOPS_LINUX_PLAN_CODES as readonly string[]).includes(value));
}

export function cloudOpsSkuSamePlan(left: string | null | undefined, right: string | null | undefined) {
  const plan = cloudOpsPlanCodeForSku(left);
  return Boolean(plan && plan === cloudOpsPlanCodeForSku(right));
}

export function cloudOpsRenewSkusFor(sku: string | null | undefined): CloudOpsPilotSku[] {
  const plan = cloudOpsPlanCodeForSku(sku);
  if (!plan) return [];
  return CLOUDOPS_PILOT_SKUS.filter((item) => cloudOpsPlanCodeForSku(item) === plan);
}

export function cloudOpsRenewTermLabel(sku: string) {
  if (sku.endsWith("-6M")) return "6 tháng";
  if (sku.endsWith("-1Y")) return "12 tháng";
  return "1 tháng";
}

export function isCloudOpsPilotOs(value: string | null | undefined): value is CloudOpsPilotOs {
  return Boolean(value && (CLOUDOPS_PILOT_OS as readonly string[]).includes(value));
}

export function cloudOpsPilotOrderTitle(
  productName: string,
  variantName: string,
  osImage: string,
  datacenterLabel = CLOUDOPS_PILOT_DATACENTER_LABEL,
): string {
  return `${productName} — ${variantName} — ${datacenterLabel} — ${osImage}`;
}

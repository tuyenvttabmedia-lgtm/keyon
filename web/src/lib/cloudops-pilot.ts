/**
 * CloudOps Phase 1 pilot catalog.
 * One VPS Linux plan, one datacenter, quantity 1. No provider purchase here.
 */

export const CLOUDOPS_PILOT_PLAN_CODE = "vps-2027-model2";
export const CLOUDOPS_PILOT_DATACENTER = "YNM";
export const CLOUDOPS_PILOT_DATACENTER_LABEL = "Mumbai";
export const CLOUDOPS_PILOT_DEFAULT_OS = "Ubuntu 24.04";

export const CLOUDOPS_PILOT_SKUS = [
  "KYN-CS-VPS2-1M",
  "KYN-CS-VPS2-6M",
  "KYN-CS-VPS2-1Y",
] as const;

/** Linux and BSD images from the WE catalog for vps-2027-model2. Windows and app images stay out of this Linux pilot. */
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

export function isCloudOpsPilotSku(sku: string | null | undefined): boolean {
  return Boolean(sku && (CLOUDOPS_PILOT_SKUS as readonly string[]).includes(sku));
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

/**
 * CloudOps SKUs sold for automatic checkout and provision.
 * Linux pilot helpers stay in cloudops-pilot.ts. This registry covers every live family.
 */

import {
  CLOUDOPS_PILOT_OS,
  CLOUDOPS_PILOT_SKUS,
  cloudOpsPlanCodeForSku,
  isCloudOpsPilotOs,
  isCloudOpsPilotSku,
} from "@/lib/cloudops-pilot";
import { CLOUDOPS_VN_SKUS, isCloudOpsVnSku } from "@/lib/cloudops-vn-public";

export const CLOUDOPS_WINDOWS_OS = [
  "Windows Server 2025 Standard (Desktop)",
  "Windows Server 2022 Standard (Desktop)",
  "Windows Server 2019 Standard (Desktop)",
  "Windows Server 2016 Standard (Desktop)",
] as const;

export const CLOUDOPS_WINDOWS_DEFAULT_OS = "Windows Server 2022 Standard (Desktop)";

export const CLOUDOPS_DEDICATED_OS = "Chưa cài hệ điều hành";
export const CLOUDOPS_DEDICATED_PROVIDER_OS = "none_64.en";

export const CLOUDOPS_WINDOWS_SKUS = [
  "KYN-VPSW-VPS2-1M",
  "KYN-VPSW-VPS2-6M",
  "KYN-VPSW-VPS2-1Y",
  "KYN-VPSW-VPS3-1M",
  "KYN-VPSW-VPS3-6M",
  "KYN-VPSW-VPS3-1Y",
  "KYN-VPSW-VPS4-1M",
  "KYN-VPSW-VPS4-6M",
  "KYN-VPSW-VPS4-1Y",
] as const;

export const CLOUDOPS_DEDICATED_SKUS = [
  "KYN-DS-ADV1-1M",
  "KYN-DS-ADV1-1Y",
  "KYN-DS-ADV2-1M",
  "KYN-DS-ADV2-1Y",
  "KYN-DS-ADV3-1M",
  "KYN-DS-ADV3-1Y",
  "KYN-DS-ADV4-1M",
  "KYN-DS-ADV4-1Y",
] as const;

export const CLOUDOPS_HOSTING_SKUS = [
  "KYN-HOST-STARTER-1Y",
  "KYN-HOST-PERSO-1Y",
  "KYN-HOST-STARTUP-1Y",
  "KYN-HOST-PRO-1Y",
  "KYN-HOST-PERF1-1Y",
] as const;

export const CLOUDOPS_ORDER_SKUS = [
  ...CLOUDOPS_PILOT_SKUS,
  ...CLOUDOPS_WINDOWS_SKUS,
  ...CLOUDOPS_DEDICATED_SKUS,
  ...CLOUDOPS_HOSTING_SKUS,
] as const;

export type CloudOpsOrderFamily = "linux" | "windows" | "dedicated" | "hosting";
export type CloudOpsWindowsOs = (typeof CLOUDOPS_WINDOWS_OS)[number];

const WINDOWS_PLAN: Record<string, string> = {
  "KYN-VPSW-VPS2-": "vps-2027-model2",
  "KYN-VPSW-VPS3-": "vps-2027-model3",
  "KYN-VPSW-VPS4-": "vps-2027-model4",
};

const DEDICATED_PLAN: Record<string, string> = {
  "KYN-DS-ADV1-": "24adv01-v3",
  "KYN-DS-ADV2-": "24adv02-v3",
  "KYN-DS-ADV3-": "24adv03-v3",
  "KYN-DS-ADV4-": "24adv04-v3",
};

const HOSTING_PLAN: Record<string, string> = {
  "KYN-HOST-STARTER-1Y": "hosting-starter",
  "KYN-HOST-PERSO-1Y": "hosting-perso",
  "KYN-HOST-STARTUP-1Y": "hosting-startup",
  "KYN-HOST-PRO-1Y": "hosting-pro",
  "KYN-HOST-PERF1-1Y": "hosting-performance-1",
};

const DEDICATED_PLAN_SUFFIX: Record<string, string> = {
  ynm: "mum",
  sgp: "sgp",
  syd: "syd",
};

export function isCloudOpsWindowsSku(sku: string | null | undefined): boolean {
  return Boolean(sku && (CLOUDOPS_WINDOWS_SKUS as readonly string[]).includes(sku));
}

export function isCloudOpsDedicatedSku(sku: string | null | undefined): boolean {
  return Boolean(sku && (CLOUDOPS_DEDICATED_SKUS as readonly string[]).includes(sku));
}

export function isCloudOpsHostingSku(sku: string | null | undefined): boolean {
  return Boolean(sku && (CLOUDOPS_HOSTING_SKUS as readonly string[]).includes(sku));
}

export function isCloudOpsOrderSku(sku: string | null | undefined): boolean {
  return Boolean(sku && (CLOUDOPS_ORDER_SKUS as readonly string[]).includes(sku));
}

/** Cloud SKUs fulfilled through CloudOps on any provider. */
export function isCloudOpsLiveSku(sku: string | null | undefined): boolean {
  return isCloudOpsOrderSku(sku) || isCloudOpsVnSku(sku);
}

export function cloudOpsLiveSkuIn() {
  return { in: [...CLOUDOPS_ORDER_SKUS, ...CLOUDOPS_VN_SKUS] };
}

/** Sold cloud SKUs, including earlier VPS, Dedicated, and Hosting plans already delivered to customers. */
export function isCloudOpsCustomerSku(sku: string | null | undefined): boolean {
  if (!sku) return false;
  if (isCloudOpsOrderSku(sku)) return true;
  return /^(KYN-CS-|KYN-VPSW-|KYN-DS-|KYN-HOST-)/.test(sku);
}

export function cloudOpsCustomerSkuPrefixes() {
  return ["KYN-CS-", "KYN-VPSW-", "KYN-DS-", "KYN-HOST-"] as const;
}

export function cloudOpsSkuTermMonths(sku: string | null | undefined): number | null {
  if (!sku) return null;
  if (sku.endsWith("-1Y") || sku.endsWith("-12M")) return 12;
  if (sku.endsWith("-6M")) return 6;
  if (sku.endsWith("-3M")) return 3;
  if (sku.endsWith("-1M")) return 1;
  return null;
}

export function cloudOpsSkuExpiryDate(sku: string | null | undefined, from: Date): Date | null {
  const months = cloudOpsSkuTermMonths(sku);
  if (!months) return null;
  return new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + months, from.getUTCDate(), 23, 59, 59));
}

export function cloudOpsOrderSkuIn() {
  return { in: [...CLOUDOPS_ORDER_SKUS] };
}

export function cloudOpsOrderFamily(sku: string | null | undefined): CloudOpsOrderFamily | null {
  if (isCloudOpsPilotSku(sku)) return "linux";
  if (isCloudOpsWindowsSku(sku)) return "windows";
  if (isCloudOpsDedicatedSku(sku)) return "dedicated";
  if (isCloudOpsHostingSku(sku)) return "hosting";
  return null;
}

export function cloudOpsOrderPlanCode(sku: string | null | undefined): string | null {
  if (!sku) return null;
  const linux = cloudOpsPlanCodeForSku(sku);
  if (linux) return linux;
  for (const [prefix, plan] of Object.entries(WINDOWS_PLAN)) {
    if (sku.startsWith(prefix)) return plan;
  }
  for (const [prefix, plan] of Object.entries(DEDICATED_PLAN)) {
    if (sku.startsWith(prefix)) return plan;
  }
  return HOSTING_PLAN[sku] ?? null;
}

export function cloudOpsDedicatedPlanCode(sku: string | null | undefined, datacenter: string): string | null {
  const base = cloudOpsOrderPlanCode(sku);
  const suffix = DEDICATED_PLAN_SUFFIX[datacenter.trim().toLowerCase()];
  if (!base || !suffix || cloudOpsOrderFamily(sku) !== "dedicated") return null;
  return `${base}-${suffix}`;
}

export function isCloudOpsWindowsOs(value: string | null | undefined): value is CloudOpsWindowsOs {
  return Boolean(value && (CLOUDOPS_WINDOWS_OS as readonly string[]).includes(value));
}

export function cloudOpsOrderOsAllowed(sku: string | null | undefined, osImage: string): boolean {
  const family = cloudOpsOrderFamily(sku);
  if (family === "linux") return isCloudOpsPilotOs(osImage);
  if (family === "windows") return isCloudOpsWindowsOs(osImage);
  if (family === "dedicated") return osImage === CLOUDOPS_DEDICATED_OS;
  return false;
}

export function cloudOpsOrderOsChoices(sku: string | null | undefined): string[] {
  const family = cloudOpsOrderFamily(sku);
  if (family === "linux") return [...CLOUDOPS_PILOT_OS];
  if (family === "windows") return [...CLOUDOPS_WINDOWS_OS];
  if (family === "dedicated") return [CLOUDOPS_DEDICATED_OS];
  return [];
}

export function cloudOpsProviderDuration(family: CloudOpsOrderFamily, months: number): string {
  if (family === "dedicated" || family === "hosting") {
    if (months === 1) return "P1M";
    if (months === 12) return "P1Y";
    return "";
  }
  if (months === 1) return "P1M";
  if (months === 6) return "P6M";
  if (months === 12) return "P12M";
  return "";
}

export function cloudOpsOrderTitle(
  productName: string,
  variantName: string,
  detail: string,
  extra?: string,
): string {
  return extra ? `${productName} — ${variantName} — ${detail} — ${extra}` : `${productName} — ${variantName} — ${detail}`;
}

export function cloudOpsTitleParts(title: string): string[] {
  return title.split(" — ").map((part) => part.trim()).filter(Boolean);
}

const HOSTING_DOMAIN = /^(?=.{1,253}$)(?!-)[a-z0-9-]+(\.[a-z0-9-]+)+$/i;

export function normalizeCloudOpsHostingDomain(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase().replace(/\.$/, "");
}

export function isCloudOpsHostingDomain(value: string | null | undefined): boolean {
  const domain = normalizeCloudOpsHostingDomain(value);
  return HOSTING_DOMAIN.test(domain) && !domain.includes("..");
}

export function cloudOpsHostingDomainFromTitle(title: string): string | null {
  const parts = cloudOpsTitleParts(title);
  const domain = parts[parts.length - 1] ?? "";
  return isCloudOpsHostingDomain(domain) ? normalizeCloudOpsHostingDomain(domain) : null;
}

import { prisma } from "@/lib/db";
import { CLOUDOPS_CLOUDNEST_ACCOUNT_ID } from "@/lib/cloudops-providers";
import {
  cloudOpsVnCostWithVatVnd,
  cloudOpsVnOsTemplate,
  cloudOpsVnProviderChargeVnd,
  parseCloudOpsVnSku,
} from "@/lib/cloudops-vn";
import { openCloudOpsAlert, resolveCloudOpsAlerts } from "@/server/cloudops/alerts";
import { cloudProviderGateEnabled, type CloudProviderGate } from "@/server/cloudops/gates";
import { resolveCloudProvider, type MappedCloudPlan } from "@/server/cloudops/providers";
import { CloudNestHttpError } from "@/server/cloudops/providers/cloudnest-client";
import type { CloudProviderAdapter, ProviderMachine, ProviderOrderInput, ProviderPlan } from "@/server/cloudops/providers/types";

export const CLOUDNEST_ID = CLOUDOPS_CLOUDNEST_ACCOUNT_ID;
export const DAY_MS = 24 * 60 * 60 * 1000;

export function clipNote(text: string) {
  return text.replace(/\s+/g, " ").trim().slice(0, 180);
}

export function cloudNestProvider() {
  return resolveCloudProvider(CLOUDNEST_ID);
}

/** Live calls need the per-provider gate. Sandbox calls are allowed wherever sandbox is allowed. */
export function cloudNestGateOpen(provider: CloudProviderAdapter, gate: CloudProviderGate) {
  return provider.mode === "SANDBOX" || cloudProviderGateEnabled(CLOUDNEST_ID, gate);
}

export function cloudNestResourceState(machine: ProviderMachine) {
  if (machine.resetting) return "resetting";
  switch (machine.state) {
    case "pending":
    case "provisioning":
      return "installing";
    default:
      return machine.state;
  }
}

export function cloudNestErrorCode(error: unknown) {
  return error instanceof CloudNestHttpError ? error.code : "internal";
}

export function cloudNestOutcomeUnknown(error: unknown) {
  if (!(error instanceof CloudNestHttpError)) return true;
  return error.outcomeUnknown || error.code === "idempotency_key_reused" || error.status === 408;
}

export function cloudNestFailureNote(error: unknown) {
  switch (cloudNestErrorCode(error)) {
    case "insufficient_balance":
      return "Số dư ví CloudNest không đủ";
    case "no_capacity":
    case "no_ips_available":
    case "sold_out":
      return "CloudNest tạm hết chỗ cho gói này";
    case "os_minimum_required":
    case "upgrade_required":
      return "Cấu hình máy chưa đủ cho hệ điều hành đã chọn";
    case "invalid_plan":
      return "CloudNest không còn bán gói này";
    case "invalid_os":
      return "CloudNest không nhận hệ điều hành này";
    case "invalid_term":
      return "CloudNest không nhận chu kỳ này";
    case "rate_limited":
      return "CloudNest giới hạn tần suất, thử lại sau";
    case "invalid_api_key":
    case "ip_not_allowed":
    case "read_only_key":
    case "account_locked":
    case "kyc_required":
      return "Khóa CloudNest chưa có quyền thực hiện";
    default:
      return `CloudNest từ chối yêu cầu (${cloudNestErrorCode(error)})`;
  }
}

/** Highest provider charge KEYON accepts for this SKU. */
export function cloudNestCostCeiling(sku: string, salePriceVnd: number, expectedChargeVnd?: number) {
  const parsed = parseCloudOpsVnSku(sku);
  if (!parsed) return 0;
  const expected = expectedChargeVnd ?? cloudOpsVnProviderChargeVnd(parsed.plan, parsed.term);
  const tolerance = Number(process.env.CLOUDOPS_CLOUDNEST_COST_TOLERANCE_PERCENT ?? "5");
  const pct = Number.isFinite(tolerance) && tolerance >= 0 && tolerance <= 30 ? tolerance : 5;
  const ceiling = Math.floor((expected * (100 + pct)) / 100);
  const breakEven = Math.floor((salePriceVnd * 100) / 110);
  return Math.min(ceiling, breakEven);
}

export function cloudNestCostAcceptable(sku: string, salePriceVnd: number, chargeVnd: number, expectedChargeVnd?: number) {
  return chargeVnd > 0 && chargeVnd <= cloudNestCostCeiling(sku, salePriceVnd, expectedChargeVnd);
}

export function cloudNestOrderInput(
  mapping: MappedCloudPlan,
  osLabel: string,
  hostname?: string,
  addons?: { addCpu: number; addRamGb: number; addDiskGb: number; addIp: number; backup: "" | "7d" | "30d"; region: string },
  allowedOs?: string[],
): ProviderOrderInput | null {
  const osTemplate = cloudOpsVnOsTemplate(osLabel);
  const allowed = allowedOs ?? mapping.osImages;
  if (!osTemplate || !allowed.includes(osLabel)) return null;
  return {
    planCode: mapping.planCode,
    osTemplate,
    termMonths: mapping.termMonths,
    region: addons?.region || mapping.region,
    hostname,
    addCpu: addons?.addCpu ?? 0,
    addRamGb: addons?.addRamGb ?? 0,
    addDiskGb: addons?.addDiskGb ?? 0,
    addIp: addons?.addIp ?? 0,
    backup: addons?.backup ?? "",
  };
}

export async function readCloudNestPlan(provider: CloudProviderAdapter, planCode: string): Promise<ProviderPlan | null | undefined> {
  if (!provider.plans) return undefined;
  const plans = await provider.plans();
  return plans.find((plan) => plan.code === planCode) ?? null;
}

export function cloudNestHostname(orderItemId: string) {
  return `keyon-${orderItemId.slice(-10).toLowerCase().replace(/[^a-z0-9]/g, "")}`;
}

export function cloudNestLowBalanceThreshold() {
  const value = Number(process.env.CLOUDOPS_CLOUDNEST_LOW_BALANCE_VND ?? "1000000");
  return Number.isFinite(value) && value >= 0 ? value : 1_000_000;
}

export async function checkCloudNestBalance(provider: CloudProviderAdapter) {
  const balance = await provider.balance();
  if (!balance) return null;
  const correlationId = "cloudnest-balance";
  const threshold = cloudNestLowBalanceThreshold();
  if (balance.amount < threshold) {
    await openCloudOpsAlert({
      level: "warn",
      code: "CLOUDNEST_LOW_BALANCE",
      message: `Số dư ví CloudNest còn ${balance.amount.toLocaleString("vi-VN")}đ, dưới ngưỡng ${threshold.toLocaleString("vi-VN")}đ.`,
      correlationId,
    });
  } else {
    await resolveCloudOpsAlerts(correlationId);
  }
  return balance.amount;
}

export function vndCost(amount: number) {
  return { currency: "VND", amountCents: amount * 100, priceText: `${amount.toLocaleString("vi-VN")} VND`, costVnd: cloudOpsVnCostWithVatVnd(amount) };
}

export async function syncCloudNestResource(resourceId: string, machine: ProviderMachine) {
  return prisma.cloudResource.update({
    where: { id: resourceId },
    data: {
      ...(machine.ipv4 ? { ipv4: machine.ipv4 } : {}),
      status: machine.state === "terminated" ? "MISSING" : "SYNCED",
      providerState: cloudNestResourceState(machine),
      providerExpiresAt: machine.expiresAt,
      lastSyncedAt: new Date(),
    },
  });
}

export function vnDate(date: Date) {
  return new Date(date.getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function vnDateLabel(date: Date) {
  const [y, m, d] = vnDate(date).split("-");
  return `${d}/${m}/${y}`;
}

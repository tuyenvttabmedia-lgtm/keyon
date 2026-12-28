import { isCloudOpsOrderSku } from "@/lib/cloudops-order";
import { cloudProviderKindForAccount } from "@/lib/cloudops-providers";

function envFlagOn(name: string) {
  return (process.env[name] ?? "0").trim() === "1";
}

/** Auto-provision stays off unless Owner sets CLOUDOPS_AUTO_PROVISION=1. */
export function cloudOpsAutoProvisionEnabled() {
  return envFlagOn("CLOUDOPS_AUTO_PROVISION");
}

/** Live provider checkout stays off unless Owner sets CLOUDOPS_LIVE_PROVISION=1. */
export function cloudOpsLiveProvisionEnabled() {
  return envFlagOn("CLOUDOPS_LIVE_PROVISION");
}

/** Live renewal stays off unless Owner sets CLOUDOPS_LIVE_RENEWAL=1. Independent of provision. */
export function cloudOpsLiveRenewalEnabled() {
  return envFlagOn("CLOUDOPS_LIVE_RENEWAL");
}

/** Live lifecycle actions stay off unless Owner sets CLOUDOPS_LIVE_LIFECYCLE=1. Independent of provision and renewal. */
export function cloudOpsLiveLifecycleEnabled() {
  return envFlagOn("CLOUDOPS_LIVE_LIFECYCLE");
}

/** Reinstall stays off unless Owner sets CLOUDOPS_REINSTALL=1. */
export function cloudOpsReinstallEnabled() {
  return envFlagOn("CLOUDOPS_REINSTALL");
}

export function cloudOpsLiveSkuAllowed(sku: string) {
  return isCloudOpsOrderSku(sku);
}

export function cloudOpsGraceHours() {
  const hours = Number(process.env.CLOUDOPS_GRACE_HOURS ?? "0");
  if (!Number.isFinite(hours) || hours <= 0) return 0;
  return Math.floor(hours);
}

export function cloudOpsGraceMs() {
  return cloudOpsGraceHours() * 60 * 60 * 1000;
}

export function cloudOpsProvisionBlockReason(sku: string) {
  if (!cloudOpsLiveProvisionEnabled()) {
    return "Cấp phát live đang tắt";
  }
  if (!cloudOpsLiveSkuAllowed(sku)) {
    return "SKU này chưa nằm trong danh sách cấp phát live";
  }
  return null;
}

export function cloudOpsRenewalBlockReason() {
  if (!cloudOpsLiveRenewalEnabled()) {
    return "Gia hạn live đang tắt";
  }
  return null;
}

export type CloudProviderGate = "auto_provision" | "provision" | "renewal" | "lifecycle" | "reinstall";

const PROVIDER_GATE_ENV = {
  ovhcloud: {
    auto_provision: "CLOUDOPS_AUTO_PROVISION",
    provision: "CLOUDOPS_LIVE_PROVISION",
    renewal: "CLOUDOPS_LIVE_RENEWAL",
    lifecycle: "CLOUDOPS_LIVE_LIFECYCLE",
    reinstall: "CLOUDOPS_REINSTALL",
  },
  cloudnest: {
    auto_provision: "CLOUDOPS_CLOUDNEST_AUTO_PROVISION",
    provision: "CLOUDOPS_CLOUDNEST_LIVE_PROVISION",
    renewal: "CLOUDOPS_CLOUDNEST_LIVE_RENEWAL",
    lifecycle: "CLOUDOPS_CLOUDNEST_LIVE_LIFECYCLE",
    reinstall: "CLOUDOPS_CLOUDNEST_REINSTALL",
  },
} as const;

/** Per-provider gate. Unknown providers and unset flags stay off. */
export function cloudProviderGateEnabled(accountId: string | null | undefined, gate: CloudProviderGate) {
  const kind = cloudProviderKindForAccount(accountId);
  if (!kind) return false;
  return envFlagOn(PROVIDER_GATE_ENV[kind][gate]);
}

export function cloudOpsLifecycleBlockReason() {
  if (!cloudOpsLiveLifecycleEnabled()) {
    return "Thao tác vòng đời máy đang tắt";
  }
  return null;
}

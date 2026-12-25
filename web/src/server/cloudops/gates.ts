import { isCloudOpsPilotSku } from "@/lib/cloudops-pilot";

/** Auto-provision stays off unless Owner sets CLOUDOPS_AUTO_PROVISION=1. */
export function cloudOpsAutoProvisionEnabled() {
  return (process.env.CLOUDOPS_AUTO_PROVISION ?? "0").trim() === "1";
}

/** Live provider checkout stays off unless Owner sets CLOUDOPS_LIVE_PROVISION=1. */
export function cloudOpsLiveProvisionEnabled() {
  return (process.env.CLOUDOPS_LIVE_PROVISION ?? "0").trim() === "1";
}

/** Reinstall stays off unless Owner sets CLOUDOPS_REINSTALL=1. */
export function cloudOpsReinstallEnabled() {
  return (process.env.CLOUDOPS_REINSTALL ?? "0").trim() === "1";
}

export function cloudOpsLiveSkuAllowed(sku: string) {
  return isCloudOpsPilotSku(sku);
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

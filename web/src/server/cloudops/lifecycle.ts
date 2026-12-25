import { cloudOpsGraceMs } from "@/server/cloudops/gates";

const DAY_MS = 24 * 60 * 60 * 1000;

export function cloudServiceInGrace(input: { status: string; expiresAt: Date; now?: number }) {
  if (input.status !== "ACTIVE") return false;
  const now = input.now ?? Date.now();
  const graceMs = cloudOpsGraceMs();
  if (graceMs <= 0) return false;
  return input.expiresAt.getTime() < now && input.expiresAt.getTime() + graceMs >= now;
}

export function cloudServiceLifecycleLabel(input: {
  status: string;
  expiresAt: Date;
  renewalStatus?: string | null;
  resourceState?: string | null;
}) {
  if (input.status === "CANCELLED") return "Đã hủy";
  if (input.renewalStatus === "PENDING_PAYMENT") return "Chờ thanh toán gia hạn";
  if (input.renewalStatus === "PAID" || input.renewalStatus === "RENEWING") return "Đang gia hạn";
  if (input.renewalStatus === "UNKNOWN") return "Gia hạn chưa xác định";
  if (input.renewalStatus === "FAILED") return "Gia hạn lỗi";
  if (input.status === "EXPIRED") {
    return input.resourceState === "stopped" ? "Đã hết hạn · máy đã dừng" : "Đã hết hạn";
  }
  if (cloudServiceInGrace(input)) return "Đang trong thời hạn gia hạn thêm";
  if (input.expiresAt.getTime() < Date.now()) return "Đã tới hạn";
  const soon = input.expiresAt.getTime() - Date.now() <= 7 * DAY_MS;
  if (soon) return "Sắp hết hạn";
  return "Đang dùng";
}

export function cloudRenewalEligible(input: {
  status: string;
  renewalStatus?: string | null;
}) {
  if (input.status === "CANCELLED") return false;
  if (!input.renewalStatus) return true;
  return input.renewalStatus === "SUCCEEDED" || input.renewalStatus === "FAILED";
}

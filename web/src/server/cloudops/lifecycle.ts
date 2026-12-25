export function cloudServiceLifecycleLabel(input: {
  status: string;
  expiresAt: Date;
  renewalStatus?: string | null;
}) {
  if (input.status === "CANCELLED") return "Đã hủy";
  if (input.renewalStatus === "PENDING_PAYMENT") return "Chờ thanh toán gia hạn";
  if (input.renewalStatus === "PAID" || input.renewalStatus === "RENEWING") return "Đang gia hạn trên OVHcloud";
  if (input.renewalStatus === "UNKNOWN") return "Gia hạn chưa xác định";
  if (input.renewalStatus === "FAILED") return "Gia hạn lỗi";
  if (input.status === "EXPIRED" || input.expiresAt.getTime() < Date.now()) return "Hết hạn";
  const soon = input.expiresAt.getTime() - Date.now() <= 7 * 24 * 60 * 60 * 1000;
  if (soon) return "Sắp hết hạn";
  return "Đang dùng";
}

export function cloudRenewalStatusLabel(status: string | null | undefined) {
  switch (status) {
    case "PENDING_PAYMENT":
      return "Chờ thanh toán gia hạn";
    case "PAID":
      return "Đã thanh toán, chờ gia hạn";
    case "RENEWING":
      return "Đang gia hạn";
    case "SUCCEEDED":
      return "Đã gia hạn";
    case "FAILED":
      return "Gia hạn chưa thành công";
    case "UNKNOWN":
      return "Gia hạn cần đối soát";
    case "CANCELLED":
      return "Đã hủy gia hạn";
    default:
      return status ? "Đang theo dõi gia hạn" : "Chưa có lần gia hạn";
  }
}

export function cloudResourceStatusLabel(status: string | null | undefined) {
  switch (status) {
    case "RECORDED":
      return "Đã ghi nhận";
    case "SYNCED":
      return "Đã đồng bộ";
    case "MISSING":
      return "Không thấy trên nhà cung cấp";
    case "UNKNOWN":
      return "Chưa xác định";
    default:
      return status ? "Đã ghi nhận" : "Chưa gắn máy";
  }
}

export function cloudOrderPaymentLabel(status: string | null | undefined, paidAt?: Date | string | null) {
  if (paidAt || status === "PAID" || status === "FULFILLING" || status === "COMPLETED") {
    return "Đã thanh toán";
  }
  if (status === "PENDING_PAYMENT") return "Chờ thanh toán";
  if (status === "CANCELLED") return "Đã hủy";
  if (status === "EXPIRED") return "Hết hạn thanh toán";
  return "Đang theo dõi thanh toán";
}

export function cloudUsageReconcileLabel(status: string | null | undefined) {
  switch (status) {
    case "MATCHED":
      return "Đã khớp";
    case "PENDING":
      return "Chờ đối soát";
    case "MISMATCH":
      return "Cần đối soát";
    default:
      return "Đã ghi nhận";
  }
}

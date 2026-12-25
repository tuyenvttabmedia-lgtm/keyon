const PAID_ORDER = new Set(["PAID", "FULFILLING", "COMPLETED"]);

export function cloudOpsPaymentVerified(order: {
  status: string;
  paidAt: Date | null;
  payments?: { status: string }[];
}) {
  if (!PAID_ORDER.has(order.status)) return false;
  if (!order.paidAt) return false;
  return Boolean(order.payments?.some((row) => row.status === "SUCCEEDED"));
}

export function cloudOpsPaymentBlockReason(order: {
  status: string;
  paidAt: Date | null;
  payments?: { status: string }[];
}) {
  if (!PAID_ORDER.has(order.status)) return "Đơn chưa thanh toán";
  if (!order.paidAt) return "Đơn chưa có thời điểm thanh toán";
  if (!order.payments?.some((row) => row.status === "SUCCEEDED")) {
    return "Thanh toán chưa thành công";
  }
  return null;
}

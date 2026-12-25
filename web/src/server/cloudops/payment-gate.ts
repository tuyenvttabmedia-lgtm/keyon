const PAID_ORDER = new Set(["PAID", "FULFILLING", "COMPLETED"]);

export function cloudOpsPaymentVerified(order: {
  status: string;
  paidAt: Date | null;
  payments?: { status: string }[];
}) {
  if (!PAID_ORDER.has(order.status)) return false;
  if (!order.paidAt) return false;
  if (order.payments && order.payments.length > 0) {
    return order.payments.some((row) => row.status === "SUCCEEDED");
  }
  return true;
}

export function cloudOpsPaymentBlockReason(order: {
  status: string;
  paidAt: Date | null;
  payments?: { status: string }[];
}) {
  if (!PAID_ORDER.has(order.status)) return "Đơn chưa thanh toán";
  if (!order.paidAt) return "Đơn chưa có thời điểm thanh toán";
  if (order.payments && order.payments.length > 0 && !order.payments.some((row) => row.status === "SUCCEEDED")) {
    return "Thanh toán chưa thành công";
  }
  return null;
}

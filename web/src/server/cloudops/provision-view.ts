export function cloudCustomerProvisionLabel(input: {
  orderStatus: string;
  paid: boolean;
  renewal?: boolean;
  jobStatus?: string | null;
  attemptStatus?: string | null;
  hasService?: boolean;
  hasDelivery?: boolean;
}) {
  if (input.renewal) {
    if (input.hasDelivery) return "Máy đã được gia hạn";
    if (!input.paid) return "Đơn gia hạn đang chờ thanh toán";
    return "Đơn gia hạn đang được xử lý";
  }
  if (!input.paid) return "Đơn đang chờ thanh toán";
  if (input.hasDelivery && input.hasService) return "VPS đã sẵn sàng";
  if (input.attemptStatus === "FAILED") {
    return "Cấp phát chưa thành công. KEYON đang xử lý tiếp, thông tin truy cập chưa được giao.";
  }
  if (input.attemptStatus === "UNKNOWN") {
    return "KEYON đang đối soát kết quả cấp phát. Thông tin truy cập chưa được giao.";
  }
  if (input.attemptStatus === "WAITING_MACHINE") return "Đang xác minh tài nguyên";
  if (input.attemptStatus === "RUNNING" || input.attemptStatus === "QUEUED" || input.jobStatus === "WAITING_HUMAN") {
    return input.attemptStatus === "RUNNING" ? "Đang xử lý" : "Đơn đang chờ cấp phát";
  }
  if (input.attemptStatus === "SUCCEEDED" || input.hasService) {
    return "Máy đã sẵn sàng. Thông tin truy cập sẽ hiện sau khi KEYON bàn giao.";
  }
  return "Đơn đang chờ cấp phát";
}

export function cloudCustomerMayRevealAccess(input: {
  pilot: boolean;
  hasDelivery: boolean;
  resourceReady: boolean;
}) {
  if (!input.hasDelivery) return false;
  if (!input.pilot) return true;
  return input.resourceReady;
}

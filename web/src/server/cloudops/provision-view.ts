export function cloudCustomerResourceVerified(resource?: {
  status?: string | null;
  providerState?: string | null;
  ipv4?: string | null;
  providerAccountId?: string | null;
} | null) {
  if (!resource) return false;
  const ipv4 = resource.ipv4?.trim() ?? "";
  const state = resource.providerState ?? "";
  // A machine the customer stopped or is rebooting keeps its delivered access.
  const states = resource.providerAccountId === "cloudops-cloudnest" ? CLOUDNEST_VISIBLE : OVH_VISIBLE;
  const statusOk = resource.status === "SYNCED" || resource.status === "UNKNOWN";
  return statusOk && states.has(state) && /^(?:\d{1,3}\.){3}\d{1,3}$/.test(ipv4);
}

const CLOUDNEST_VISIBLE = new Set(["running", "stopped", "installing", "resetting"]);
const OVH_VISIBLE = new Set(["running", "stopped", "stopping", "rebooting", "installing", "rescued", "maintenance", "upgrading", "backuping"]);

export function cloudCustomerProvisionLabel(input: {
  orderStatus: string;
  paid: boolean;
  renewal?: boolean;
  jobStatus?: string | null;
  attemptStatus?: string | null;
  hasService?: boolean;
  hasDelivery?: boolean;
  resourceReady?: boolean;
}) {
  if (input.renewal) {
    if (input.hasDelivery) return "Máy đã được gia hạn";
    if (!input.paid) return "Đơn gia hạn đang chờ thanh toán";
    return "Đơn gia hạn đang được xử lý";
  }
  if (!input.paid) return "Chờ thanh toán";
  if (input.resourceReady && input.hasDelivery) return "Đã sẵn sàng";
  if (input.attemptStatus === "FAILED") {
    return "Cần xử lý. Cấp phát chưa thành công, thông tin truy cập chưa được giao.";
  }
  if (input.attemptStatus === "UNKNOWN") {
    return "Cần xử lý. KEYON đang đối soát kết quả cấp phát, thông tin truy cập chưa được giao.";
  }
  if (input.attemptStatus === "WAITING_MACHINE") return "Đang xác minh";
  if (input.attemptStatus === "RUNNING") return "Đang cấp phát";
  if (input.attemptStatus === "QUEUED" || input.jobStatus === "WAITING_HUMAN") {
    return "Thanh toán thành công. Đơn đang chờ cấp phát";
  }
  if (input.hasService && !input.resourceReady) {
    return "Dịch vụ đã được ghi nhận. KEYON đang xác minh trước khi giao thông tin truy cập.";
  }
  if (input.attemptStatus === "SUCCEEDED" || input.resourceReady) {
    return "Dịch vụ đã sẵn sàng để bàn giao. Thông tin truy cập sẽ hiện sau khi KEYON giao.";
  }
  return "Thanh toán thành công. Đơn đang chờ cấp phát";
}

export function cloudCustomerMayRevealAccess(input: {
  pilot: boolean;
  hasDelivery: boolean;
  resourceReady: boolean;
  renewal?: boolean;
}) {
  if (!input.hasDelivery) return false;
  if (!input.pilot || input.renewal) return true;
  return input.resourceReady;
}

import type { CloudProductFamily } from "@prisma/client";

export type CloudCapabilityStatus = "IMPLEMENTED" | "MOCK_ONLY" | "BLOCKED_EXTERNAL" | "NOT_SUPPORTED";

export type CloudCapability = {
  family: CloudProductFamily;
  id: string;
  label: string;
  status: CloudCapabilityStatus;
  note: string;
};

export const CLOUDOPS_CAPABILITIES: CloudCapability[] = [
  { family: "VPS", id: "provision", label: "Cấp phát VPS", status: "IMPLEMENTED", note: "VPS Linux và VPS Windows. Live chạy khi cờ cấp phát được bật." },
  { family: "VPS", id: "renew", label: "Gia hạn VPS", status: "IMPLEMENTED", note: "Gia hạn sau thanh toán hợp lệ." },
  { family: "VPS", id: "power", label: "Bật, tắt, khởi động lại", status: "IMPLEMENTED", note: "Chỉ áp dụng cho VPS." },
  { family: "VPS", id: "snapshot", label: "Snapshot VPS", status: "IMPLEMENTED", note: "Một ảnh chụp mỗi máy theo adapter hiện tại." },
  { family: "VPS", id: "backup", label: "Sao lưu VPS", status: "IMPLEMENTED", note: "Đọc và khôi phục khi máy có backup." },
  { family: "VPS", id: "console", label: "Console VPS", status: "IMPLEMENTED", note: "URL không được lưu." },
  { family: "DEDICATED", id: "availability", label: "Kiểm tra tồn kho", status: "IMPLEMENTED", note: "Đọc tồn kho ADVANCE theo datacenter Mumbai, Singapore và Sydney." },
  { family: "DEDICATED", id: "order", label: "Đặt Dedicated Server", status: "IMPLEMENTED", note: "Đặt qua giỏ eco. Không dùng provisioner VPS." },
  { family: "HOSTING", id: "order", label: "Đặt Web Hosting", status: "IMPLEMENTED", note: "Đặt qua giỏ webHosting sau khi khách nhập tên miền." },
  { family: "DEDICATED", id: "install", label: "Cài đặt và mạng", status: "NOT_SUPPORTED", note: "Chưa có implementation." },
  { family: "DEDICATED", id: "renew", label: "Gia hạn Dedicated", status: "NOT_SUPPORTED", note: "Chưa có implementation riêng." },
  { family: "PUBLIC_CLOUD", id: "project", label: "Tạo Public Cloud project", status: "BLOCKED_EXTERNAL", note: "Tạo project có thể phát sinh phí. Batch này không gọi." },
  { family: "PUBLIC_CLOUD", id: "instance", label: "Instance, volume, network, IP", status: "NOT_SUPPORTED", note: "Domain model đã có. Adapter live chưa mở." },
  { family: "PUBLIC_CLOUD", id: "usage", label: "Import usage live", status: "BLOCKED_EXTERNAL", note: "Chưa có nguồn usage live. Không tính tiền khách từ dữ liệu mock." },
];

export function cloudCapabilitiesFor(family: CloudProductFamily) {
  return CLOUDOPS_CAPABILITIES.filter((row) => row.family === family);
}

export function cloudCapabilityStatusLabel(status: CloudCapabilityStatus) {
  if (status === "IMPLEMENTED") return "Đã triển khai";
  if (status === "MOCK_ONLY") return "Chỉ mock";
  if (status === "BLOCKED_EXTERNAL") return "Chưa xác minh live";
  return "Chưa hỗ trợ";
}

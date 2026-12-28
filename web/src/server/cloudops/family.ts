import type { CloudProductFamily, CloudResourceKind } from "@prisma/client";

export const CLOUDOPS_FAMILIES = ["VPS", "DEDICATED", "PUBLIC_CLOUD", "HOSTING"] as const;

export function isCloudProductFamily(value: string): value is CloudProductFamily {
  return (CLOUDOPS_FAMILIES as readonly string[]).includes(value);
}

export function cloudFamilyLabel(family: CloudProductFamily | string) {
  if (family === "DEDICATED") return "Dedicated Server";
  if (family === "PUBLIC_CLOUD") return "Public Cloud";
  if (family === "HOSTING") return "Hosting";
  return "VPS";
}

export function cloudResourceKindLabel(kind: CloudResourceKind | string) {
  const labels: Record<string, string> = {
    VPS: "VPS",
    DEDICATED_SERVER: "Máy chủ riêng",
    PROJECT: "Dự án Public Cloud",
    INSTANCE: "Máy ảo",
    VOLUME: "Ổ đĩa",
    NETWORK: "Mạng",
    PUBLIC_IP: "IP công cộng",
    SNAPSHOT: "Ảnh chụp",
    BACKUP: "Sao lưu",
    HOSTING: "Hosting",
  };
  return labels[kind] ?? "Tài nguyên";
}

export function cloudFamilyLifecycleLabel(input: {
  family: CloudProductFamily | string;
  status: string;
  lifecyclePhase?: string | null;
  expiresAt: Date;
}) {
  if (input.family === "VPS") return null;
  if (input.status === "CANCELLED") return "Đã hủy";
  if (input.family === "HOSTING") {
    if (input.status === "EXPIRED") return "Đã hết hạn";
    if (input.expiresAt.getTime() < Date.now()) return "Đã tới hạn";
    return "Đang dùng";
  }
  if (input.family === "DEDICATED") {
    switch (input.lifecyclePhase) {
      case "SETUP":
        return "Đang thiết lập";
      case "PROVISIONING":
        return "Đang cấp phát";
      case "INSTALLING":
        return "Đang cài đặt";
      case "ACTIVE":
        return "Đang dùng";
      case "RENEWAL":
        return "Đang gia hạn";
      case "SUSPENDED":
        return "Đã tạm dừng";
      case "EXPIRED":
        return "Đã hết hạn";
      default:
        if (input.status === "EXPIRED") return "Đã hết hạn";
        return input.expiresAt.getTime() < Date.now() ? "Đã tới hạn" : "Đang dùng";
    }
  }
  switch (input.lifecyclePhase) {
    case "PROJECT_PENDING":
      return "Dự án đang tạo";
    case "PROJECT_ACTIVE":
      return "Dự án đang dùng";
    case "PROJECT_SUSPENDED":
      return "Dự án đã tạm dừng";
    default:
      return input.status === "EXPIRED" ? "Hết kỳ sử dụng" : "Đã ghi nhận";
  }
}

export function cloudUsageMeterLabel(meter: string) {
  const labels: Record<string, string> = {
    COMPUTE: "Tính toán",
    STORAGE: "Lưu trữ",
    NETWORK: "Lưu lượng mạng",
    PUBLIC_IP: "IP công cộng",
    SNAPSHOT: "Ảnh chụp",
    BACKUP: "Sao lưu",
  };
  return labels[meter] ?? "Mức sử dụng";
}

export function cloudDedicatedStatusLabel(value: string | null | undefined) {
  const raw = (value ?? "").trim();
  if (!raw) return "Chưa có trên dịch vụ đã ghi nhận";
  const labels: Record<string, string> = {
    AVAILABLE: "Sẵn sàng",
    UNAVAILABLE: "Chưa sẵn sàng",
    PENDING: "Đang chờ",
    INSTALLING: "Đang cài đặt",
    INSTALLED: "Đã cài đặt",
    ACTIVE: "Đang dùng",
    SUSPENDED: "Đã tạm dừng",
    EXPIRED: "Đã hết hạn",
    UNKNOWN: "Chưa xác định",
  };
  if (labels[raw]) return labels[raw];
  return /^[A-Z0-9_]+$/.test(raw) ? "Đã ghi nhận" : raw;
}

export function cloudOpsFamilyAllowsVpsWorkflow(family: CloudProductFamily | string | null | undefined) {
  return family === "VPS";
}

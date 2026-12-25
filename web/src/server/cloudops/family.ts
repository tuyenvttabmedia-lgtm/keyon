import type { CloudProductFamily, CloudResourceKind } from "@prisma/client";

export const CLOUDOPS_FAMILIES = ["VPS", "DEDICATED", "PUBLIC_CLOUD"] as const;

export function isCloudProductFamily(value: string): value is CloudProductFamily {
  return (CLOUDOPS_FAMILIES as readonly string[]).includes(value);
}

export function cloudFamilyLabel(family: CloudProductFamily | string) {
  if (family === "DEDICATED") return "Dedicated Server";
  if (family === "PUBLIC_CLOUD") return "Public Cloud";
  return "VPS";
}

export function cloudResourceKindLabel(kind: CloudResourceKind | string) {
  const labels: Record<string, string> = {
    VPS: "VPS",
    DEDICATED_SERVER: "Máy chủ riêng",
    PROJECT: "Project",
    INSTANCE: "Instance",
    VOLUME: "Volume",
    NETWORK: "Network",
    PUBLIC_IP: "Public IP",
    SNAPSHOT: "Snapshot",
    BACKUP: "Backup",
  };
  return labels[kind] ?? kind;
}

export function cloudFamilyLifecycleLabel(input: {
  family: CloudProductFamily | string;
  status: string;
  lifecyclePhase?: string | null;
  expiresAt: Date;
}) {
  if (input.family === "VPS") return null;
  if (input.status === "CANCELLED") return "Đã hủy";
  if (input.family === "DEDICATED") {
    switch (input.lifecyclePhase) {
      case "SETUP":
        return "Đang setup";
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
        return input.status === "EXPIRED" ? "Đã hết hạn" : "Đã ghi nhận";
    }
  }
  switch (input.lifecyclePhase) {
    case "PROJECT_PENDING":
      return "Project đang tạo";
    case "PROJECT_ACTIVE":
      return "Project đang dùng";
    case "PROJECT_SUSPENDED":
      return "Project đã tạm dừng";
    default:
      return input.status === "EXPIRED" ? "Hết kỳ sử dụng" : "Đã ghi nhận";
  }
}

export function cloudOpsFamilyAllowsVpsWorkflow(family: CloudProductFamily | string | null | undefined) {
  return !family || family === "VPS";
}

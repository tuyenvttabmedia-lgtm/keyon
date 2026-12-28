import { cloudCpu, cloudRam, cloudStorage } from "@/storefront/lib/cloud-pdp";
import { resolveOvhCredentials } from "@/server/cloudops/credentials";
import { ovhGet } from "@/server/cloudops/ovh-client";
import { isOvhCloudAccount } from "@/lib/cloudops-providers";
import type { CloudOperationType } from "@prisma/client";

function asSpecs(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const row = item as { label?: unknown; value?: unknown };
    if (typeof row.label !== "string" || typeof row.value !== "string") return [];
    return [{ label: row.label, value: row.value }];
  });
}

export function cloudServiceSpecs(planSpecs: unknown) {
  const rows = asSpecs(planSpecs);
  return {
    cpu: cloudCpu(rows) || null,
    ram: cloudRam(rows) || null,
    storage: cloudStorage(rows) || null,
  };
}

export function portalPlanLabel(productName?: string | null, variantName?: string | null) {
  const product = productName?.trim() || "";
  const variant = variantName?.trim() || "";
  if (product && variant && variant !== product) return `${product} · ${variant}`;
  return product || variant || "Gói đã mua";
}

export function cloudOperationLabel(type: CloudOperationType | string) {
  const labels: Record<string, string> = {
    PROVISION: "Cấp phát",
    START: "Bật máy",
    STOP: "Tắt máy",
    REBOOT: "Khởi động lại",
    CONSOLE: "Console",
    SNAPSHOT_CREATE: "Tạo ảnh chụp",
    SNAPSHOT_REVERT: "Khôi phục ảnh chụp",
    SNAPSHOT_DELETE: "Xóa ảnh chụp",
    BACKUP_RESTORE: "Khôi phục sao lưu",
    RENEW: "Gia hạn",
    EXPIRE_STOP: "Dừng khi hết hạn",
    REINSTALL: "Cài lại",
    PASSWORD_RESET: "Đặt lại mật khẩu",
    READY_CHECK: "Xác minh máy sẵn sàng",
    SYNC: "Đồng bộ",
  };
  return labels[type] ?? "Thao tác máy";
}

export function cloudOperationStatusLabel(status: string) {
  const labels: Record<string, string> = {
    PENDING: "Đang chờ",
    RUNNING: "Đang chạy",
    SUCCEEDED: "Thành công",
    FAILED: "Thất bại",
    UNKNOWN: "Cần đối soát",
    CANCELLED: "Đã hủy",
  };
  return labels[status] ?? "Đã ghi nhận";
}

export async function readCustomerCloudIpv6(serviceName: string, providerAccountId?: string | null) {
  if (!isOvhCloudAccount(providerAccountId)) return null;
  if (!/^[A-Za-z0-9._-]+$/.test(serviceName)) return null;
  const credentials = await resolveOvhCredentials();
  if (!credentials) return null;
  try {
    const listed = await ovhGet(credentials, `/vps/${serviceName}/ips`);
    if (!Array.isArray(listed)) return null;
    const ipv6 = listed.find((item) => typeof item === "string" && item.includes(":"));
    return typeof ipv6 === "string" ? ipv6 : null;
  } catch {
    return null;
  }
}

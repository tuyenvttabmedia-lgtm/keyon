import { getCustomerCloudService } from "@/server/cloudops/access";
import { resolveOvhCredentials } from "@/server/cloudops/credentials";
import { OvhHttpError, ovhRecoveryCall, type OvhCredentials } from "@/server/cloudops/ovh-client";
import type { CustomerActor } from "@/server/org/customer-order-access";

export type CloudOpsSnapshotView = {
  createdAt: string;
  description: string;
};

export type CloudOpsRecoveryView = {
  readable: boolean;
  snapshot: CloudOpsSnapshotView | null;
  backupState: "enabled" | "disabled" | "unknown";
  restorePoints: string[];
};

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function serviceNameOf(resourceId: string | undefined) {
  const serviceName = resourceId?.trim() ?? "";
  return /^[A-Za-z0-9._-]+$/.test(serviceName) ? serviceName : "";
}

export function safeConsoleUrl(value: unknown) {
  const raw = asString(value);
  if (!raw) return "";
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:") return "";
    const host = url.hostname.toLowerCase();
    const allowed =
      host === "ovh.net" ||
      host.endsWith(".ovh.net") ||
      host === "ovhcloud.com" ||
      host.endsWith(".ovhcloud.com") ||
      host === "ovh.com" ||
      host.endsWith(".ovh.com") ||
      host === "ovh.ca" ||
      host.endsWith(".ovh.ca");
    return allowed ? url.toString() : "";
  } catch {
    return "";
  }
}

async function readOptional(credentials: OvhCredentials, path: string) {
  try {
    return await ovhRecoveryCall(credentials, "GET", path);
  } catch (error) {
    if (error instanceof OvhHttpError && error.status === 404) return null;
    throw error;
  }
}

async function ownedMachine(actor: CustomerActor, serviceId: string) {
  const service = await getCustomerCloudService(actor, serviceId);
  if (!service) return { ok: false as const, status: 404, error: "Không tìm thấy máy" };
  const serviceName = serviceNameOf(service.resources[0]?.providerResourceId);
  if (!serviceName) return { ok: false as const, status: 409, error: "Máy chưa sẵn sàng" };
  return { ok: true as const, service, serviceName };
}

function machineUsable(service: { status: string; expiresAt: Date }) {
  return service.status === "ACTIVE" && service.expiresAt.getTime() >= Date.now();
}

export async function readCustomerCloudRecovery(actor: CustomerActor, serviceId: string): Promise<CloudOpsRecoveryView> {
  const empty: CloudOpsRecoveryView = {
    readable: false,
    snapshot: null,
    backupState: "unknown",
    restorePoints: [],
  };
  const owned = await ownedMachine(actor, serviceId);
  if (!owned.ok) return empty;
  const credentials = await resolveOvhCredentials();
  if (!credentials) return empty;

  try {
    const snapshotRaw = await readOptional(credentials, `/vps/${owned.serviceName}/snapshot`);
    const snapshotRecord = asRecord(snapshotRaw);
    const createdAt = asString(snapshotRecord?.creationDate);
    const snapshot = createdAt
      ? { createdAt, description: asString(snapshotRecord?.description) }
      : null;

    const backupRaw = await readOptional(credentials, `/vps/${owned.serviceName}/automatedBackup`);
    const backupRecord = asRecord(backupRaw);
    const state = asString(backupRecord?.state);
    const backupState = state === "enabled" || state === "disabled" ? state : "unknown";
    let restorePoints: string[] = [];
    if (backupState === "enabled") {
      const points = await readOptional(
        credentials,
        `/vps/${owned.serviceName}/automatedBackup/restorePoints?state=available`,
      );
      restorePoints = Array.isArray(points)
        ? points.map(asString).filter((point) => point && !Number.isNaN(Date.parse(point)))
        : [];
    }
    return { readable: true, snapshot, backupState, restorePoints };
  } catch {
    return empty;
  }
}

export async function openCustomerCloudConsole(actor: CustomerActor, serviceId: string) {
  const owned = await ownedMachine(actor, serviceId);
  if (!owned.ok) return owned;
  if (!machineUsable(owned.service)) {
    return { ok: false as const, status: 409, error: "Máy đã hết hạn. Gia hạn để dùng tiếp." };
  }
  const credentials = await resolveOvhCredentials();
  if (!credentials) return { ok: false as const, status: 503, error: "Chưa kết nối được máy" };
  try {
    const url = safeConsoleUrl(await ovhRecoveryCall(credentials, "POST", `/vps/${owned.serviceName}/getConsoleUrl`));
    if (!url) return { ok: false as const, status: 502, error: "Chưa mở được console" };
    return { ok: true as const, status: 200, url };
  } catch {
    return { ok: false as const, status: 502, error: "Chưa mở được console" };
  }
}

export async function runCustomerCloudSnapshot(input: {
  actor: CustomerActor;
  serviceId: string;
  action: "create" | "revert" | "delete";
  confirm: boolean;
}) {
  const owned = await ownedMachine(input.actor, input.serviceId);
  if (!owned.ok) return owned;
  if (!machineUsable(owned.service)) {
    return { ok: false as const, status: 409, error: "Máy đã hết hạn. Gia hạn để dùng tiếp." };
  }
  if ((input.action === "revert" || input.action === "delete") && !input.confirm) {
    return { ok: false as const, status: 400, error: "Xác nhận thao tác trước khi tiếp tục." };
  }
  const credentials = await resolveOvhCredentials();
  if (!credentials) return { ok: false as const, status: 503, error: "Chưa kết nối được máy" };

  try {
    const current = asRecord(await readOptional(credentials, `/vps/${owned.serviceName}/snapshot`));
    const hasSnapshot = Boolean(asString(current?.creationDate) || asString(current?.id));
    if (input.action === "create") {
      if (hasSnapshot) {
        return { ok: false as const, status: 409, error: "Máy đã có ảnh chụp. Xóa ảnh cũ trước khi tạo ảnh mới." };
      }
      await ovhRecoveryCall(credentials, "POST", `/vps/${owned.serviceName}/createSnapshot`, {
        description: "KEYON",
      });
      return { ok: true as const, status: 200 };
    }
    if (!hasSnapshot) {
      return { ok: false as const, status: 409, error: "Máy chưa có ảnh chụp." };
    }
    if (input.action === "revert") {
      await ovhRecoveryCall(credentials, "POST", `/vps/${owned.serviceName}/snapshot/revert`);
      return { ok: true as const, status: 200 };
    }
    await ovhRecoveryCall(credentials, "DELETE", `/vps/${owned.serviceName}/snapshot`);
    return { ok: true as const, status: 200 };
  } catch {
    return { ok: false as const, status: 502, error: "Chưa thực hiện được thao tác ảnh chụp" };
  }
}

export async function restoreCustomerCloudBackup(input: {
  actor: CustomerActor;
  serviceId: string;
  restorePoint: string;
  confirm: boolean;
}) {
  const owned = await ownedMachine(input.actor, input.serviceId);
  if (!owned.ok) return owned;
  if (!machineUsable(owned.service)) {
    return { ok: false as const, status: 409, error: "Máy đã hết hạn. Gia hạn để dùng tiếp." };
  }
  if (!input.confirm) {
    return { ok: false as const, status: 400, error: "Xác nhận thao tác trước khi tiếp tục." };
  }
  const credentials = await resolveOvhCredentials();
  if (!credentials) return { ok: false as const, status: 503, error: "Chưa kết nối được máy" };

  try {
    const points = await ovhRecoveryCall(
      credentials,
      "GET",
      `/vps/${owned.serviceName}/automatedBackup/restorePoints?state=available`,
    );
    const allowed = Array.isArray(points) && points.map(asString).includes(input.restorePoint);
    if (!allowed) {
      return { ok: false as const, status: 400, error: "Điểm sao lưu không còn dùng được." };
    }
    await ovhRecoveryCall(credentials, "POST", `/vps/${owned.serviceName}/automatedBackup/restore`, {
      restorePoint: input.restorePoint,
      type: "full",
      changePassword: false,
    });
    return { ok: true as const, status: 200 };
  } catch {
    return { ok: false as const, status: 502, error: "Chưa khôi phục được sao lưu" };
  }
}

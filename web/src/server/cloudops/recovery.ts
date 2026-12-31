import { getCustomerCloudService } from "@/server/cloudops/access";
import { CLOUDOPS_CLOUDNEST_ACCOUNT_ID, isOvhCloudAccount } from "@/lib/cloudops-providers";
import { runCloudNestBackupRestore } from "@/server/cloudops/cloudnest/lifecycle";
import { resolveOvhCredentials } from "@/server/cloudops/credentials";
import { OvhHttpError, ovhRecoveryCall, type OvhCredentials } from "@/server/cloudops/ovh-client";
import { finishCloudOperation } from "@/server/cloudops/operations";
import { rememberOvhTask, storedOvhTask } from "@/server/cloudops/ovh-task";
import {
  beginLockedCloudOperation,
  cloudOpsIdempotencyKey,
  findConflictingCloudOperation,
} from "@/server/cloudops/resource-lock";
import type { CustomerActor } from "@/server/org/customer-order-access";
import { prisma } from "@/lib/db";
import { cloudOpsFamilyAllowsVpsWorkflow } from "@/server/cloudops/family";
import { cloudOpsLifecycleBlockReason } from "@/server/cloudops/gates";

async function prismaResourceState(resourceId: string | undefined, state: string) {
  if (!resourceId) return;
  await prisma.cloudResource.update({
    where: { id: resourceId },
    data: { providerState: state, lastSyncedAt: new Date() },
  });
}

export type CloudOpsSnapshotView = {
  createdAt: string;
  description: string;
};

export type CloudOpsRecoveryView = {
  readable: boolean;
  snapshot: CloudOpsSnapshotView | null;
  snapshotAvailable: boolean;
  backupState: "enabled" | "disabled" | "unknown";
  restorePoints: string[];
  backupRetention: string | null;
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
  if (!cloudOpsFamilyAllowsVpsWorkflow(service.family)) {
    return { ok: false as const, status: 409, error: "Thao tác này chỉ áp dụng cho VPS." };
  }
  if (!isOvhCloudAccount(service.providerAccountId)) {
    return { ok: false as const, status: 409, error: "Thao tác này chưa mở cho máy." };
  }
  const serviceName = serviceNameOf(service.resources.find((row) => row.kind === "VPS")?.providerResourceId ?? service.resources[0]?.providerResourceId);
  if (!serviceName) return { ok: false as const, status: 409, error: "Máy chưa sẵn sàng" };
  return { ok: true as const, service, serviceName };
}

function machineUsable(service: { status: string; expiresAt: Date }) {
  return service.status === "ACTIVE" && service.expiresAt.getTime() >= Date.now();
}

/** Snapshots need the snapshot option on the machine. An unreadable option list does not hide the feature. */
async function snapshotOptionPresent(credentials: OvhCredentials, serviceName: string) {
  try {
    const options = await ovhRecoveryCall(credentials, "GET", `/vps/${serviceName}/option`);
    if (!Array.isArray(options)) return true;
    return options.some((item) => asString(item).toLowerCase().includes("snapshot"));
  } catch {
    return true;
  }
}

export async function readCustomerCloudRecovery(actor: CustomerActor, serviceId: string): Promise<CloudOpsRecoveryView> {
  const empty: CloudOpsRecoveryView = {
    readable: false,
    snapshot: null,
    snapshotAvailable: true,
    backupState: "unknown",
    restorePoints: [],
    backupRetention: null,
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
    const rotation = backupRecord?.rotation;
    const backupRetention =
      typeof rotation === "number" && Number.isFinite(rotation) && rotation > 0
        ? `${rotation} ngày`
        : asString(backupRecord?.schedule)
          ? `Lịch ${asString(backupRecord?.schedule)}`
          : null;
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
    const snapshotAvailable = Boolean(snapshot) || (await snapshotOptionPresent(credentials, owned.serviceName));
    return { readable: true, snapshot, snapshotAvailable, backupState, restorePoints, backupRetention };
  } catch {
    return empty;
  }
}

async function blockIfUncertain(serviceId: string) {
  let open = await findConflictingCloudOperation(serviceId);
  if (open && storedOvhTask(open.providerReference) && (open.status === "RUNNING" || open.status === "UNKNOWN")) {
    const { reconcileAdminCloudOperation } = await import("@/server/cloudops/admin-reconcile");
    await reconcileAdminCloudOperation(open.id).catch(() => undefined);
    open = await findConflictingCloudOperation(serviceId);
  }
  if (!open) return null;
  if (open.status === "UNKNOWN") {
    return {
      ok: false as const,
      status: 409,
      error: "Lệnh trước chưa xác định kết quả. Hệ thống đang đối soát, chưa gửi lại.",
    };
  }
  return { ok: false as const, status: 409, error: "Máy đang có thao tác chưa xong." };
}

async function readMachineState(credentials: OvhCredentials, serviceName: string) {
  const { ovhGet } = await import("@/server/cloudops/ovh-client");
  const detail = asRecord(await ovhGet(credentials, `/vps/${serviceName}`));
  return typeof detail?.state === "string" ? detail.state : "";
}

export async function openCustomerCloudConsole(actor: CustomerActor, serviceId: string) {
  const owned = await ownedMachine(actor, serviceId);
  if (!owned.ok) return owned;
  if (!machineUsable(owned.service)) {
    return { ok: false as const, status: 409, error: "Máy đã hết hạn. Gia hạn để dùng tiếp." };
  }
  const credentials = await resolveOvhCredentials();
  if (!credentials) return { ok: false as const, status: 503, error: "Chưa kết nối được máy" };
  const state = await readMachineState(credentials, owned.serviceName).catch(() => "");
  if (state !== "running") {
    return { ok: false as const, status: 409, error: "Chỉ mở console khi máy đang chạy." };
  }
  const lifecycleBlock = cloudOpsLifecycleBlockReason();
  if (lifecycleBlock) {
    return { ok: false as const, status: 409, error: lifecycleBlock };
  }
  const claimed = await beginLockedCloudOperation({
    type: "CONSOLE",
    idempotencyKey: `cloudops-console:${serviceId}:${Date.now()}`,
    actorId: actor.id,
    actorSource: "CUSTOMER",
    cloudServiceId: owned.service.id,
    cloudResourceId: owned.service.resources[0]?.id,
    orderId: owned.service.orderId,
    orderItemId: owned.service.orderItemId,
    providerResourceId: owned.serviceName,
  });
  if (claimed.blocked || !claimed.operation) {
    return { ok: false as const, status: 409, error: "Máy đang có thao tác chưa xong." };
  }
  const operation = claimed.operation;
  if (claimed.replay) {
    return { ok: false as const, status: 409, error: "Máy đang có thao tác chưa xong." };
  }
  try {
    const url = safeConsoleUrl(await ovhRecoveryCall(credentials, "POST", `/vps/${owned.serviceName}/getConsoleUrl`));
    if (!url) {
      await finishCloudOperation(operation.id, {
        status: "FAILED",
        safeErrorCode: "CONSOLE_URL_REJECTED",
        safeErrorMessage: "Chưa mở được console",
      });
      return { ok: false as const, status: 502, error: "Chưa mở được console" };
    }
    await finishCloudOperation(operation.id, { status: "SUCCEEDED" });
    return { ok: true as const, status: 200, url };
  } catch (error) {
    // Opening a console changes nothing on the machine, so it never needs reconciliation.
    const timedOut = error instanceof OvhHttpError && error.status === 0;
    await finishCloudOperation(operation.id, {
      status: "FAILED",
      safeErrorCode: timedOut ? "PROVIDER_TIMEOUT" : "PROVIDER_ERROR",
      safeErrorMessage: "Chưa mở được console",
      retryEligible: true,
    });
    return { ok: false as const, status: 502, error: "Chưa mở được console" };
  }
}

export async function runCustomerCloudSnapshot(input: {
  actor: CustomerActor;
  serviceId: string;
  action: "create" | "revert" | "delete";
  confirm: boolean;
  idempotencyKey?: string | null;
}) {
  const owned = await ownedMachine(input.actor, input.serviceId);
  if (!owned.ok) return owned;
  if (!machineUsable(owned.service)) {
    return { ok: false as const, status: 409, error: "Máy đã hết hạn. Gia hạn để dùng tiếp." };
  }
  if (!input.confirm) {
    return { ok: false as const, status: 400, error: "Xác nhận thao tác trước khi tiếp tục." };
  }
  const lifecycleBlock = cloudOpsLifecycleBlockReason();
  if (lifecycleBlock) {
    return { ok: false as const, status: 409, error: lifecycleBlock };
  }
  const blocked = await blockIfUncertain(owned.service.id);
  if (blocked) return blocked;
  const credentials = await resolveOvhCredentials();
  if (!credentials) return { ok: false as const, status: 503, error: "Chưa kết nối được máy" };
  if (input.action === "create" && !(await snapshotOptionPresent(credentials, owned.serviceName))) {
    return { ok: false as const, status: 409, error: "Gói máy này chưa có tính năng ảnh chụp." };
  }

  const type =
    input.action === "create" ? "SNAPSHOT_CREATE" : input.action === "revert" ? "SNAPSHOT_REVERT" : "SNAPSHOT_DELETE";
  const claimed = await beginLockedCloudOperation({
    type,
    idempotencyKey: cloudOpsIdempotencyKey(
      `cloudops-snapshot:${owned.service.id}:${input.action}`,
      `${Date.now()}`,
      input.idempotencyKey,
    ),
    actorId: input.actor.id,
    actorSource: "CUSTOMER",
    cloudServiceId: owned.service.id,
    cloudResourceId: owned.service.resources[0]?.id,
    orderId: owned.service.orderId,
    orderItemId: owned.service.orderItemId,
    providerResourceId: owned.serviceName,
  });
  if (claimed.blocked || !claimed.operation) {
    return { ok: false as const, status: 409, error: "Máy đang có thao tác chưa xong." };
  }
  const operation = claimed.operation;
  if (claimed.replay) {
    if (operation.status === "SUCCEEDED") return { ok: true as const, status: 200 };
    return {
      ok: false as const,
      status: 409,
      error:
        operation.status === "UNKNOWN"
          ? "Lệnh trước chưa xác định kết quả. Hệ thống đang đối soát, chưa gửi lại."
          : "Máy đang có thao tác chưa xong.",
    };
  }

  let accepted = false;
  try {
    const current = asRecord(await readOptional(credentials, `/vps/${owned.serviceName}/snapshot`));
    const hasSnapshot = Boolean(asString(current?.creationDate) || asString(current?.id));
    if (input.action === "create") {
      if (hasSnapshot) {
        await finishCloudOperation(operation.id, {
          status: "FAILED",
          safeErrorCode: "SNAPSHOT_EXISTS",
          safeErrorMessage: "Máy đã có ảnh chụp",
        });
        return { ok: false as const, status: 409, error: "Máy đã có ảnh chụp. Xóa ảnh cũ trước khi tạo ảnh mới." };
      }
      const task = await ovhRecoveryCall(credentials, "POST", `/vps/${owned.serviceName}/createSnapshot`, {
        description: "KEYON",
      });
      accepted = true;
      await rememberOvhTask(operation.id, task);
      const created = asRecord(await readOptional(credentials, `/vps/${owned.serviceName}/snapshot`));
      if (!asString(created?.creationDate) && !asString(created?.id)) {
        return { ok: true as const, status: 200 };
      }
      await finishCloudOperation(operation.id, { status: "SUCCEEDED" });
      return { ok: true as const, status: 200 };
    }
    if (!hasSnapshot) {
      await finishCloudOperation(operation.id, {
        status: "FAILED",
        safeErrorCode: "SNAPSHOT_MISSING",
        safeErrorMessage: "Máy chưa có ảnh chụp",
      });
      return { ok: false as const, status: 409, error: "Máy chưa có ảnh chụp." };
    }
    if (input.action === "revert") {
      const task = await ovhRecoveryCall(credentials, "POST", `/vps/${owned.serviceName}/snapshot/revert`);
      accepted = true;
      await rememberOvhTask(operation.id, task);
      const state = await readMachineState(credentials, owned.serviceName).catch(() => "");
      if (state) {
        await prismaResourceState(owned.service.resources[0]?.id, state);
      }
      return { ok: true as const, status: 200 };
    }
    const task = await ovhRecoveryCall(credentials, "DELETE", `/vps/${owned.serviceName}/snapshot`);
    accepted = true;
    await rememberOvhTask(operation.id, task);
    const afterDelete = asRecord(await readOptional(credentials, `/vps/${owned.serviceName}/snapshot`));
    if (asString(afterDelete?.creationDate) || asString(afterDelete?.id)) {
      return { ok: true as const, status: 200 };
    }
    await finishCloudOperation(operation.id, { status: "SUCCEEDED" });
    return { ok: true as const, status: 200 };
  } catch (error) {
    if (accepted) return { ok: true as const, status: 200 };
    const timedOut = error instanceof OvhHttpError && error.status === 0;
    await finishCloudOperation(operation.id, {
      status: timedOut ? "UNKNOWN" : "FAILED",
      safeErrorCode: timedOut ? "PROVIDER_TIMEOUT" : "PROVIDER_ERROR",
      safeErrorMessage: "Chưa thực hiện được thao tác ảnh chụp",
      retryEligible: !timedOut,
    });
    return {
      ok: false as const,
      status: timedOut ? 409 : 502,
      error: timedOut
        ? "Chưa xác định kết quả ảnh chụp. Hệ thống sẽ đối soát trước khi gửi lại."
        : "Chưa thực hiện được thao tác ảnh chụp",
    };
  }
}

export async function restoreCustomerCloudBackup(input: {
  actor: CustomerActor;
  serviceId: string;
  restorePoint: string;
  confirm: boolean;
  idempotencyKey?: string | null;
}) {
  const target = await getCustomerCloudService(input.actor, input.serviceId);
  if (target?.providerAccountId === CLOUDOPS_CLOUDNEST_ACCOUNT_ID && cloudOpsFamilyAllowsVpsWorkflow(target.family)) {
    return runCloudNestBackupRestore(target, input.actor, input.restorePoint, input.confirm);
  }
  const owned = await ownedMachine(input.actor, input.serviceId);
  if (!owned.ok) return owned;
  if (!machineUsable(owned.service)) {
    return { ok: false as const, status: 409, error: "Máy đã hết hạn. Gia hạn để dùng tiếp." };
  }
  if (!input.confirm) {
    return { ok: false as const, status: 400, error: "Xác nhận thao tác trước khi tiếp tục." };
  }
  const lifecycleBlock = cloudOpsLifecycleBlockReason();
  if (lifecycleBlock) {
    return { ok: false as const, status: 409, error: lifecycleBlock };
  }
  const blocked = await blockIfUncertain(owned.service.id);
  if (blocked) return blocked;
  const credentials = await resolveOvhCredentials();
  if (!credentials) return { ok: false as const, status: 503, error: "Chưa kết nối được máy" };

  const claimed = await beginLockedCloudOperation({
    type: "BACKUP_RESTORE",
    idempotencyKey: cloudOpsIdempotencyKey(
      `cloudops-backup:${owned.service.id}:${input.restorePoint}`,
      `${Date.now()}`,
      input.idempotencyKey,
    ),
    actorId: input.actor.id,
    actorSource: "CUSTOMER",
    cloudServiceId: owned.service.id,
    cloudResourceId: owned.service.resources[0]?.id,
    orderId: owned.service.orderId,
    orderItemId: owned.service.orderItemId,
    providerResourceId: owned.serviceName,
    providerReference: input.restorePoint,
  });
  if (claimed.blocked || !claimed.operation) {
    return { ok: false as const, status: 409, error: "Máy đang có thao tác chưa xong." };
  }
  const operation = claimed.operation;
  if (claimed.replay) {
    if (operation.status === "SUCCEEDED") return { ok: true as const, status: 200 };
    return {
      ok: false as const,
      status: 409,
      error:
        operation.status === "UNKNOWN"
          ? "Lệnh trước chưa xác định kết quả. Hệ thống đang đối soát, chưa gửi lại."
          : "Máy đang có thao tác chưa xong.",
    };
  }

  try {
    const points = await ovhRecoveryCall(
      credentials,
      "GET",
      `/vps/${owned.serviceName}/automatedBackup/restorePoints?state=available`,
    );
    const allowed = Array.isArray(points) && points.map(asString).includes(input.restorePoint);
    if (!allowed) {
      await finishCloudOperation(operation.id, {
        status: "FAILED",
        safeErrorCode: "RESTORE_POINT_MISSING",
        safeErrorMessage: "Điểm sao lưu không còn dùng được",
      });
      return { ok: false as const, status: 400, error: "Điểm sao lưu không còn dùng được." };
    }
    const task = await ovhRecoveryCall(credentials, "POST", `/vps/${owned.serviceName}/automatedBackup/restore`, {
      restorePoint: input.restorePoint,
      type: "full",
      changePassword: false,
    });
    await rememberOvhTask(operation.id, task).catch(() => "");
    const state = await readMachineState(credentials, owned.serviceName).catch(() => "");
    if (state) await prismaResourceState(owned.service.resources[0]?.id, state).catch(() => undefined);
    return { ok: true as const, status: 200 };
  } catch (error) {
    const timedOut = error instanceof OvhHttpError && error.status === 0;
    await finishCloudOperation(operation.id, {
      status: timedOut ? "UNKNOWN" : "FAILED",
      safeErrorCode: timedOut ? "PROVIDER_TIMEOUT" : "PROVIDER_ERROR",
      safeErrorMessage: "Chưa khôi phục được sao lưu",
      retryEligible: !timedOut,
    });
    return {
      ok: false as const,
      status: timedOut ? 409 : 502,
      error: timedOut
        ? "Chưa xác định kết quả khôi phục. Hệ thống sẽ đối soát trước khi gửi lại."
        : "Chưa khôi phục được sao lưu",
    };
  }
}

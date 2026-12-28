import { prisma } from "@/lib/db";
import { CLOUDOPS_CLOUDNEST_ACCOUNT_ID, CLOUDOPS_OVH_ACCOUNT_ID, isOvhCloudAccount } from "@/lib/cloudops-providers";
import { cloudNestProvider } from "@/server/cloudops/cloudnest/common";
import { syncCloudNestService } from "@/server/cloudops/cloudnest/sync";
import { AppError } from "@/lib/errors";
import { resolveOvhCredentials } from "@/server/cloudops/credentials";
import { ovhGet, ovhRecoveryCall, OvhHttpError } from "@/server/cloudops/ovh-client";
import { finishCloudOperation } from "@/server/cloudops/operations";
import { readOvhTask, storedOvhTask, type OvhTaskState } from "@/server/cloudops/ovh-task";
import { reconcileCloudProvision } from "@/server/cloudops/provision";
import { reconcileCloudRenewal } from "@/server/cloudops/renewal";
import type { CloudOperationType } from "@prisma/client";

const POWER_TYPES: CloudOperationType[] = ["START", "STOP", "REBOOT", "EXPIRE_STOP"];

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function serviceNameOf(value: string | null | undefined) {
  const name = value?.trim() ?? "";
  return /^[A-Za-z0-9._-]+$/.test(name) ? name : "";
}

function desiredPowerState(type: CloudOperationType) {
  if (type === "STOP" || type === "EXPIRE_STOP") return "stopped";
  return "running";
}

async function readMachineState(serviceName: string) {
  const credentials = await resolveOvhCredentials();
  if (!credentials) return null;
  const detail = asRecord(await ovhGet(credentials, `/vps/${serviceName}`));
  return typeof detail?.state === "string" ? detail.state : null;
}

function restoreTaskMatches(type: CloudOperationType, fn: string) {
  const value = fn.toLowerCase();
  if (type === "SNAPSHOT_REVERT") return value.includes("revert");
  return value.includes("restore");
}

function taskTime(task: Record<string, unknown> | null) {
  const raw = asString(task?.date) || asString(task?.todoDate) || asString(task?.lastUpdate);
  if (!raw) return null;
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

async function readRestoreTaskEvidence(
  credentials: NonNullable<Awaited<ReturnType<typeof resolveOvhCredentials>>>,
  serviceName: string,
  type: CloudOperationType,
  startedAt: Date | null,
) {
  try {
    const listed = await ovhRecoveryCall(credentials, "GET", `/vps/${serviceName}/tasks`);
    const ids = Array.isArray(listed)
      ? listed.map((item) => (typeof item === "number" ? String(item) : asString(item))).filter((id) => /^[0-9]+$/.test(id))
      : [];
    if (ids.length === 0) {
      return { done: false, inProgress: false, note: "Chưa thấy task khôi phục trên OVHcloud. Không gửi lại lệnh." };
    }
    let inProgress = false;
    for (const id of ids.slice(-8)) {
      const task = asRecord(await ovhRecoveryCall(credentials, "GET", `/vps/${serviceName}/tasks/${id}`));
      const fn = asString(task?.function) || asString(task?.type);
      const state = asString(task?.state).toLowerCase();
      if (!restoreTaskMatches(type, fn)) continue;
      const taskAt = taskTime(task);
      if (!taskAt || (startedAt && taskAt.getTime() + 1000 < startedAt.getTime())) continue;
      if (state === "done" || state === "success") {
        return { done: true, inProgress: false, note: `Đối soát thấy task ${fn} đã ${state}` };
      }
      if (["todo", "doing", "init", "pending", "running"].includes(state)) {
        inProgress = true;
      }
    }
    if (inProgress) {
      return { done: false, inProgress: true, note: "Task khôi phục vẫn đang chạy. Không gửi lại lệnh." };
    }
    return { done: false, inProgress: false, note: "Chưa thấy task khôi phục thành công. Không gửi lại lệnh." };
  } catch {
    return null;
  }
}

async function readSnapshot(serviceName: string) {
  const credentials = await resolveOvhCredentials();
  if (!credentials) return { readable: false, present: false };
  try {
    const raw = await ovhRecoveryCall(credentials, "GET", `/vps/${serviceName}/snapshot`);
    const record = asRecord(raw);
    return {
      readable: true,
      present: Boolean(asString(record?.creationDate) || asString(record?.id)),
    };
  } catch (error) {
    if (error instanceof OvhHttpError && error.status === 404) {
      return { readable: true, present: false };
    }
    return { readable: false, present: false };
  }
}

const POWER_SETTLE_MS = 30 * 60_000;
const RECOVERY_SETTLE_MS = 2 * 60 * 60_000;

function operationAge(operation: { startedAt: Date | null; createdAt: Date }) {
  return Date.now() - (operation.startedAt ?? operation.createdAt).getTime();
}

async function taskOf(operation: { providerReference: string | null }, serviceName: string): Promise<OvhTaskState | null> {
  const taskId = storedOvhTask(operation.providerReference);
  if (!taskId) return null;
  const credentials = await resolveOvhCredentials();
  return credentials ? readOvhTask(credentials, serviceName, taskId) : "unknown";
}

function failTask(operationId: string, message: string) {
  return finishCloudOperation(operationId, {
    status: "FAILED",
    safeErrorCode: "PROVIDER_ERROR",
    safeErrorMessage: message,
    reconciliationNote: message,
    retryEligible: true,
  });
}

async function reconcilePower(operationId: string, type: CloudOperationType, serviceName: string, resourceId: string | null) {
  try {
    const operation = await prisma.cloudOperation.findUniqueOrThrow({ where: { id: operationId } });
    const task = await taskOf(operation, serviceName);
    if (task === "failed") return failTask(operationId, "OVHcloud báo lệnh điều khiển máy thất bại");
    if (task === "running" && operationAge(operation) < POWER_SETTLE_MS) return operation;
    const state = await readMachineState(serviceName);
    if (state && state === desiredPowerState(type)) {
      if (resourceId) {
        await prisma.cloudResource.update({
          where: { id: resourceId },
          data: { providerState: state, lastSyncedAt: new Date() },
        });
      }
      return finishCloudOperation(operationId, {
        status: "SUCCEEDED",
        reconciliationNote: `Đối soát thấy máy ${state}`,
      });
    }
    const current = await prisma.cloudOperation.findUnique({ where: { id: operationId } });
    if (state && operationAge(operation) >= POWER_SETTLE_MS && ["running", "stopped"].includes(state)) {
      return failTask(operationId, `Máy vẫn ${state} sau lệnh điều khiển`);
    }
    if (current?.status === "RUNNING" && state && ["stopping", "rebooting", "starting"].includes(state)) {
      return current;
    }
    return finishCloudOperation(operationId, {
      status: "UNKNOWN",
      reconciliationNote: state ? `Máy đang ${state}, chưa khớp lệnh` : "Chưa đọc được trạng thái máy",
    });
  } catch {
    return finishCloudOperation(operationId, {
      status: "UNKNOWN",
      reconciliationNote: "Chưa đối soát được lệnh nguồn",
    });
  }
}

export async function reconcileAdminCloudOperation(operationId: string) {
  const operation = await prisma.cloudOperation.findUnique({ where: { id: operationId } });
  if (!operation) throw new AppError("Không tìm thấy thao tác", 404, "OPERATION_NOT_FOUND");
  if (operation.status !== "UNKNOWN" && operation.status !== "RUNNING") {
    throw new AppError("Chỉ đối soát thao tác chưa xác định hoặc đang chạy", 409, "OPERATION_NOT_UNKNOWN");
  }
  if (operation.cloudServiceId) {
    const owner = await prisma.cloudService.findUnique({
      where: { id: operation.cloudServiceId },
      select: { providerAccountId: true },
    });
    if (owner?.providerAccountId === CLOUDOPS_CLOUDNEST_ACCOUNT_ID && operation.type !== "PROVISION" && operation.type !== "RENEW") {
      const provider = await cloudNestProvider();
      if (!provider || !operation.cloudResourceId) throw new AppError("Tài khoản CloudNest chưa sẵn sàng", 409, "PROVIDER_NOT_READY");
      await syncCloudNestService(operation.cloudResourceId, provider);
      return prisma.cloudOperation.findUniqueOrThrow({ where: { id: operation.id } });
    }
    if (owner && owner.providerAccountId !== CLOUDOPS_CLOUDNEST_ACCOUNT_ID && !isOvhCloudAccount(owner.providerAccountId)) {
      throw new AppError("Đối soát cho nhà cung cấp này chưa mở", 409, "PROVIDER_NOT_READY");
    }
  }

  if (operation.type === "PROVISION" && operation.orderItemId) {
    const result = await reconcileCloudProvision(operation.orderItemId);
    if (result.status === "SUCCEEDED") {
      return finishCloudOperation(operation.id, {
        status: "SUCCEEDED",
        providerResourceId: result.serviceName,
        reconciliationNote: result.ipv4 ? `Máy đã có IP ${result.ipv4}` : "Đã đối soát cấp phát",
      });
    }
    if (result.status === "FAILED") {
      return finishCloudOperation(operation.id, {
        status: "FAILED",
        safeErrorMessage: result.note,
        retryEligible: true,
        reconciliationNote: result.note,
      });
    }
    return finishCloudOperation(operation.id, {
      status: "UNKNOWN",
      reconciliationNote: result.note || "Cấp phát vẫn chưa xác định",
    });
  }

  if (operation.type === "RENEW") {
    const renewal = operation.orderItemId
      ? await prisma.cloudRenewal.findUnique({ where: { orderItemId: operation.orderItemId } })
      : operation.cloudServiceId
        ? await prisma.cloudRenewal.findFirst({
            where: { cloudServiceId: operation.cloudServiceId },
            orderBy: { createdAt: "desc" },
          })
        : null;
    if (!renewal) {
      return finishCloudOperation(operation.id, {
        status: "UNKNOWN",
        reconciliationNote: "Chưa tìm thấy lần gia hạn để đối soát",
      });
    }
    await reconcileCloudRenewal(renewal.id);
    const fresh = await prisma.cloudRenewal.findUnique({ where: { id: renewal.id } });
    if (fresh?.status === "SUCCEEDED") {
      return finishCloudOperation(operation.id, {
        status: "SUCCEEDED",
        reconciliationNote: "Đối soát thấy hạn máy đã được gia hạn",
      });
    }
    if (fresh?.status === "FAILED") {
      return finishCloudOperation(operation.id, {
        status: "FAILED",
        retryEligible: true,
        safeErrorMessage: fresh.errorNote,
        reconciliationNote: fresh.errorNote,
      });
    }
    return finishCloudOperation(operation.id, {
      status: "UNKNOWN",
      reconciliationNote: fresh?.errorNote || "Gia hạn vẫn chưa xác định",
    });
  }

  const serviceName = serviceNameOf(operation.providerResourceId);
  if (POWER_TYPES.includes(operation.type)) {
    if (!serviceName) {
      return finishCloudOperation(operation.id, {
        status: "UNKNOWN",
        reconciliationNote: "Chưa có mã máy để đối soát",
      });
    }
    return reconcilePower(operation.id, operation.type, serviceName, operation.cloudResourceId);
  }

  if (operation.type === "SNAPSHOT_CREATE" || operation.type === "SNAPSHOT_DELETE") {
    if (!serviceName) {
      return finishCloudOperation(operation.id, {
        status: "UNKNOWN",
        reconciliationNote: "Chưa có mã máy để đối soát ảnh chụp",
      });
    }
    const task = await taskOf(operation, serviceName);
    if (task === "failed") return failTask(operation.id, "OVHcloud báo thao tác ảnh chụp thất bại");
    if (task === "running" && operationAge(operation) < RECOVERY_SETTLE_MS) return operation;
    const snapshot = await readSnapshot(serviceName);
    if (!snapshot.readable) {
      return finishCloudOperation(operation.id, {
        status: "UNKNOWN",
        reconciliationNote: "Chưa đọc được ảnh chụp trên OVHcloud",
      });
    }
    if (operation.type === "SNAPSHOT_CREATE" && snapshot.present) {
      return finishCloudOperation(operation.id, {
        status: "SUCCEEDED",
        reconciliationNote: "Đối soát thấy máy đã có ảnh chụp",
      });
    }
    if (operation.type === "SNAPSHOT_DELETE" && !snapshot.present) {
      return finishCloudOperation(operation.id, {
        status: "SUCCEEDED",
        reconciliationNote: "Đối soát thấy máy không còn ảnh chụp",
      });
    }
    if (operation.type === "SNAPSHOT_CREATE" && !snapshot.present) {
      if (task && task !== "done" && operationAge(operation) < 10 * 60_000) return operation;
      return finishCloudOperation(operation.id, {
        status: "FAILED",
        retryEligible: true,
        reconciliationNote: "Đối soát không thấy ảnh chụp. Có thể gửi lại lệnh tạo.",
      });
    }
    if (operationAge(operation) >= RECOVERY_SETTLE_MS) return failTask(operation.id, "Ảnh chụp vẫn còn sau lệnh xóa");
    return finishCloudOperation(operation.id, {
      status: "UNKNOWN",
      reconciliationNote: "Ảnh chụp vẫn còn trên máy. Chưa gửi lại lệnh xóa.",
    });
  }

  if (operation.type === "SNAPSHOT_REVERT" || operation.type === "BACKUP_RESTORE") {
    if (!serviceName) {
      return finishCloudOperation(operation.id, {
        status: "UNKNOWN",
        reconciliationNote: "Chưa có mã máy để đối soát khôi phục",
      });
    }
    try {
      const task = await taskOf(operation, serviceName);
      if (task === "failed") return failTask(operation.id, "OVHcloud báo lệnh khôi phục thất bại");
      if (task === "running" && operationAge(operation) < RECOVERY_SETTLE_MS) return operation;
      const credentials = await resolveOvhCredentials();
      const state = await readMachineState(serviceName);
      if (task === "done" || (task === "gone" && state === "running" && operationAge(operation) >= 2 * 60_000)) {
        if (operation.cloudResourceId && state) {
          await prisma.cloudResource.update({ where: { id: operation.cloudResourceId }, data: { providerState: state, lastSyncedAt: new Date() } });
        }
        return finishCloudOperation(operation.id, {
          status: "SUCCEEDED",
          reconciliationNote: "Task khôi phục trên OVHcloud đã kết thúc",
        });
      }
      const evidence = credentials
        ? await readRestoreTaskEvidence(credentials, serviceName, operation.type, operation.startedAt)
        : null;
      if (evidence?.done) {
        return finishCloudOperation(operation.id, {
          status: "SUCCEEDED",
          reconciliationNote: evidence.note,
        });
      }
      const note = evidence?.note
        ? evidence.note
        : state
          ? `Máy đang ${state}. Chưa có bằng chứng task khôi phục thành công. Không gửi lại lệnh.`
          : "Chưa đọc được trạng thái máy sau lệnh khôi phục. Không gửi lại lệnh.";
      if (operation.status === "RUNNING" && operationAge(operation) < RECOVERY_SETTLE_MS) {
        await prisma.cloudOperation.update({
          where: { id: operation.id },
          data: { reconciliationNote: note.slice(0, 240) },
        });
        return prisma.cloudOperation.findUniqueOrThrow({ where: { id: operation.id } });
      }
      return finishCloudOperation(operation.id, {
        status: "UNKNOWN",
        reconciliationNote: note,
      });
    } catch {
      return finishCloudOperation(operation.id, {
        status: "UNKNOWN",
        reconciliationNote: "Chưa đối soát được lệnh khôi phục. Không gửi lại.",
      });
    }
  }

  if (operation.type === "REINSTALL") {
    return finishCloudOperation(operation.id, {
      status: "FAILED",
      retryEligible: false,
      reconciliationNote: "Cài lại máy chưa được mở trên máy thật. Không gửi lệnh.",
    });
  }

  if (operation.type === "CONSOLE") {
    return finishCloudOperation(operation.id, {
      status: "FAILED",
      retryEligible: true,
      reconciliationNote: "URL console không được lưu. Lệnh trước được kết luận chưa giao được và có thể mở lại.",
    });
  }

  return finishCloudOperation(operation.id, {
    status: "UNKNOWN",
    reconciliationNote: "Loại thao tác này chưa có quy trình đối soát tự động.",
  });
}

export async function reconcileStaleCloudResourceOperations() {
  const rows = await prisma.cloudOperation.findMany({
    where: {
      status: { in: ["RUNNING", "UNKNOWN"] },
      type: {
        in: ["START", "STOP", "REBOOT", "EXPIRE_STOP", "CONSOLE", "SNAPSHOT_CREATE", "SNAPSHOT_DELETE", "SNAPSHOT_REVERT", "BACKUP_RESTORE"],
      },
      startedAt: { lt: new Date(Date.now() - 30_000) },
      OR: [{ cloudServiceId: null }, { cloudService: { providerAccountId: CLOUDOPS_OVH_ACCOUNT_ID } }],
    },
    take: 50,
    orderBy: { updatedAt: "asc" },
  });
  for (const row of rows) {
    const result = await reconcileAdminCloudOperation(row.id).catch(() => null);
    if (!result || result.updatedAt.getTime() === row.updatedAt.getTime()) {
      await prisma.cloudOperation
        .updateMany({ where: { id: row.id, status: { in: ["RUNNING", "UNKNOWN"] } }, data: { updatedAt: new Date() } })
        .catch(() => undefined);
    }
  }
  return rows.length;
}

import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { resolveOvhCredentials } from "@/server/cloudops/credentials";
import { ovhGet, ovhRecoveryCall, OvhHttpError } from "@/server/cloudops/ovh-client";
import { finishCloudOperation } from "@/server/cloudops/operations";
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

async function reconcilePower(operationId: string, type: CloudOperationType, serviceName: string, resourceId: string | null) {
  try {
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
      return finishCloudOperation(operation.id, {
        status: "FAILED",
        retryEligible: true,
        reconciliationNote: "Đối soát không thấy ảnh chụp. Có thể gửi lại lệnh tạo.",
      });
    }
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
      const state = await readMachineState(serviceName);
      const ageMs = Date.now() - (operation.startedAt ?? operation.createdAt).getTime();
      if (state === "running" && ageMs >= 5_000) {
        return finishCloudOperation(operation.id, {
          status: "SUCCEEDED",
          reconciliationNote: "Máy đang chạy sau lệnh khôi phục. Không gửi lại lệnh.",
        });
      }
      if (operation.status === "RUNNING") {
        return operation;
      }
      return finishCloudOperation(operation.id, {
        status: "UNKNOWN",
        reconciliationNote: state
          ? `Máy đang ${state}. Chưa gửi lại lệnh khôi phục.`
          : "Chưa đọc được trạng thái máy sau lệnh khôi phục.",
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
        in: ["START", "STOP", "REBOOT", "SNAPSHOT_CREATE", "SNAPSHOT_DELETE", "SNAPSHOT_REVERT", "BACKUP_RESTORE"],
      },
      startedAt: { lt: new Date(Date.now() - 30_000) },
    },
    take: 20,
    orderBy: { createdAt: "asc" },
  });
  for (const row of rows) {
    await reconcileAdminCloudOperation(row.id).catch(() => undefined);
  }
  return rows.length;
}

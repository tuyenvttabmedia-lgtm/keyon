import { prisma } from "@/lib/db";
import { resolveOvhCredentials } from "@/server/cloudops/credentials";
import { getCustomerCloudService } from "@/server/cloudops/access";
import { ovhGet, ovhPowerCall, OvhHttpError } from "@/server/cloudops/ovh-client";
import {
  findOpenCloudOperation,
  finishCloudOperation,
} from "@/server/cloudops/operations";
import { beginLockedCloudOperation, cloudOpsIdempotencyKey, findConflictingCloudOperation } from "@/server/cloudops/resource-lock";
import { ovhTaskState, readOvhTask, rememberOvhTask, storedOvhTask } from "@/server/cloudops/ovh-task";
import { cloudOpsFamilyAllowsVpsWorkflow } from "@/server/cloudops/family";
import { cloudOpsLifecycleBlockReason } from "@/server/cloudops/gates";
import { CLOUDOPS_CLOUDNEST_ACCOUNT_ID, isOvhCloudAccount } from "@/lib/cloudops-providers";
import { runCloudNestPower } from "@/server/cloudops/cloudnest/lifecycle";
import type { CustomerActor } from "@/server/org/customer-order-access";
import type { CloudOperationType } from "@prisma/client";

export const CLOUDOPS_POWER_ACTIONS = ["start", "stop", "reboot"] as const;
export type CloudOpsPowerAction = (typeof CLOUDOPS_POWER_ACTIONS)[number];

const POWER_TYPES: CloudOperationType[] = ["START", "STOP", "REBOOT"];

export function isCloudOpsPowerAction(value: string): value is CloudOpsPowerAction {
  return (CLOUDOPS_POWER_ACTIONS as readonly string[]).includes(value);
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function operationType(action: CloudOpsPowerAction): CloudOperationType {
  if (action === "start") return "START";
  if (action === "stop") return "STOP";
  return "REBOOT";
}

function desiredState(action: CloudOpsPowerAction) {
  if (action === "stop") return "stopped";
  return "running";
}

async function readState(serviceName: string) {
  const credentials = await resolveOvhCredentials();
  if (!credentials) return null;
  const detail = asRecord(await ovhGet(credentials, `/vps/${serviceName}`));
  return typeof detail?.state === "string" ? detail.state : null;
}

export async function reconcileCustomerCloudPower(input: {
  actor: CustomerActor;
  serviceId: string;
}) {
  const open = await findOpenCloudOperation({
    cloudServiceId: input.serviceId,
    types: POWER_TYPES,
  });
  if (!open || (open.status !== "UNKNOWN" && open.status !== "RUNNING")) return open;
  const service = await getCustomerCloudService(input.actor, input.serviceId);
  const serviceName = service?.resources[0]?.providerResourceId?.trim() ?? "";
  if (!service || !isOvhCloudAccount(service.providerAccountId) || !/^[A-Za-z0-9._-]+$/.test(serviceName)) return open;
  try {
    const state = await readState(serviceName);
    const action = open.type === "STOP" ? "stop" : open.type === "START" ? "start" : "reboot";
    const taskId = storedOvhTask(open.providerReference);
    if (taskId) {
      const credentials = await resolveOvhCredentials();
      const task = credentials ? await readOvhTask(credentials, serviceName, taskId) : "unknown";
      if (task === "failed") {
        return finishCloudOperation(open.id, {
          status: "FAILED",
          safeErrorCode: "PROVIDER_ERROR",
          safeErrorMessage: "Chưa thực hiện được thao tác trên máy",
          retryEligible: true,
        });
      }
      if (task === "running") return open;
    }
    if (state && state === desiredState(action)) {
      if (service.resources[0]) {
        await prisma.cloudResource.update({
          where: { id: service.resources[0].id },
          data: { providerState: state, lastSyncedAt: new Date() },
        });
      }
      return finishCloudOperation(open.id, {
        status: "SUCCEEDED",
        reconciliationNote: `Đối soát thấy máy ${state}`,
      });
    }
    if (open.status === "RUNNING" && state && ["stopping", "rebooting", "starting"].includes(state)) {
      return open;
    }
    return finishCloudOperation(open.id, {
      status: "UNKNOWN",
      reconciliationNote: state ? `Máy đang ${state}, chưa khớp lệnh` : "Chưa đọc được trạng thái máy",
    });
  } catch {
    return finishCloudOperation(open.id, {
      status: "UNKNOWN",
      reconciliationNote: "Chưa đối soát được lệnh nguồn",
    });
  }
}

export async function runCustomerCloudPower(input: {
  actor: CustomerActor;
  serviceId: string;
  action: CloudOpsPowerAction;
  idempotencyKey?: string | null;
}) {
  const service = await getCustomerCloudService(input.actor, input.serviceId);
  if (!service) return { ok: false as const, status: 404, error: "Không tìm thấy máy" };
  if (!cloudOpsFamilyAllowsVpsWorkflow(service.family)) {
    return { ok: false as const, status: 409, error: "Thao tác này chỉ áp dụng cho VPS." };
  }
  if (service.providerAccountId === CLOUDOPS_CLOUDNEST_ACCOUNT_ID) {
    return runCloudNestPower(service, input.actor, input.action, input.idempotencyKey);
  }
  if (!isOvhCloudAccount(service.providerAccountId)) {
    return { ok: false as const, status: 409, error: "Thao tác này chưa mở cho máy." };
  }
  if (service.status !== "ACTIVE" || service.expiresAt.getTime() < Date.now()) {
    return { ok: false as const, status: 409, error: "Máy đã hết hạn. Gia hạn để dùng tiếp." };
  }
  const resource = service.resources.find((row) => row.kind === "VPS") ?? service.resources[0];
  const serviceName = resource?.providerResourceId?.trim() ?? "";
  if (!resource || !/^[A-Za-z0-9._-]+$/.test(serviceName)) {
    return { ok: false as const, status: 409, error: "Máy chưa sẵn sàng" };
  }

  const open = await findConflictingCloudOperation(service.id);
  if (open) {
    const reconciled = POWER_TYPES.includes(open.type)
      ? await reconcileCustomerCloudPower({ actor: input.actor, serviceId: service.id })
      : open;
    if (reconciled?.status === "SUCCEEDED" && open.type === operationType(input.action)) {
      return { ok: true as const, status: 200, state: desiredState(input.action), action: input.action };
    }
    if (reconciled && reconciled.status !== "SUCCEEDED" && reconciled.status !== "FAILED") {
      return {
        ok: false as const,
        status: 409,
        error: reconciled.status === "UNKNOWN"
          ? "Lệnh trước chưa xác định kết quả. Hệ thống đang đối soát, chưa gửi lại."
          : "Máy đang có thao tác chưa xong.",
      };
    }
  }

  const credentials = await resolveOvhCredentials();
  if (!credentials) {
    return { ok: false as const, status: 503, error: "Chưa kết nối được máy" };
  }

  let currentState: string | null = null;
  try {
    currentState = await readState(serviceName);
  } catch {
    return { ok: false as const, status: 502, error: "Chưa đọc được trạng thái máy" };
  }
  if (!currentState) {
    return { ok: false as const, status: 409, error: "Chưa đọc được trạng thái máy" };
  }
  if (["stopping", "rebooting", "installing", "backuping"].includes(currentState)) {
    return { ok: false as const, status: 409, error: "Máy đang xử lý. Chờ trạng thái ổn định rồi thử lại." };
  }
  if (input.action === "start" && currentState === "running") {
    return { ok: true as const, status: 200, state: currentState, action: input.action };
  }
  if (input.action === "stop" && currentState === "stopped") {
    return { ok: true as const, status: 200, state: currentState, action: input.action };
  }
  if (input.action === "start" && currentState !== "stopped") {
    return { ok: false as const, status: 409, error: "Chỉ bật được máy đang dừng." };
  }
  if ((input.action === "stop" || input.action === "reboot") && currentState !== "running") {
    return { ok: false as const, status: 409, error: "Chỉ tắt hoặc khởi động lại máy đang chạy." };
  }
  const lifecycleBlock = cloudOpsLifecycleBlockReason();
  if (lifecycleBlock) {
    return { ok: false as const, status: 409, error: lifecycleBlock };
  }

  const claimed = await beginLockedCloudOperation({
    type: operationType(input.action),
    idempotencyKey: cloudOpsIdempotencyKey(
      `cloudops-power:${service.id}:${input.action}`,
      `${Date.now()}`,
      input.idempotencyKey,
    ),
    actorId: input.actor.id,
    actorSource: "CUSTOMER",
    cloudServiceId: service.id,
    cloudResourceId: resource.id,
    orderId: service.orderId,
    orderItemId: service.orderItemId,
    providerResourceId: serviceName,
  });
  if (claimed.blocked || !claimed.operation) {
    return { ok: false as const, status: 409, error: "Máy đang có thao tác chưa xong." };
  }
  const operation = claimed.operation;
  if (claimed.replay) {
    if (operation.status === "SUCCEEDED") {
      return { ok: true as const, status: 200, state: desiredState(input.action), action: input.action };
    }
    return {
      ok: false as const,
      status: 409,
      error:
        operation.status === "UNKNOWN"
          ? "Lệnh trước chưa xác định kết quả. Hệ thống đang đối soát, chưa gửi lại."
          : "Máy đang có thao tác chưa xong.",
    };
  }

  let response: unknown;
  try {
    response = await ovhPowerCall(credentials, `/vps/${serviceName}/${input.action}`);
  } catch (error) {
    const timedOut = error instanceof OvhHttpError && error.status === 0;
    await finishCloudOperation(operation.id, {
      status: timedOut ? "UNKNOWN" : "FAILED",
      safeErrorCode: timedOut ? "PROVIDER_TIMEOUT" : "PROVIDER_ERROR",
      safeErrorMessage: timedOut
        ? "Chưa xác định kết quả lệnh điều khiển"
        : "Chưa thực hiện được thao tác trên máy",
      retryEligible: !timedOut,
    });
    return {
      ok: false as const,
      status: timedOut ? 409 : 502,
      error: timedOut
        ? "Chưa xác định kết quả. Hệ thống sẽ đối soát trước khi gửi lại."
        : "Chưa thực hiện được thao tác trên máy",
    };
  }

  try {
    const taskId = await rememberOvhTask(operation.id, response);
    const detail = asRecord(await ovhGet(credentials, `/vps/${serviceName}`));
    const state = typeof detail?.state === "string" ? detail.state : null;
    if (state) {
      await prisma.cloudResource.update({
        where: { id: resource.id },
        data: { providerState: state, lastSyncedAt: new Date() },
      });
    }
    const taskPending = Boolean(taskId) && ovhTaskState(response) === "running";
    if (state === desiredState(input.action) && !(taskPending && input.action === "reboot")) {
      await finishCloudOperation(operation.id, { status: "SUCCEEDED", reconciliationNote: state });
      return { ok: true as const, status: 200, state, action: input.action };
    }
    return {
      ok: true as const,
      status: 200,
      state,
      action: input.action,
    };
  } catch {
    // The command was accepted; the sweep settles it.
    return { ok: true as const, status: 200, state: null, action: input.action };
  }
}

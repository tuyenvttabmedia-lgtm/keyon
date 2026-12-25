import { prisma } from "@/lib/db";
import { resolveOvhCredentials } from "@/server/cloudops/credentials";
import { getCustomerCloudService } from "@/server/cloudops/access";
import { ovhGet, ovhPowerCall, OvhHttpError } from "@/server/cloudops/ovh-client";
import {
  beginCloudOperation,
  findOpenCloudOperation,
  finishCloudOperation,
} from "@/server/cloudops/operations";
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
  if (!open || open.status !== "UNKNOWN") return open;
  const service = await getCustomerCloudService(input.actor, input.serviceId);
  const serviceName = service?.resources[0]?.providerResourceId?.trim() ?? "";
  if (!service || !/^[A-Za-z0-9._-]+$/.test(serviceName)) return open;
  try {
    const state = await readState(serviceName);
    const action = open.type === "STOP" ? "stop" : open.type === "START" ? "start" : "reboot";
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
}) {
  const service = await getCustomerCloudService(input.actor, input.serviceId);
  if (!service) return { ok: false as const, status: 404, error: "Không tìm thấy máy" };
  if (service.status !== "ACTIVE" || service.expiresAt.getTime() < Date.now()) {
    return { ok: false as const, status: 409, error: "Máy đã hết hạn. Gia hạn để dùng tiếp." };
  }
  const resource = service.resources[0];
  const serviceName = resource?.providerResourceId?.trim() ?? "";
  if (!resource || !/^[A-Za-z0-9._-]+$/.test(serviceName)) {
    return { ok: false as const, status: 409, error: "Máy chưa sẵn sàng" };
  }

  const open = await findOpenCloudOperation({ cloudServiceId: service.id, types: POWER_TYPES });
  if (open?.status === "UNKNOWN") {
    const reconciled = await reconcileCustomerCloudPower({ actor: input.actor, serviceId: service.id });
    if (reconciled?.status === "SUCCEEDED") {
      return { ok: true as const, status: 200, state: desiredState(input.action), action: input.action };
    }
    return {
      ok: false as const,
      status: 409,
      error: "Lệnh trước chưa xác định kết quả. Hệ thống đang đối soát, chưa gửi lại.",
    };
  }
  if (open && (open.status === "RUNNING" || open.status === "PENDING")) {
    return { ok: false as const, status: 409, error: "Máy đang có lệnh điều khiển chưa xong." };
  }

  const credentials = await resolveOvhCredentials();
  if (!credentials) {
    return { ok: false as const, status: 503, error: "Chưa kết nối được máy" };
  }

  const operation = await beginCloudOperation({
    type: operationType(input.action),
    idempotencyKey: `cloudops-power:${service.id}:${input.action}:${Date.now()}`,
    actorId: input.actor.id,
    actorSource: "CUSTOMER",
    cloudServiceId: service.id,
    cloudResourceId: resource.id,
    orderId: service.orderId,
    orderItemId: service.orderItemId,
    providerResourceId: serviceName,
  });

  try {
    await ovhPowerCall(credentials, `/vps/${serviceName}/${input.action}`);
    const detail = asRecord(await ovhGet(credentials, `/vps/${serviceName}`));
    const state = typeof detail?.state === "string" ? detail.state : null;
    if (state) {
      await prisma.cloudResource.update({
        where: { id: resource.id },
        data: { providerState: state, lastSyncedAt: new Date() },
      });
    }
    await finishCloudOperation(operation.id, { status: "SUCCEEDED", reconciliationNote: state });
    return {
      ok: true as const,
      status: 200,
      state,
      action: input.action,
    };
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
}

import { prisma } from "@/lib/db";
import { resolveOvhCredentials } from "@/server/cloudops/credentials";
import { getCustomerCloudService } from "@/server/cloudops/access";
import { ovhGet, ovhPowerCall, OvhHttpError } from "@/server/cloudops/ovh-client";
import type { CustomerActor } from "@/server/org/customer-order-access";

export const CLOUDOPS_POWER_ACTIONS = ["start", "stop", "reboot"] as const;
export type CloudOpsPowerAction = (typeof CLOUDOPS_POWER_ACTIONS)[number];

export function isCloudOpsPowerAction(value: string): value is CloudOpsPowerAction {
  return (CLOUDOPS_POWER_ACTIONS as readonly string[]).includes(value);
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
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

  const credentials = await resolveOvhCredentials();
  if (!credentials) {
    return { ok: false as const, status: 503, error: "Chưa kết nối được máy" };
  }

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
    return {
      ok: true as const,
      status: 200,
      state,
      action: input.action,
    };
  } catch (error) {
    const message =
      error instanceof OvhHttpError ? "Chưa thực hiện được thao tác trên máy" : "Chưa thực hiện được thao tác trên máy";
    return { ok: false as const, status: 502, error: message };
  }
}

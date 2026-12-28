import { prisma } from "@/lib/db";
import { OvhHttpError, ovhRecoveryCall, type OvhCredentials } from "@/server/cloudops/ovh-client";

export type OvhTaskState = "done" | "failed" | "running" | "gone" | "unknown";

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

export function ovhTaskId(value: unknown) {
  const id = asRecord(value)?.id;
  const text = typeof id === "number" ? String(id) : typeof id === "string" ? id.trim() : "";
  return /^[0-9]{1,20}$/.test(text) ? text : "";
}

export function ovhTaskState(value: unknown): OvhTaskState {
  const state = String(asRecord(value)?.state ?? "").toLowerCase();
  if (state === "done" || state === "success") return "done";
  if (state === "error" || state === "cancelled") return "failed";
  if (["todo", "doing", "blocked", "paused", "waitingack", "init", "pending", "running"].includes(state)) return "running";
  return "unknown";
}

/** Remembers the OVHcloud task returned by a command. */
export async function rememberOvhTask(operationId: string, response: unknown) {
  const id = ovhTaskId(response);
  if (!id) return "";
  await prisma.cloudOperation.update({ where: { id: operationId }, data: { providerReference: `task:${id}` } });
  return id;
}

export function storedOvhTask(reference: string | null | undefined) {
  const match = /^task:([0-9]{1,20})$/.exec(reference ?? "");
  return match?.[1] ?? "";
}

export async function readOvhTask(credentials: OvhCredentials, serviceName: string, taskId: string): Promise<OvhTaskState> {
  try {
    return ovhTaskState(await ovhRecoveryCall(credentials, "GET", `/vps/${serviceName}/tasks/${taskId}`));
  } catch (error) {
    // OVHcloud drops finished tasks from the list.
    if (error instanceof OvhHttpError && error.status === 404) return "gone";
    return "unknown";
  }
}

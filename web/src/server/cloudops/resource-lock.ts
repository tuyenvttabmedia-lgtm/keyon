import type { CloudOperation, CloudOperationType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import type { CloudOperationInput } from "@/server/cloudops/operations";

export const CLOUDOPS_RESOURCE_MUTATIONS: CloudOperationType[] = [
  "START",
  "STOP",
  "REBOOT",
  "SNAPSHOT_CREATE",
  "SNAPSHOT_REVERT",
  "SNAPSHOT_DELETE",
  "BACKUP_RESTORE",
  "REINSTALL",
  "PASSWORD_RESET",
  "EXPIRE_STOP",
  "CONSOLE",
];

export function cloudOpsIdempotencyKey(prefix: string, fallback: string, supplied?: string | null) {
  const key = supplied?.trim() ?? "";
  if (/^[A-Za-z0-9._:-]{8,120}$/.test(key)) return `${prefix}:${key}`;
  return `${prefix}:${fallback}`;
}

export async function findConflictingCloudOperation(cloudServiceId: string) {
  return prisma.cloudOperation.findFirst({
    where: {
      cloudServiceId,
      type: { in: CLOUDOPS_RESOURCE_MUTATIONS },
      status: { in: ["PENDING", "RUNNING", "UNKNOWN"] },
    },
    orderBy: { createdAt: "desc" },
  });
}

async function beginOnTx(tx: Prisma.TransactionClient, input: CloudOperationInput): Promise<CloudOperation> {
  const existing = await tx.cloudOperation.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
  });
  if (existing) {
    if (existing.status === "SUCCEEDED") return existing;
    if (existing.status === "UNKNOWN" || existing.status === "RUNNING" || existing.status === "PENDING") {
      return existing;
    }
    return tx.cloudOperation.update({
      where: { id: existing.id },
      data: {
        status: "RUNNING",
        attemptCount: { increment: 1 },
        safeErrorCode: null,
        safeErrorMessage: null,
        retryEligible: false,
        startedAt: new Date(),
        finishedAt: null,
        actorId: input.actorId ?? existing.actorId,
        actorSource: input.actorSource,
        providerReference: existing.providerReference?.startsWith("task:") ? (input.providerReference ?? null) : undefined,
      },
    });
  }

  return tx.cloudOperation.create({
    data: {
      type: input.type,
      status: "RUNNING",
      idempotencyKey: input.idempotencyKey,
      actorId: input.actorId ?? null,
      actorSource: input.actorSource,
      cloudServiceId: input.cloudServiceId ?? null,
      cloudResourceId: input.cloudResourceId ?? null,
      orderId: input.orderId ?? null,
      orderItemId: input.orderItemId ?? null,
      fulfillmentJobId: input.fulfillmentJobId ?? null,
      providerResourceId: input.providerResourceId ?? null,
      providerReference: input.providerReference ?? null,
      startedAt: new Date(),
    },
  });
}

export async function beginLockedCloudOperation(input: CloudOperationInput) {
  const lockKey = input.cloudResourceId || input.cloudServiceId || input.idempotencyKey;
  return prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`;
      if (input.cloudServiceId) {
        const same = await tx.cloudOperation.findUnique({
          where: { idempotencyKey: input.idempotencyKey },
        });
        if (same && (same.status === "SUCCEEDED" || same.status === "UNKNOWN" || same.status === "RUNNING" || same.status === "PENDING")) {
          return { blocked: null, operation: same, replay: true };
        }
        const open = await tx.cloudOperation.findFirst({
          where: {
            cloudServiceId: input.cloudServiceId,
            type: { in: CLOUDOPS_RESOURCE_MUTATIONS },
            status: { in: ["PENDING", "RUNNING", "UNKNOWN"] },
          },
          orderBy: { createdAt: "desc" },
        });
        if (open) return { blocked: open, operation: null, replay: false };
      }
      const operation = await beginOnTx(tx, input);
      return { blocked: null, operation, replay: false };
    },
    { timeout: 20_000 },
  );
}

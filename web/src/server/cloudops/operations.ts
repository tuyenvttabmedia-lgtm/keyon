import type { CloudOperationStatus, CloudOperationType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { openCloudOpsAlert, resolveCloudOpsAlerts } from "@/server/cloudops/alerts";

const OPEN_STATUSES: CloudOperationStatus[] = ["PENDING", "RUNNING", "UNKNOWN"];

function clip(text: string | null | undefined) {
  if (!text) return null;
  return text.replace(/\s+/g, " ").trim().slice(0, 240);
}

export type CloudOperationInput = {
  type: CloudOperationType;
  idempotencyKey: string;
  actorId?: string | null;
  actorSource: "ADMIN" | "CUSTOMER" | "WORKER" | "SYSTEM";
  cloudServiceId?: string | null;
  cloudResourceId?: string | null;
  orderId?: string | null;
  orderItemId?: string | null;
  fulfillmentJobId?: string | null;
  providerResourceId?: string | null;
  providerReference?: string | null;
};

export async function findOpenCloudOperation(input: {
  cloudServiceId?: string | null;
  orderItemId?: string | null;
  types?: CloudOperationType[];
}) {
  return prisma.cloudOperation.findFirst({
    where: {
      status: { in: OPEN_STATUSES },
      ...(input.cloudServiceId ? { cloudServiceId: input.cloudServiceId } : {}),
      ...(input.orderItemId ? { orderItemId: input.orderItemId } : {}),
      ...(input.types ? { type: { in: input.types } } : {}),
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function beginCloudOperation(input: CloudOperationInput) {
  const existing = await prisma.cloudOperation.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
  });
  if (existing) {
    if (existing.status === "SUCCEEDED") return existing;
    if (existing.status === "UNKNOWN" || existing.status === "RUNNING" || existing.status === "PENDING") {
      return existing;
    }
    return prisma.cloudOperation.update({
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

  return prisma.cloudOperation.create({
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

export async function finishCloudOperation(
  id: string,
  data: {
    status: Extract<CloudOperationStatus, "SUCCEEDED" | "FAILED" | "UNKNOWN" | "CANCELLED">;
    providerReference?: string | null;
    providerResourceId?: string | null;
    safeErrorCode?: string | null;
    safeErrorMessage?: string | null;
    reconciliationNote?: string | null;
    retryEligible?: boolean;
  },
) {
  const row = await prisma.cloudOperation.update({
    where: { id },
    data: {
      status: data.status,
      providerReference: data.providerReference ?? undefined,
      providerResourceId: data.providerResourceId ?? undefined,
      safeErrorCode: clip(data.safeErrorCode),
      safeErrorMessage: clip(data.safeErrorMessage),
      reconciliationNote: clip(data.reconciliationNote),
      retryEligible: data.retryEligible ?? data.status === "FAILED",
      finishedAt: data.status === "UNKNOWN" ? null : new Date(),
    },
  });

  if (data.status === "UNKNOWN") {
    await openCloudOpsAlert({
      level: "warn",
      code: "OPERATION_UNKNOWN",
      message: `${row.type} chưa xác định kết quả. Cần đối soát trước khi gửi lại.`,
      correlationId: row.id,
      operationId: row.id,
      cloudServiceId: row.cloudServiceId,
    });
  } else if (data.status === "FAILED") {
    await openCloudOpsAlert({
      level: "error",
      code: "OPERATION_FAILED",
      message: data.safeErrorMessage || `${row.type} thất bại`,
      correlationId: row.id,
      operationId: row.id,
      cloudServiceId: row.cloudServiceId,
    });
  } else if (data.status === "SUCCEEDED") {
    await resolveCloudOpsAlerts(row.id);
  }
  return row;
}

export async function listCloudOperations(where: Prisma.CloudOperationWhereInput, take = 100) {
  return prisma.cloudOperation.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take,
  });
}

export function cloudOperationBlocksRetry(status: CloudOperationStatus) {
  return status === "PENDING" || status === "RUNNING" || status === "UNKNOWN";
}

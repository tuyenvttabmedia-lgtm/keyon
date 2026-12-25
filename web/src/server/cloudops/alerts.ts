import { prisma } from "@/lib/db";
import { fireAlert } from "@/server/monitoring/alerts";

function clip(text: string) {
  return text.replace(/\s+/g, " ").trim().slice(0, 240);
}

export async function openCloudOpsAlert(input: {
  level?: "info" | "warn" | "error";
  code: string;
  message: string;
  correlationId: string;
  operationId?: string | null;
  cloudServiceId?: string | null;
}) {
  const message = clip(input.message);
  const existing = await prisma.cloudOpsAlert.findFirst({
    where: {
      code: input.code,
      correlationId: input.correlationId,
      status: { in: ["OPEN", "ACKNOWLEDGED"] },
    },
    select: { id: true },
  });
  if (existing) return existing.id;

  const row = await prisma.cloudOpsAlert.create({
    data: {
      level: input.level ?? "warn",
      code: input.code,
      message,
      correlationId: input.correlationId,
      operationId: input.operationId ?? null,
      cloudServiceId: input.cloudServiceId ?? null,
    },
  });
  fireAlert({
    level: input.level ?? "warn",
    source: "cloudops",
    message: `${input.code}: ${message}`,
  });
  return row.id;
}

export async function resolveCloudOpsAlerts(correlationId: string) {
  await prisma.cloudOpsAlert.updateMany({
    where: { correlationId, status: { in: ["OPEN", "ACKNOWLEDGED"] } },
    data: { status: "RESOLVED", resolvedAt: new Date() },
  });
}

export async function acknowledgeCloudOpsAlert(id: string, actorId: string) {
  const row = await prisma.cloudOpsAlert.findUnique({ where: { id } });
  if (!row || row.status === "RESOLVED") return null;
  return prisma.cloudOpsAlert.update({
    where: { id },
    data: {
      status: "ACKNOWLEDGED",
      acknowledgedAt: new Date(),
      acknowledgedBy: actorId,
    },
  });
}

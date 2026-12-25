import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";

export async function nextOrderCode(): Promise<string> {
  const rows = await prisma.$queryRaw<Array<{ n: bigint | number }>>`
    SELECT nextval('"Order_code_seq"') AS n
  `;
  const n = Number(rows[0]?.n ?? 0);
  if (!Number.isInteger(n) || n < 1) {
    throw new Error("Không tạo được mã đơn");
  }
  return `KO${String(n).padStart(6, "0")}`;
}

export async function audit(
  action: string,
  entityType: string,
  entityId?: string,
  actorId?: string | null,
  meta?: Prisma.InputJsonValue,
) {
  await prisma.auditLog.create({
    data: {
      action,
      entityType,
      entityId,
      actorId: actorId ?? undefined,
      meta,
    },
  });
}

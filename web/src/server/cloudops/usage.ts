import type { CloudUsageMeter } from "@prisma/client";
import { prisma } from "@/lib/db";
import { readLatestCloudFx } from "@/server/cloudops/fx";

export type CloudUsageImportRow = {
  cloudServiceId: string;
  cloudResourceId?: string | null;
  source: string;
  providerResourceId: string;
  meter: CloudUsageMeter;
  quantity: number;
  unit: string;
  periodStart: Date;
  periodEnd: Date;
  unitCostCents?: number | null;
  currency?: string | null;
  providerInvoiceRef?: string | null;
};

export function cloudUsageDedupeKey(row: CloudUsageImportRow) {
  return [
    row.cloudServiceId,
    row.providerResourceId,
    row.meter,
    row.periodStart.toISOString(),
    row.periodEnd.toISOString(),
    row.source,
  ].join("|");
}

export function cloudUsageMayChargeCustomer() {
  return false;
}

export async function importCloudUsageRecords(rows: CloudUsageImportRow[]) {
  const fx = await readLatestCloudFx();
  let inserted = 0;
  let skipped = 0;
  for (const row of rows) {
    if (!row.source.trim() || row.source === "MOCK") {
      skipped += 1;
      continue;
    }
    if (!(row.quantity >= 0) || row.periodEnd.getTime() <= row.periodStart.getTime()) {
      skipped += 1;
      continue;
    }
    const dedupeKey = cloudUsageDedupeKey(row);
    const existing = await prisma.cloudUsageRecord.findUnique({ where: { dedupeKey } });
    if (existing) {
      skipped += 1;
      continue;
    }
    await prisma.cloudUsageRecord.create({
      data: {
        cloudServiceId: row.cloudServiceId,
        cloudResourceId: row.cloudResourceId ?? null,
        source: row.source.trim(),
        providerResourceId: row.providerResourceId,
        meter: row.meter,
        quantity: row.quantity,
        unit: row.unit,
        periodStart: row.periodStart,
        periodEnd: row.periodEnd,
        unitCostCents: row.unitCostCents ?? null,
        currency: row.currency ?? null,
        fxRateVnd: fx.snapshot?.rateVnd ?? null,
        fxCapturedAt: fx.snapshot?.capturedAt ?? null,
        providerInvoiceRef: row.providerInvoiceRef ?? null,
        reconcileStatus: "IMPORTED",
        dedupeKey,
      },
    });
    inserted += 1;
  }
  return { inserted, skipped, charged: false };
}

export async function reconcileCloudUsageWithInvoice(input: {
  dedupeKey: string;
  providerInvoiceRef: string;
  matched: boolean;
}) {
  const row = await prisma.cloudUsageRecord.findUnique({ where: { dedupeKey: input.dedupeKey } });
  if (!row) return null;
  return prisma.cloudUsageRecord.update({
    where: { id: row.id },
    data: {
      providerInvoiceRef: input.providerInvoiceRef,
      reconcileStatus: input.matched ? "RECONCILED" : "MISMATCH",
    },
  });
}

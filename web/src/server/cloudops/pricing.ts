import { prisma } from "@/lib/db";
import { CLOUDOPS_PILOT_OS, isCloudOpsPilotSku } from "@/lib/cloudops-pilot";
import { estimateCostVnd, readLatestCloudFx } from "@/server/cloudops/fx";
import { cloudOpsVnCostWithVatVnd } from "@/lib/cloudops-vn";
import { CLOUDOPS_ORDER_SKUS } from "@/lib/cloudops-order";
import { CLOUDOPS_OVH_ACCOUNT_ID } from "@/lib/cloudops-providers";

export function cloudOpsDurationForSku(sku: string) {
  if (sku.endsWith("-1Y")) return "P1Y";
  if (sku.endsWith("-6M")) return "P6M";
  return "P1M";
}

export async function readCloudBackupFee(sku: string) {
  const row = await prisma.cloudBackupFee.findUnique({ where: { sku } });
  if (!row || row.status !== "RECORDED" || row.amountCents == null) {
    return {
      status: "UNKNOWN" as const,
      amountCents: null,
      currency: row?.currency ?? null,
      source: row?.source ?? null,
      capturedAt: row?.capturedAt ?? null,
      note: row?.note ?? "Phí Backup Standard chưa có nguồn xác minh.",
    };
  }
  return {
    status: "RECORDED" as const,
    amountCents: row.amountCents,
    currency: row.currency,
    source: row.source,
    capturedAt: row.capturedAt,
    note: row.note,
  };
}

export async function recordCloudCostSnapshot(input: {
  sku: string;
  salePriceVnd: number;
  providerCurrency?: string | null;
  providerAmountCents?: number | null;
  cloudServiceId?: string | null;
  orderItemId?: string | null;
  note?: string | null;
}) {
  if ((input.providerCurrency ?? "").toUpperCase() === "VND") {
    const chargeVnd = input.providerAmountCents == null ? null : Math.ceil(input.providerAmountCents / 100);
    return prisma.cloudCostSnapshot.create({
      data: {
        sku: input.sku,
        cloudServiceId: input.cloudServiceId ?? null,
        orderItemId: input.orderItemId ?? null,
        providerCurrency: "VND",
        providerAmountCents: input.providerAmountCents ?? null,
        estimatedCostVnd: chargeVnd == null ? null : cloudOpsVnCostWithVatVnd(chargeVnd),
        salePriceVnd: input.salePriceVnd,
        backupFeeStatus: "NOT_APPLICABLE",
        marginComplete: chargeVnd != null,
        note:
          input.note ??
          (chargeVnd == null ? "Chưa có giá vốn VND từ nhà cung cấp." : "Giá vốn VND đã gồm VAT nạp ví."),
      },
    });
  }
  const [fx, backup] = await Promise.all([readLatestCloudFx(), readCloudBackupFee(input.sku)]);
  const providerCostVnd =
    input.providerAmountCents != null && fx.snapshot
      ? estimateCostVnd(input.providerAmountCents, fx.snapshot.rateVnd)
      : null;
  const backupCostVnd =
    backup.status === "RECORDED" && backup.amountCents != null && fx.snapshot && backup.currency === "USD"
      ? estimateCostVnd(backup.amountCents, fx.snapshot.rateVnd)
      : null;
  const estimatedCostVnd =
    providerCostVnd == null ? null : providerCostVnd + (backupCostVnd ?? 0);
  const marginComplete = providerCostVnd != null && backup.status === "RECORDED" && !fx.stale;

  return prisma.cloudCostSnapshot.create({
    data: {
      sku: input.sku,
      cloudServiceId: input.cloudServiceId ?? null,
      orderItemId: input.orderItemId ?? null,
      providerCurrency: input.providerCurrency ?? null,
      providerAmountCents: input.providerAmountCents ?? null,
      fxRateVnd: fx.snapshot?.rateVnd ?? null,
      fxCapturedAt: fx.snapshot?.capturedAt ?? null,
      fxSource: fx.snapshot?.source ?? null,
      estimatedCostVnd,
      salePriceVnd: input.salePriceVnd,
      backupFeeStatus: backup.status,
      marginComplete,
      note:
        input.note ??
        (marginComplete
          ? "Margin đã gồm phí backup đã ghi."
          : "Margin chưa đầy đủ vì thiếu phí backup, tỷ giá cũ, hoặc giá catalog."),
    },
  });
}

export async function refreshCloudCostSnapshotsFromCatalog() {
  const [mappings, catalog, variants] = await Promise.all([
    prisma.cloudPlanMapping.findMany({ where: { providerAccountId: CLOUDOPS_OVH_ACCOUNT_ID } }),
    prisma.cloudCatalogPlan.findMany(),
    prisma.productVariant.findMany({
      where: { sku: { in: [...CLOUDOPS_ORDER_SKUS] } },
      select: { sku: true, priceVnd: true },
    }),
  ]);
  let written = 0;
  for (const mapping of mappings) {
    const variant = variants.find((row) => row.sku === mapping.sku);
    if (!variant) continue;
    const duration = cloudOpsDurationForSku(mapping.sku);
    const plan = catalog.find(
      (row) =>
        row.providerAccountId === mapping.providerAccountId &&
        row.planCode === mapping.planCode &&
        row.datacenter === mapping.datacenter &&
        row.duration === duration,
    );
    await recordCloudCostSnapshot({
      sku: mapping.sku,
      salePriceVnd: variant.priceVnd,
      providerCurrency: plan?.currency ?? null,
      providerAmountCents: plan?.amountCents ?? null,
      note: plan?.amountCents == null ? "Chưa có giá catalog provider cho SKU này." : "Snapshot từ catalog provider và tỷ giá đã lưu.",
    });
    written += 1;
  }
  return { written };
}

export function mappingOsImages(value: unknown) {
  if (!Array.isArray(value)) return [...CLOUDOPS_PILOT_OS];
  const images = value.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
  return images.length > 0 ? images : [...CLOUDOPS_PILOT_OS];
}

export async function updateCloudPlanMapping(input: {
  sku: string;
  planCode: string;
  datacenter: string;
  durationMonths: number;
  osImages: string[];
}) {
  if (!isCloudOpsPilotSku(input.sku)) {
    throw new Error("SKU này chưa nằm trong catalog CloudOps đang bán");
  }
  if (!/^[a-z0-9-]{3,80}$/.test(input.planCode)) throw new Error("Plan provider không hợp lệ");
  if (!/^[A-Z0-9]{2,8}$/.test(input.datacenter)) throw new Error("Region không hợp lệ");
  if (![1, 6, 12].includes(input.durationMonths)) throw new Error("Kỳ hạn không hợp lệ");
  const osImages = input.osImages.map((item) => item.trim()).filter(Boolean);
  if (osImages.length === 0) throw new Error("Cần ít nhất một hệ điều hành");
  return prisma.cloudPlanMapping.update({
    where: { sku: input.sku },
    data: {
      planCode: input.planCode,
      datacenter: input.datacenter,
      durationMonths: input.durationMonths,
      osImages,
    },
  });
}

export async function setCloudPlanMappingEnabled(sku: string, enabled: boolean) {
  const row = await prisma.cloudPlanMapping.findUnique({ where: { sku } });
  if (!row) throw new Error("Chưa có mapping cho SKU này");
  return prisma.cloudPlanMapping.update({
    where: { sku },
    data: { enabled },
  });
}

export async function recordVerifiedBackupFee(input: {
  sku: string;
  amountCents: number;
  currency: string;
  source: string;
  note?: string;
}) {
  if (!isCloudOpsPilotSku(input.sku)) throw new Error("SKU không hợp lệ");
  if (!Number.isInteger(input.amountCents) || input.amountCents < 0) throw new Error("Phí backup không hợp lệ");
  if (!input.source.trim()) throw new Error("Cần ghi nguồn phí backup");
  return prisma.cloudBackupFee.upsert({
    where: { sku: input.sku },
    create: {
      sku: input.sku,
      status: "RECORDED",
      amountCents: input.amountCents,
      currency: input.currency.trim().toUpperCase(),
      source: input.source.trim(),
      capturedAt: new Date(),
      note: input.note?.trim() || null,
    },
    update: {
      status: "RECORDED",
      amountCents: input.amountCents,
      currency: input.currency.trim().toUpperCase(),
      source: input.source.trim(),
      capturedAt: new Date(),
      note: input.note?.trim() || null,
    },
  });
}

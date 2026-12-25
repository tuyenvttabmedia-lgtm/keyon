import { NextResponse } from "next/server";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { AppError, toErrorResponse } from "@/lib/errors";
import { requireStaffSession } from "@/server/auth/require-staff";
import {
  recordVerifiedBackupFee,
  refreshCloudCostSnapshotsFromCatalog,
  updateCloudPlanMapping,
} from "@/server/cloudops/pricing";
import { refreshCloudFxSnapshot } from "@/server/cloudops/fx";

const mappingSchema = z.object({
  kind: z.literal("mapping"),
  sku: z.string().min(1),
  planCode: z.string().min(1),
  datacenter: z.string().min(1),
  durationMonths: z.number().int(),
  osImages: z.array(z.string().min(1)).min(1),
});

const backupSchema = z.object({
  kind: z.literal("backup"),
  sku: z.string().min(1),
  amountCents: z.number().int().nonnegative(),
  currency: z.string().min(3).max(3),
  source: z.string().min(3),
  note: z.string().max(180).optional(),
  confirm: z.literal(true),
});

const refreshSchema = z.object({
  kind: z.literal("refresh-cost"),
});

export async function POST(req: Request) {
  try {
    const session = await requireStaffSession({ capability: "fulfillment" });
    const body = z.union([mappingSchema, backupSchema, refreshSchema]).parse(await req.json());
    if (body.kind === "mapping") {
      const row = await updateCloudPlanMapping(body);
      await audit("cloudops.mapping_update", "CloudPlanMapping", row.id, session.id, {
        sku: row.sku,
        planCode: row.planCode,
        datacenter: row.datacenter,
        durationMonths: row.durationMonths,
      });
      return NextResponse.json({ ok: true });
    }
    if (body.kind === "backup") {
      const row = await recordVerifiedBackupFee(body);
      await audit("cloudops.backup_fee_record", "CloudBackupFee", row.id, session.id, {
        sku: row.sku,
        amountCents: row.amountCents,
        source: row.source,
      });
      return NextResponse.json({ ok: true });
    }
    const fx = await refreshCloudFxSnapshot();
    const costs = await refreshCloudCostSnapshotsFromCatalog();
    await audit("cloudops.cost_refresh", "CloudCostSnapshot", "catalog", session.id, {
      written: costs.written,
      fxStale: fx.stale,
    });
    return NextResponse.json({
      ok: true,
      written: costs.written,
      fx: fx.provider,
      note: "Đã ghi lại giá vốn từ catalog và tỷ giá đã lưu. Giá bán không đổi.",
    });
  } catch (error) {
    if (error instanceof Error && !(error instanceof AppError) && !("issues" in error)) {
      return toErrorResponse(new AppError(error.message, 400, "CLOUDOPS_PRICING_INVALID"));
    }
    return toErrorResponse(error);
  }
}

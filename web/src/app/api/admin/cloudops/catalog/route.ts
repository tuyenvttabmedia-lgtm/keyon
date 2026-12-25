import { NextResponse } from "next/server";
import { audit } from "@/lib/audit";
import { toErrorResponse } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";
import { requireStaffSession } from "@/server/auth/require-staff";
import { syncCloudOpsCatalog } from "@/server/cloudops/catalog";
import { beginCloudOperation, finishCloudOperation } from "@/server/cloudops/operations";

export async function POST() {
  try {
    const session = await requireStaffSession({ capability: "fulfillment" });
    const limited = await rateLimit(`cloudops-catalog:${session.id}`, 5);
    if (!limited.ok) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }
    const operation = await beginCloudOperation({
      type: "CATALOG_SYNC",
      idempotencyKey: `cloudops-catalog:${session.id}:${Date.now()}`,
      actorId: session.id,
      actorSource: "ADMIN",
    });
    const result = await syncCloudOpsCatalog();
    await finishCloudOperation(operation.id, {
      status: result.ok ? "SUCCEEDED" : "FAILED",
      reconciliationNote: result.note,
      safeErrorMessage: result.ok ? null : result.note,
      retryEligible: !result.ok,
    });
    await audit("cloudops.catalog_sync", "CloudProviderAccount", "cloudops-ovh-we", session.id, {
      ok: result.ok,
      plans: result.plans,
    });
    return NextResponse.json(result);
  } catch (error) {
    return toErrorResponse(error);
  }
}

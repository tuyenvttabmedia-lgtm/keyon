import { NextResponse } from "next/server";
import { audit } from "@/lib/audit";
import { toErrorResponse } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";
import { requireStaffSession } from "@/server/auth/require-staff";
import { backfillCloudOpsHandoffs } from "@/server/cloudops/handoff";
import { beginCloudOperation, finishCloudOperation } from "@/server/cloudops/operations";

export async function POST() {
  try {
    const session = await requireStaffSession({ capability: "fulfillment" });
    const limited = await rateLimit(`cloudops-backfill:${session.id}`, 5);
    if (!limited.ok) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }
    const operation = await beginCloudOperation({
      type: "HANDOFF_BACKFILL",
      idempotencyKey: `cloudops-backfill:${session.id}:${Date.now()}`,
      actorId: session.id,
      actorSource: "ADMIN",
    });
    await backfillCloudOpsHandoffs();
    await finishCloudOperation(operation.id, { status: "SUCCEEDED" });
    await audit("cloudops.handoff_backfill", "CloudOperation", operation.id, session.id, {
      operationId: operation.id,
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}

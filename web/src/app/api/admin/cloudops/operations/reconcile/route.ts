import { NextResponse } from "next/server";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { toErrorResponse } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";
import { requireStaffSession } from "@/server/auth/require-staff";
import { reconcileAdminCloudOperation } from "@/server/cloudops/admin-reconcile";

const schema = z.object({
  id: z.string().min(1),
  confirm: z.literal(true),
});

export async function POST(req: Request) {
  try {
    const session = await requireStaffSession({ capability: "fulfillment" });
    const limited = await rateLimit(`cloudops-reconcile:${session.id}`, 20);
    if (!limited.ok) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }
    const body = schema.parse(await req.json());
    const row = await reconcileAdminCloudOperation(body.id);
    await audit("cloudops.operation_reconcile", "CloudOperation", row.id, session.id, {
      status: row.status,
      type: row.type,
    });
    return NextResponse.json({
      id: row.id,
      status: row.status,
      reconciliationNote: row.reconciliationNote,
      retryEligible: row.retryEligible,
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}

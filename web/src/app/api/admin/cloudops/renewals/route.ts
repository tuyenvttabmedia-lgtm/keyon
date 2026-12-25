import { NextResponse } from "next/server";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { toErrorResponse } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";
import { requireStaffSession } from "@/server/auth/require-staff";
import { reconcileAdminCloudRenewal, retryFailedCloudRenewal } from "@/server/cloudops/renewal";

const schema = z.object({
  id: z.string().min(1),
  action: z.enum(["reconcile", "retry"]),
  confirm: z.literal(true),
});

export async function POST(req: Request) {
  try {
    const session = await requireStaffSession({ capability: "fulfillment" });
    const limited = await rateLimit(`cloudops-renewal-admin:${session.id}`, 20);
    if (!limited.ok) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }
    const body = schema.parse(await req.json());
    const row =
      body.action === "reconcile"
        ? await reconcileAdminCloudRenewal(body.id)
        : await retryFailedCloudRenewal(body.id);
    await audit("cloudops.renewal_admin", "CloudRenewal", row.id, session.id, {
      action: body.action,
      status: row.status,
    });
    return NextResponse.json({ id: row.id, status: row.status, errorNote: row.errorNote });
  } catch (error) {
    return toErrorResponse(error);
  }
}

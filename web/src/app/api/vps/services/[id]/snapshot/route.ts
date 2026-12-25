import { NextResponse } from "next/server";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { rateLimit } from "@/lib/rate-limit";
import { readPortalSession } from "@/server/cloudops/portal-session";
import { runCustomerCloudSnapshot } from "@/server/cloudops/recovery";
import { portalCustomerActionError } from "@/lib/portal-copy";

const schema = z.object({
  action: z.enum(["create", "revert", "delete"]),
  confirm: z.boolean().optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await readPortalSession();
  if (!session) {
    return NextResponse.json({ error: portalCustomerActionError("Unauthorized") }, { status: 401 });
  }
  const limited = await rateLimit(`cloudops-snapshot:${session.id}`, 10);
  if (!limited.ok) {
    return NextResponse.json({ error: portalCustomerActionError("Too many requests") }, { status: 429 });
  }
  const parsed = schema.safeParse(await req.json());
  if (!parsed.success || parsed.data.confirm !== true) {
    return NextResponse.json({ error: "Xác nhận thao tác trước khi tiếp tục." }, { status: 400 });
  }
  const { id } = await context.params;
  const result = await runCustomerCloudSnapshot({
    actor: { id: session.id, email: session.email },
    serviceId: id,
    action: parsed.data.action,
    confirm: parsed.data.confirm === true,
    idempotencyKey: req.headers.get("idempotency-key"),
  });
  if (!result.ok) {
    return NextResponse.json({ error: portalCustomerActionError(result.error) }, { status: result.status });
  }
  await audit("cloudops.portal_snapshot", "CloudService", id, session.id, {
    action: parsed.data.action,
  });
  return NextResponse.json({ ok: true });
}

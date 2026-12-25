import { NextResponse } from "next/server";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { rateLimit } from "@/lib/rate-limit";
import { readPortalSession } from "@/server/cloudops/portal-session";
import { isCloudOpsPowerAction, runCustomerCloudPower } from "@/server/cloudops/power";
import { portalCustomerActionError } from "@/lib/portal-copy";

const schema = z.object({
  action: z.string().min(1),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await readPortalSession();
  if (!session) {
    return NextResponse.json({ error: portalCustomerActionError("Unauthorized") }, { status: 401 });
  }
  const limited = await rateLimit(`cloudops-power:${session.id}`, 20);
  if (!limited.ok) {
    return NextResponse.json({ error: portalCustomerActionError("Too many requests") }, { status: 429 });
  }
  const parsed = schema.safeParse(await req.json());
  const action = parsed.success ? parsed.data.action : "";
  if (!parsed.success || !isCloudOpsPowerAction(action)) {
    return NextResponse.json({ error: "Thao tác không hợp lệ" }, { status: 400 });
  }
  const { id } = await context.params;
  const result = await runCustomerCloudPower({
    actor: { id: session.id, email: session.email },
    serviceId: id,
    action,
    idempotencyKey: req.headers.get("idempotency-key"),
  });
  if (!result.ok) {
    return NextResponse.json({ error: portalCustomerActionError(result.error) }, { status: result.status });
  }
  await audit("cloudops.portal_power", "CloudService", id, session.id, {
    action,
    state: result.state,
  });
  return NextResponse.json({ ok: true, state: result.state });
}

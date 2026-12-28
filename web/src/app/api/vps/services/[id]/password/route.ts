import { NextResponse } from "next/server";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { portalCustomerActionError } from "@/lib/portal-copy";
import { rateLimit } from "@/lib/rate-limit";
import { runCloudNestPasswordReset } from "@/server/cloudops/cloudnest/lifecycle";
import { readPortalSession } from "@/server/cloudops/portal-session";

const schema = z.object({ confirm: z.literal(true) });

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const session = await readPortalSession();
  if (!session) return NextResponse.json({ error: portalCustomerActionError("Unauthorized") }, { status: 401 });
  const limited = await rateLimit(`cloudops-password:${session.id}`, 5);
  if (!limited.ok) return NextResponse.json({ error: portalCustomerActionError("Too many requests") }, { status: 429 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Xác nhận thao tác trước khi tiếp tục." }, { status: 400 });
  const { id } = await context.params;
  const result = await runCloudNestPasswordReset({ id: session.id, email: session.email }, id, req.headers.get("idempotency-key"));
  if (!result.ok) return NextResponse.json({ error: portalCustomerActionError(result.error) }, { status: result.status });
  await audit("cloudops.portal_password_reset", "CloudService", id, session.id, { requested: true });
  return NextResponse.json({ ok: true });
}

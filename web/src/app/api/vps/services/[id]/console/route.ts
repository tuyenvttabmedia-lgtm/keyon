import { NextResponse } from "next/server";
import { audit } from "@/lib/audit";
import { rateLimit } from "@/lib/rate-limit";
import { readPortalSession } from "@/server/cloudops/portal-session";
import { openCustomerCloudConsole } from "@/server/cloudops/recovery";
import { portalCustomerActionError } from "@/lib/portal-copy";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await readPortalSession();
  if (!session) {
    return NextResponse.json({ error: portalCustomerActionError("Unauthorized") }, { status: 401 });
  }
  const limited = await rateLimit(`cloudops-console:${session.id}`, 10);
  if (!limited.ok) {
    return NextResponse.json({ error: portalCustomerActionError("Too many requests") }, { status: 429 });
  }
  const { id } = await context.params;
  const result = await openCustomerCloudConsole({ id: session.id, email: session.email }, id);
  if (!result.ok) {
    return NextResponse.json({ error: portalCustomerActionError(result.error) }, { status: result.status });
  }
  await audit("cloudops.portal_console", "CloudService", id, session.id, { opened: true });
  return NextResponse.json({ url: result.url });
}

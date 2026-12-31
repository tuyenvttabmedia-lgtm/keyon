import { NextResponse } from "next/server";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { portalCustomerActionError } from "@/lib/portal-copy";
import { rateLimit } from "@/lib/rate-limit";
import { cloudOpsConsoleRelayUrl } from "@/lib/cloudops-console-relay";
import { openCloudNestConsole, touchCloudNestConsole } from "@/server/cloudops/cloudnest/lifecycle";
import { readPortalSession } from "@/server/cloudops/portal-session";

const leaseSchema = z.object({ lease: z.string().uuid(), close: z.boolean().optional() });
const noStore = { "Cache-Control": "no-store" };

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const session = await readPortalSession();
  if (!session) return NextResponse.json({ error: portalCustomerActionError("Unauthorized") }, { status: 401 });
  const limited = await rateLimit(`cloudops-console:${session.id}`, 6);
  if (!limited.ok) return NextResponse.json({ error: portalCustomerActionError("Too many requests") }, { status: 429 });
  const relay = cloudOpsConsoleRelayUrl(req);
  if (!relay) return NextResponse.json({ error: "Chưa mở được console" }, { status: 400 });
  const { id } = await context.params;
  const result = await openCloudNestConsole({ id: session.id, email: session.email }, id);
  if (!result.ok) return NextResponse.json({ error: portalCustomerActionError(result.error) }, { status: result.status });
  await audit("cloudops.portal_console", "CloudService", id, session.id, { opened: true });
  return NextResponse.json(
    { lease: result.lease, wsUrl: relay, wsProtocol: result.wsProtocol, expiresInSec: result.expiresInSec },
    { headers: noStore },
  );
}

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  const session = await readPortalSession();
  if (!session) return NextResponse.json({ error: portalCustomerActionError("Unauthorized") }, { status: 401 });
  const limited = await rateLimit(`cloudops-console-lease:${session.id}`, 30);
  if (!limited.ok) return NextResponse.json({ error: portalCustomerActionError("Too many requests") }, { status: 429 });
  const parsed = leaseSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Phiên console không hợp lệ" }, { status: 400 });
  const { id } = await context.params;
  const alive = await touchCloudNestConsole({ id: session.id, email: session.email }, id, parsed.data.lease, parsed.data.close === true);
  return NextResponse.json({ alive }, { headers: noStore });
}

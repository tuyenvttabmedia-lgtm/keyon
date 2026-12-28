import { NextResponse } from "next/server";
import { portalCustomerActionError } from "@/lib/portal-copy";
import { rateLimit } from "@/lib/rate-limit";
import { readCloudNestMetrics } from "@/server/cloudops/cloudnest/lifecycle";
import { readPortalSession } from "@/server/cloudops/portal-session";

export const dynamic = "force-dynamic";

export async function GET(req: Request, context: { params: Promise<{ id: string }> }) {
  const session = await readPortalSession();
  if (!session) return NextResponse.json({ error: portalCustomerActionError("Unauthorized") }, { status: 401 });
  const limited = await rateLimit(`cloudops-metrics:${session.id}`, 30);
  if (!limited.ok) return NextResponse.json({ error: portalCustomerActionError("Too many requests") }, { status: 429 });
  const range = new URL(req.url).searchParams.get("range") ?? "1h";
  if (range !== "1h" && range !== "24h" && range !== "7d") return NextResponse.json({ error: "Khoảng thời gian không hợp lệ" }, { status: 400 });
  const { id } = await context.params;
  const result = await readCloudNestMetrics({ id: session.id, email: session.email }, id, range);
  if (!result.ok) return NextResponse.json({ error: portalCustomerActionError(result.error) }, { status: result.status });
  return NextResponse.json(result.metrics, { headers: { "Cache-Control": "no-store" } });
}

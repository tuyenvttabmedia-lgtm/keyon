import { NextResponse } from "next/server";
import { receiveCloudNestWebhook } from "@/server/cloudops/cloudnest/sync";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const length = Number(req.headers.get("content-length") ?? 0);
  if (length > 64_000) return NextResponse.json({ error: "too_large" }, { status: 413 });
  const raw = await req.text();
  if (raw.length > 64_000) return NextResponse.json({ error: "too_large" }, { status: 413 });
  try {
    const result = await receiveCloudNestWebhook(raw, req.headers);
    return NextResponse.json(result.body, { status: result.status });
  } catch {
    return NextResponse.json({ error: "unavailable" }, { status: 503 });
  }
}

import { NextResponse } from "next/server";
import { CLOUDOPS_PILOT_DEFAULT_OS, isCloudOpsPilotOs } from "@/lib/cloudops-pilot";
import { rateLimit } from "@/lib/rate-limit";
import { readDedicatedDatacenterRegions, readVpsDatacenterRegions } from "@/server/cloudops/regions";

export async function GET(req: Request) {
  const ip = req.headers.get("x-forwarded-for") ?? "local";
  const rl = await rateLimit(`cloud-regions:${ip}`, 60, 60_000);
  if (!rl.ok) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const url = new URL(req.url);
  const family = (url.searchParams.get("family") ?? "linux").trim().toLowerCase();
  if (family === "dedicated") {
    const offer = await readDedicatedDatacenterRegions();
    return NextResponse.json(offer);
  }
  if (family === "windows") {
    const offer = await readVpsDatacenterRegions({ family: "windows" });
    return NextResponse.json(offer);
  }

  const os = (url.searchParams.get("os") ?? CLOUDOPS_PILOT_DEFAULT_OS).trim();
  if (!isCloudOpsPilotOs(os)) {
    return NextResponse.json({ error: "Hệ điều hành không hợp lệ" }, { status: 400 });
  }
  const offer = await readVpsDatacenterRegions({ family: "linux", osImage: os });
  return NextResponse.json(offer);
}

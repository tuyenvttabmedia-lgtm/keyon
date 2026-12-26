import { NextResponse } from "next/server";
import {
  CLOUDOPS_PILOT_DEFAULT_OS,
  CLOUDOPS_PILOT_PLAN_CODE,
  isCloudOpsLinuxPlanCode,
  isCloudOpsPilotOs,
} from "@/lib/cloudops-pilot";
import {
  CLOUDOPS_WINDOWS_DEFAULT_OS,
  isCloudOpsWindowsOs,
} from "@/lib/cloudops-order";
import { rateLimit } from "@/lib/rate-limit";
import { readDedicatedPlanRegions, readVpsDatacenterRegions } from "@/server/cloudops/regions";

export async function GET(req: Request) {
  const ip = req.headers.get("x-forwarded-for") ?? "local";
  const rl = await rateLimit(`cloud-regions:${ip}`, 60, 60_000);
  if (!rl.ok) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const url = new URL(req.url);
  const family = (url.searchParams.get("family") ?? "linux").trim().toLowerCase();
  const requestedPlan = (url.searchParams.get("planCode") ?? "").trim();

  if (family === "dedicated") {
    const offer = await readDedicatedPlanRegions(requestedPlan || "24adv01-v3");
    return NextResponse.json(offer);
  }
  if (family === "windows") {
    const os = (url.searchParams.get("os") ?? CLOUDOPS_WINDOWS_DEFAULT_OS).trim();
    if (!isCloudOpsWindowsOs(os)) {
      return NextResponse.json({ error: "Hệ điều hành không hợp lệ" }, { status: 400 });
    }
    const planCode = /^vps-2027-model[234]$/.test(requestedPlan) ? requestedPlan : "vps-2027-model2";
    const offer = await readVpsDatacenterRegions({ family: "windows", osImage: os, planCode });
    return NextResponse.json(offer);
  }

  const os = (url.searchParams.get("os") ?? CLOUDOPS_PILOT_DEFAULT_OS).trim();
  if (!isCloudOpsPilotOs(os)) {
    return NextResponse.json({ error: "Hệ điều hành không hợp lệ" }, { status: 400 });
  }
  const planCode = isCloudOpsLinuxPlanCode(requestedPlan) ? requestedPlan : CLOUDOPS_PILOT_PLAN_CODE;
  const offer = await readVpsDatacenterRegions({ family: "linux", osImage: os, planCode });
  return NextResponse.json(offer);
}

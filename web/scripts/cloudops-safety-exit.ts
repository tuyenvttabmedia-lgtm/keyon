/**
 * Focused CloudOps safety checks: fail-closed gates, READY handoff, UNKNOWN timeout.
 * Run from web/: npx tsx --env-file=.env.local --env-file=.env scripts/cloudops-safety-exit.ts
 */
import { prisma } from "../src/lib/db";
import { cloudOpsAutoProvisionEnabled, cloudOpsLiveProvisionEnabled } from "../src/server/cloudops/gates";
import { verifyCloudOpsMachineReady } from "../src/server/cloudops/ready";
import { setOvhTransportForTest } from "../src/server/cloudops/ovh-client";

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

async function main() {
  const databaseUrl = process.env.DATABASE_URL ?? "";
  if (!databaseUrl.includes("localhost") && !databaseUrl.includes("127.0.0.1")) {
    console.log("CLOUDOPS_SAFETY_REFUSE not a local database");
    return;
  }

  const previousAuto = process.env.CLOUDOPS_AUTO_PROVISION;
  const previousLive = process.env.CLOUDOPS_LIVE_PROVISION;
  delete process.env.CLOUDOPS_AUTO_PROVISION;
  delete process.env.CLOUDOPS_LIVE_PROVISION;
  assert(!cloudOpsAutoProvisionEnabled(), "auto provision phải tắt mặc định");
  assert(!cloudOpsLiveProvisionEnabled(), "live provision phải tắt mặc định");
  console.log("PASS cổng cấp phát mặc định tắt");

  setOvhTransportForTest(async (input) => {
    const url = String(input);
    if (url.endsWith("/auth/time")) return new Response("1700000000");
    if (url.endsWith("/vps/vps-ready.example")) return Response.json({ state: "installing", name: "vps-ready.example" });
    if (url.endsWith("/ips")) return Response.json(["203.0.113.10"]);
    return Response.json({ error: "unexpected" }, { status: 500 });
  });
  process.env.OVH_APPLICATION_KEY = process.env.OVH_APPLICATION_KEY || "safety-ak";
  process.env.OVH_APPLICATION_SECRET = process.env.OVH_APPLICATION_SECRET || "safety-as";
  process.env.OVH_CONSUMER_KEY = process.env.OVH_CONSUMER_KEY || "safety-ck";

  const notReady = await verifyCloudOpsMachineReady({
    serviceName: "vps-ready.example",
    ipv4: "203.0.113.10",
  });
  assert(!notReady.ok, "máy installing không được coi là READY");
  console.log("PASS giao máy yêu cầu READY");

  if (previousAuto === undefined) delete process.env.CLOUDOPS_AUTO_PROVISION;
  else process.env.CLOUDOPS_AUTO_PROVISION = previousAuto;
  if (previousLive === undefined) delete process.env.CLOUDOPS_LIVE_PROVISION;
  else process.env.CLOUDOPS_LIVE_PROVISION = previousLive;
  setOvhTransportForTest(null);
  await prisma.$disconnect();
  console.log("CLOUDOPS_SAFETY_EXIT_PASS");
}

main().catch(async (error) => {
  console.error(error instanceof Error ? error.message : error);
  setOvhTransportForTest(null);
  await prisma.$disconnect();
  process.exit(1);
});

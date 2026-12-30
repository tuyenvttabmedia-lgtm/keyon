import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { prisma } from "../src/lib/db";
import { isCloudOpsOrderSku } from "../src/lib/cloudops-order";
import {
  CLOUDOPS_CLOUDNEST_ACCOUNT_ID,
  CLOUDOPS_OVH_ACCOUNT_ID,
  cloudProviderSupports,
  isOvhCloudAccount,
} from "../src/lib/cloudops-providers";
import { cloudOpsVnCatalog, cloudOpsVnOsFor, CLOUDOPS_VN_PLANS, parseCloudOpsVnSku } from "../src/lib/cloudops-vn";
import { cloudProviderGateEnabled } from "../src/server/cloudops/gates";
import { recordCloudCostSnapshot } from "../src/server/cloudops/pricing";
import { cloudOpsSkuSellable } from "../src/server/cloudops/sellable";
import { readMappedVnPlan, resolveCloudProvider, seedVnPlanMappings } from "../src/server/cloudops/providers";
import { createCloudNestAdapter } from "../src/server/cloudops/providers/cloudnest";
import {
  assertCloudNestCall,
  CloudNestHttpError,
  parseCloudNestTime,
  setCloudNestTransportForTest,
  verifyCloudNestWebhook,
} from "../src/server/cloudops/providers/cloudnest-client";
import { listCloudProviderSecrets, storeCloudProviderSecret } from "../src/server/cloudops/providers/secrets";

const SANDBOX_KEY = "cnk_test_0000000000000000000000000000";
const LIVE_KEY = "cnk_0000000000000000000000000000";

function json(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });
}

async function main() {
  const catalog = cloudOpsVnCatalog();
  assert.equal(catalog.length, 30);
  const price = (sku: string) => catalog.find((row) => row.sku === sku)?.priceVnd;
  assert.equal(price("KYN-CS-VN1-1M"), 142_000);
  assert.equal(price("KYN-CS-VN1-6M"), 850_000);
  assert.equal(price("KYN-CS-VN1-1Y"), 1_529_000);
  assert.equal(price("KYN-CS-VN3-1M"), 206_000);
  assert.equal(price("KYN-VPSW-VN3-1Y"), 2_224_000);
  assert.equal(price("KYN-CS-VN6-1Y"), 9_730_000);
  assert.equal(parseCloudOpsVnSku("KYN-VPSW-VN1-1M"), null);
  assert.equal(parseCloudOpsVnSku("KYN-CS-VPS1-1M"), null);
  assert.ok(!cloudOpsVnOsFor(CLOUDOPS_VN_PLANS[3], "windows").some((os) => os.template === "Win2025"));
  assert.ok(cloudOpsVnOsFor(CLOUDOPS_VN_PLANS[4], "windows").some((os) => os.template === "Win2025"));
  for (const row of catalog) {
    assert.equal(isCloudOpsOrderSku(row.sku), false);
    assert.equal(await cloudOpsSkuSellable(row.sku), false);
  }
  console.log("PASS catalog and pricing");

  delete process.env.CLOUDOPS_CLOUDNEST_LIVE_PROVISION;
  process.env.CLOUDOPS_LIVE_PROVISION = "1";
  assert.equal(cloudProviderGateEnabled(CLOUDOPS_OVH_ACCOUNT_ID, "provision"), true);
  assert.equal(cloudProviderGateEnabled(CLOUDOPS_CLOUDNEST_ACCOUNT_ID, "provision"), false);
  assert.equal(cloudProviderGateEnabled("unknown", "provision"), false);
  delete process.env.CLOUDOPS_LIVE_PROVISION;
  assert.equal(isOvhCloudAccount(CLOUDOPS_CLOUDNEST_ACCOUNT_ID), false);
  assert.equal(cloudProviderSupports(CLOUDOPS_CLOUDNEST_ACCOUNT_ID, "snapshot"), false);
  assert.equal(cloudProviderSupports(CLOUDOPS_CLOUDNEST_ACCOUNT_ID, "metrics"), true);
  console.log("PASS provider gates");

  assert.throws(() => assertCloudNestCall("POST", "/api/v1/vps"));
  assert.throws(() => assertCloudNestCall("POST", "/api/v1/vps/abc/upgrade", "keyon-key-1"));
  assert.throws(() => assertCloudNestCall("GET", "/api/v1/proxy"));
  assert.throws(() => assertCloudNestCall("GET", "/api/v1/vps/../balance"));
  assertCloudNestCall("POST", "/api/v1/vps", "keyon-key-1");
  assert.equal(parseCloudNestTime("2026-12-28 16:28")?.toISOString(), "2026-12-28T09:28:00.000Z");

  const secret = "whsec_test_secret_value";
  const body = '{"event":"vps.active"}';
  const ts = Math.floor(Date.now() / 1000);
  const sig = createHmac("sha256", secret).update(`${ts}.${body}`).digest("hex");
  assert.equal(verifyCloudNestWebhook(body, `t=${ts},v1=${sig}`, secret), true);
  assert.equal(verifyCloudNestWebhook(`${body} `, `t=${ts},v1=${sig}`, secret), false);
  assert.equal(verifyCloudNestWebhook(body, `t=${ts},v1=${sig}`, secret, Date.now() + 600_000), false);
  console.log("PASS client allowlist and webhook signature");

  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const machine = {
    id: "m-1",
    vps_code: "TEST1",
    state: "active",
    ip: "203.0.113.5",
    os_base: "Ubuntu2404",
    os_family: "linux",
    root_password: "not-a-real-password",
    expires_at: "2027-01-28 16:28",
    auto_renew: false,
    price_month_vnd: 99_000,
  };
  setCloudNestTransportForTest(async (url, init) => {
    calls.push({ url, init });
    if (url.endsWith("/quote")) return json({ total_vnd: 99_000, affordable: true, os_minimum: { applied: false }, config: { add_cpu: 0, add_ram_gb: 0, add_disk: 0, add_ip: 0, backup: "", monitor: false } });
    if (url.includes("/api/v1/vps?")) return json({ vps: [{ ...machine, hostname: "keyon-phase10" }], has_more: false });
    if (url.endsWith("/api/v1/vps")) return json({ order_no: "O1", charged_vnd: 99_000, state: "provisioning", vps: [machine] }, 201);
    if (url.endsWith("/renew")) return json({ charged_vnd: 99_000, expires_at: "2027-02-28 16:28" });
    if (url.endsWith("/action")) return json({ error: "rate_limited" }, 429, { "retry-after": "10" });
    return json(machine);
  });
  const adapter = createCloudNestAdapter({ apiKey: SANDBOX_KEY, mode: "SANDBOX" });
  const input = { planCode: "vpscb2", osTemplate: "Ubuntu2404", termMonths: 1, region: "auto" };
  assert.equal((await adapter.quote(input)).osFits, true);
  const created = await adapter.provision(input, "keyon-provision-1");
  assert.equal(created.outcome, "created");
  if (created.outcome === "created") {
    assert.equal(created.machine.state, "running");
    assert.ok(!JSON.stringify(created.machine).includes("not-a-real-password"));
    assert.equal(created.access?.username, "root");
  }
  const headers = calls.at(-1)?.init?.headers as Record<string, string>;
  assert.equal(headers["Idempotency-Key"], "keyon-provision-1");
  assert.equal(JSON.parse(String(calls.at(-1)?.init?.body)).quantity, 1);
  assert.equal((await adapter.renew("m-1", 1, "keyon-renew-1")).charged.amount, 99_000);
  await assert.rejects(adapter.power("m-1", "stop"), (e: unknown) => e instanceof CloudNestHttpError && e.retryAfterSec === 10);
  const listed = await adapter.listMachines!();
  assert.equal(listed[0]?.hostname, "keyon-phase10");
  assert.ok(!JSON.stringify(listed).includes("not-a-real-password"));

  setCloudNestTransportForTest(async () => json({ order_no: "O2", state: "pending", fulfilled: 0 }, 201));
  assert.equal((await adapter.provision(input, "keyon-provision-2")).outcome, "unknown");
  setCloudNestTransportForTest(async () => {
    throw new Error("network");
  });
  await assert.rejects(adapter.provision(input, "keyon-provision-3"), (e: unknown) => e instanceof CloudNestHttpError && e.outcomeUnknown);

  const live = createCloudNestAdapter({ apiKey: LIVE_KEY, mode: "LIVE" });
  await assert.rejects(live.provision(input, "keyon-provision-4"), /gate is off/);
  setCloudNestTransportForTest(null);
  console.log("PASS CloudNest adapter");

  const ovhMappings = await prisma.cloudPlanMapping.count({ where: { providerAccountId: CLOUDOPS_OVH_ACCOUNT_ID } });
  assert.ok(ovhMappings > 0);
  const account = await prisma.cloudProviderAccount.findUniqueOrThrow({ where: { id: CLOUDOPS_CLOUDNEST_ACCOUNT_ID } });
  const before = await prisma.cloudPlanMapping.findMany({
    where: { providerAccountId: CLOUDOPS_CLOUDNEST_ACCOUNT_ID },
    select: { sku: true },
  });
  const existingSecret = await prisma.cloudProviderSecret.findUnique({
    where: { providerAccountId_kind: { providerAccountId: CLOUDOPS_CLOUDNEST_ACCOUNT_ID, kind: "API_KEY" } },
  });
  let snapshotId = "";
  try {
    await seedVnPlanMappings();
    assert.equal(await seedVnPlanMappings(), 0);
    const mapped = await readMappedVnPlan("KYN-CS-VN1-1M");
    assert.equal(mapped?.planCode, "vpscb2");
    assert.equal(mapped?.region, "auto");
    if (!before.some((row) => row.sku === "KYN-CS-VN1-1M")) assert.equal(mapped?.enabled, false);

    await assert.rejects(
      storeCloudProviderSecret({ providerAccountId: CLOUDOPS_CLOUDNEST_ACCOUNT_ID, kind: "API_KEY", mode: "LIVE", value: SANDBOX_KEY }),
    );
    await storeCloudProviderSecret({ providerAccountId: CLOUDOPS_CLOUDNEST_ACCOUNT_ID, kind: "API_KEY", mode: "SANDBOX", value: SANDBOX_KEY });
    const stored = await prisma.cloudProviderSecret.findUniqueOrThrow({
      where: { providerAccountId_kind: { providerAccountId: CLOUDOPS_CLOUDNEST_ACCOUNT_ID, kind: "API_KEY" } },
    });
    assert.ok(!stored.secretEnc.includes(SANDBOX_KEY));
    assert.ok(!JSON.stringify(await listCloudProviderSecrets(CLOUDOPS_CLOUDNEST_ACCOUNT_ID)).includes(SANDBOX_KEY));

    await prisma.cloudProviderAccount.update({ where: { id: account.id }, data: { active: false } });
    assert.equal(await resolveCloudProvider(account.id), null);
    await prisma.cloudProviderAccount.update({ where: { id: account.id }, data: { active: true } });
    assert.equal((await resolveCloudProvider(account.id))?.mode, "SANDBOX");

    const snapshot = await recordCloudCostSnapshot({
      sku: "KYN-CS-VN1-1M",
      salePriceVnd: 142_000,
      providerCurrency: "VND",
      providerAmountCents: 99_000 * 100,
    });
    snapshotId = snapshot.id;
    assert.equal(snapshot.estimatedCostVnd, 108_900);
    assert.equal(snapshot.marginComplete, true);
    console.log("PASS mappings, secrets and VND cost");
  } finally {
    await prisma.cloudProviderAccount.update({ where: { id: account.id }, data: { active: account.active } });
    await prisma.cloudProviderSecret.deleteMany({ where: { providerAccountId: account.id, kind: "API_KEY" } });
    if (existingSecret) await prisma.cloudProviderSecret.create({ data: existingSecret });
    const keep = new Set(before.map((row) => row.sku));
    await prisma.cloudPlanMapping.deleteMany({
      where: { providerAccountId: account.id, sku: { in: catalog.map((row) => row.sku).filter((sku) => !keep.has(sku)) } },
    });
    if (snapshotId) await prisma.cloudCostSnapshot.delete({ where: { id: snapshotId } });
  }
  console.log("CLOUDOPS_PHASE10_EXIT_PASS");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    setCloudNestTransportForTest(null);
    await prisma.$disconnect();
  });

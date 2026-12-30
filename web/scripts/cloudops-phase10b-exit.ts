import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import { prisma } from "../src/lib/db";
import { CLOUDOPS_CLOUDNEST_ACCOUNT_ID as ACCOUNT } from "../src/lib/cloudops-providers";
import { CLOUDOPS_VN_PRODUCT_SLUGS, CLOUDOPS_VN_SKUS, cloudOpsVnProviderChargeVnd, CLOUDOPS_VN_PLANS } from "../src/lib/cloudops-vn";
import { createCheckoutOrder } from "../src/server/checkout";
import { seedCloudNestCatalog } from "../src/server/cloudops/cloudnest/catalog";
import { readCloudNestDelivery } from "../src/server/cloudops/cloudnest/delivery";
import {
  openCloudNestConsole,
  readCloudNestMetrics,
  refreshCloudNestService,
  runCloudNestPasswordReset,
  touchCloudNestConsole,
} from "../src/server/cloudops/cloudnest/lifecycle";
import { linkCloudNestMachine } from "../src/server/cloudops/cloudnest/provision";
import { processCloudNestWebhooks, receiveCloudNestWebhook, runCloudNestSweep, syncCloudNestResources } from "../src/server/cloudops/cloudnest/sync";
import { loadPortalCloudOrders } from "../src/server/cloudops/portal-account";
import { runCustomerCloudPower } from "../src/server/cloudops/power";
import { resolveCloudProvider } from "../src/server/cloudops/providers";
import { setCloudNestTransportForTest } from "../src/server/cloudops/providers/cloudnest-client";
import { storeCloudProviderSecret } from "../src/server/cloudops/providers/secrets";
import { provisionPaidCloudOrder, reconcileCloudProvision } from "../src/server/cloudops/provision";
import { requestCustomerCloudReinstall } from "../src/server/cloudops/reinstall";
import { createCloudRenewalOrder, runPaidCloudRenewals, sendCloudRenewalReminders } from "../src/server/cloudops/renewal";
import { cloudOpsSkuSellable } from "../src/server/cloudops/sellable";

const REAL_KEY = process.env.CLOUDNEST_SANDBOX_KEY?.trim() || "";
const FAKE_KEY = "cnk_test_0000000000000000000000000000";
const WEBHOOK = "whsec_phase10b_secret_value";
const stamp = Date.now();

type Machine = Record<string, unknown> & { id: string; state: string; expires_at: string; root_password: string };
const machines = new Map<string, Machine>();
const replays = new Map<string, unknown>();
let balance = 100_000_000;
let creates = 0;
let renews = 0;
let failNextCreate: "timeout" | "timeout-created" | "pending" | null = null;
let quoteOverride: number | null = null;

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const vn = (date: Date) => new Date(date.getTime() + 7 * 3600_000).toISOString().slice(0, 16).replace("T", " ");
const fromVn = (value: string) => new Date(`${value.replace(" ", "T")}:00+07:00`);
const addMonths = (date: Date, months: number) => new Date(date.getTime() + months * 30 * 86400_000);

async function fake(url: string, init?: RequestInit) {
  const path = new URL(url).pathname;
  const body = init?.body ? JSON.parse(String(init.body)) : {};
  const key = (init?.headers as Record<string, string>)["Idempotency-Key"];
  if (key && replays.has(key)) return json(replays.get(key));
  const plan = CLOUDOPS_VN_PLANS.find((row) => row.planCode === body.plan);
  if (path === "/api/v1/balance") return json({ available_vnd: balance });
  if (path === "/api/v1/plans") {
    return json({ plans: CLOUDOPS_VN_PLANS.map((row) => ({ code: row.planCode, price_month_vnd: row.providerMonthlyVnd, sold_out: false, term_discounts: { "12": 10 } })) });
  }
  if (path === "/api/v1/addons") {
    return json({ addons: { extra_cpu: 27_000, extra_ram_gb: 27_000, extra_disk_gb: 1_800, extra_ip: 45_000, backup7: 500, backup30: 700, monitor: 9_000 } });
  }
  if (path === "/api/v1/regions") {
    return json({ regions: [{ code: "hcm", name: "Hồ Chí Minh", selectable: true, surcharge_vnd: 10_000, state: "open" }, { code: "hn", name: "Hà Nội", selectable: true, surcharge_vnd: 10_000, state: "open" }] });
  }
  if (path === "/api/v1/quote") {
    const disk = plan!.diskGb + (Number(body.add_disk) || 0);
    const monthly =
      plan!.providerMonthlyVnd +
      (Number(body.add_cpu) || 0) * 27_000 +
      (Number(body.add_ram_gb) || 0) * 27_000 +
      (Number(body.add_disk) || 0) * 1_800 +
      (Number(body.add_ip) || 0) * 45_000 +
      (body.region === "hcm" || body.region === "hn" ? 10_000 : 0) +
      (body.backup === "7d" ? disk * 500 : body.backup === "30d" ? disk * 700 : 0);
    const discount = body.term_months === 12 ? 10 : 0;
    const total = quoteOverride ?? Math.round((monthly * body.term_months * (100 - discount)) / 100);
    return json({
      total_vnd: total,
      affordable: balance >= total,
      os_minimum: { applied: false },
      config: {
        add_cpu: Number(body.add_cpu) || 0,
        add_ram_gb: Number(body.add_ram_gb) || 0,
        add_disk: Number(body.add_disk) || 0,
        add_ip: Number(body.add_ip) || 0,
        backup: typeof body.backup === "string" ? body.backup : "",
        monitor: false,
      },
    });
  }
  if (path === "/api/v1/vps" && (init?.method ?? "GET").toUpperCase() === "GET") {
    return json({ vps: [...machines.values()], has_more: false });
  }
  if (path === "/api/v1/vps") {
    creates += 1;
    const mode = failNextCreate;
    failNextCreate = null;
    if (mode === "timeout") throw new Error("timeout");
    if (mode === "pending") return json({ order_no: "ORD-P", state: "pending", fulfilled: 0 }, 201);
    const disk = plan!.diskGb + (Number(body.add_disk) || 0);
    const monthly =
      plan!.providerMonthlyVnd +
      (Number(body.add_cpu) || 0) * 27_000 +
      (Number(body.add_ram_gb) || 0) * 27_000 +
      (Number(body.add_disk) || 0) * 1_800 +
      (Number(body.add_ip) || 0) * 45_000 +
      (body.region === "hcm" || body.region === "hn" ? 10_000 : 0) +
      (body.backup === "7d" ? disk * 500 : body.backup === "30d" ? disk * 700 : 0);
    const discount = body.term_months === 12 ? 10 : 0;
    const total = Math.round((monthly * body.term_months * (100 - discount)) / 100);
    balance -= total;
    const machine: Machine = {
      id: randomUUID(),
      vps_code: `TEST${creates}`,
      state: "provisioning",
      ip: `203.0.113.${creates}`,
      os_base: body.os,
      os_family: body.os === "Win2025" || String(body.os).startsWith("Win") ? "windows" : "linux",
      hostname: typeof body.hostname === "string" ? body.hostname : "",
      root_password: `pw-${randomUUID()}`,
      expires_at: vn(addMonths(new Date(), body.term_months)),
      auto_renew: true,
      price_month_vnd: monthly,
      term_months: body.term_months,
    };
    machines.set(machine.id, machine);
    if (mode === "timeout-created") throw new Error("timeout");
    const response = { order_no: `ORD${creates}`, charged_vnd: total, state: "provisioning", vps: [{ id: machine.id, ip: machine.ip, username: "root", password: machine.root_password }] };
    replays.set(key, response);
    return json(response, 201);
  }
  const [, id, action] = /^\/api\/v1\/vps\/([^/]+)(?:\/(.+))?$/.exec(path) ?? [];
  const machine = id ? machines.get(id) : undefined;
  if (!machine) return json({ error: "not_found" }, 404);
  switch (action) {
    case undefined:
      return json(machine);
    case "auto-renew":
      machine.auto_renew = false;
      return json({ auto_renew: false });
    case "renew": {
      renews += 1;
      machine.expires_at = vn(addMonths(fromVn(machine.expires_at), body.term_months));
      const response = { status: "ok", charged_vnd: Number(machine.price_month_vnd) * body.term_months, expires_at: machine.expires_at };
      replays.set(key, response);
      return json(response);
    }
    case "action":
      machine.state = body.action === "stop" ? "stopped" : "active";
      return json({ status: "queued" }, 202);
    case "reset-password":
      machine.resetting = true;
      return json({ status: "queued" });
    case "rebuild":
      machine.state = "provisioning";
      machine.os_base = body.os;
      machine.root_password = `pw-${randomUUID()}`;
      return json({ status: "rebuilding" });
    case "metrics":
      return json({ range: "1h", interval_s: 20, times: [1, 2, 3], series: { cpu_pct: [1, null, 3], mem_pct: [10, 11, 12], net_kbps: [1, 2, 3] }, disks: [] });
    case "console":
      return json({ ws_url: "wss://sportal.cloudnest.vn/api/console/ws", ws_protocol: "cn-ticket.test", expires_in: 60 });
    default:
      return json({ error: "not_found" }, 404);
  }
}

async function pay(orderId: string) {
  await prisma.order.update({ where: { id: orderId }, data: { status: "FULFILLING", paidAt: new Date() } });
  await prisma.payment.updateMany({ where: { orderId }, data: { status: "SUCCEEDED", succeededAt: new Date() } });
  const item = await prisma.orderItem.findFirstOrThrow({ where: { orderId } });
  await prisma.fulfillmentJob.create({ data: { orderId, orderItemId: item.id, strategy: "MANUAL", status: "WAITING_HUMAN" } });
  return item.id;
}

function webhook(event: string, id: string, delivery: string, mode: "test" | null = "test") {
  const raw = JSON.stringify({ event, data: { id, state: "active", root_password: "leak", ...(mode ? { mode } : {}) } });
  const ts = Math.floor(Date.now() / 1000);
  const sig = createHmac("sha256", WEBHOOK).update(`${ts}.${raw}`).digest("hex");
  return { raw, headers: new Headers({ "x-cloudnest-signature": `t=${ts},v1=${sig}`, "x-cloudnest-delivery": delivery, "x-cloudnest-event": event }) };
}

async function main() {
  assert.match(process.env.DATABASE_URL ?? "", /@(localhost|127\.0\.0\.1)[:/]/, "phase10b only runs on a local database");
  const account = await prisma.cloudProviderAccount.findUniqueOrThrow({ where: { id: ACCOUNT } });
  const secrets = await prisma.cloudProviderSecret.findMany({ where: { providerAccountId: ACCOUNT } });
  const mappingsBefore = await prisma.cloudPlanMapping.findMany({ where: { providerAccountId: ACCOUNT } });
  const productsBefore = await prisma.product.count({ where: { slug: { in: Object.values(CLOUDOPS_VN_PRODUCT_SLUGS) } } });
  assert.equal(productsBefore, 0, "local database already has Vietnam VPS products");
  const user = await prisma.user.create({ data: { email: `cloudops-p10b-${stamp}@example.com`, passwordHash: "p10b", role: "CUSTOMER" } });
  const other = await prisma.user.create({ data: { email: `cloudops-p10b-o-${stamp}@example.com`, passwordHash: "p10b", role: "CUSTOMER" } });
  const actor = { id: user.id, email: user.email };
  const stranger = { id: other.id, email: other.email };
  const skus = [...CLOUDOPS_VN_SKUS];

  try {
    if (!REAL_KEY) setCloudNestTransportForTest(fake);
    await seedCloudNestCatalog();
    assert.deepEqual(await seedCloudNestCatalog(), { variants: 0, mappings: 0 });
    assert.equal(await prisma.productVariant.count({ where: { sku: { in: skus }, active: true } }), 0);
    assert.equal(await cloudOpsSkuSellable("KYN-CS-VN1-1M"), false);

    await prisma.cloudProviderSecret.deleteMany({ where: { providerAccountId: ACCOUNT } });
    await storeCloudProviderSecret({ providerAccountId: ACCOUNT, kind: "API_KEY", mode: "SANDBOX", value: REAL_KEY || FAKE_KEY });
    await storeCloudProviderSecret({ providerAccountId: ACCOUNT, kind: "WEBHOOK_SECRET", mode: "SANDBOX", value: WEBHOOK });
    await prisma.cloudProviderAccount.update({ where: { id: ACCOUNT }, data: { active: true } });
    await prisma.cloudPlanMapping.updateMany({ where: { providerAccountId: ACCOUNT }, data: { enabled: true } });
    await prisma.productVariant.updateMany({ where: { sku: { in: skus } }, data: { active: true } });
    await prisma.product.updateMany({ where: { slug: { in: Object.values(CLOUDOPS_VN_PRODUCT_SLUGS) } }, data: { active: true } });
    assert.equal(await cloudOpsSkuSellable("KYN-CS-VN1-1M"), true);

    const variant = await prisma.productVariant.findUniqueOrThrow({ where: { sku: "KYN-CS-VN1-1M" } });
    const order = async () => (await createCheckoutOrder({ variantId: variant.id, email: user.email, userId: user.id, quantity: 1, osImage: "Ubuntu 24.04" })).order;
    await assert.rejects(createCheckoutOrder({ variantId: variant.id, email: user.email, userId: user.id, quantity: 1, osImage: "Windows Server 2022" }));
    if (!REAL_KEY) {
      balance = 1000;
      await assert.rejects(order(), /chưa nhận đơn/);
      balance = 100_000_000;
      quoteOverride = 200_000;
      await assert.rejects(order(), /chưa nhận đơn/);
      quoteOverride = null;
    }
    if (!REAL_KEY) {
      await assert.rejects(
        createCheckoutOrder({
          variantId: variant.id,
          email: user.email,
          userId: user.id,
          quantity: 1,
          osImage: "Ubuntu 24.04",
          datacenter: "auto",
          addons: { addDiskGb: 7 },
        }),
        /không hợp lệ/,
      );
      const extra = await createCheckoutOrder({
        variantId: variant.id,
        email: user.email,
        userId: user.id,
        quantity: 1,
        osImage: "Ubuntu 24.04",
        datacenter: "hcm",
        addons: { addCpu: 1, addDiskGb: 10, backup: "7d", region: "hcm" },
      });
      assert.equal(extra.order.totalVnd, variant.priceVnd + 101_000);
      const extraItem = await prisma.orderItem.findFirstOrThrow({ where: { orderId: extra.order.id } });
      assert.match(extraItem.title, /Hồ Chí Minh — \+1 vCPU, \+10 GB ổ cứng, sao lưu 7 ngày — Ubuntu 24\.04$/);
      assert.equal((await prisma.cloudVnOrderConfig.findUniqueOrThrow({ where: { orderItemId: extraItem.id } })).addCpu, 1);
    }
    console.log("PASS catalog and checkout checks");

    const first = await order();
    const unpaid = await prisma.orderItem.findFirstOrThrow({ where: { orderId: first.id } });
    assert.match(unpaid.title, /Việt Nam — Ubuntu 24\.04$/);
    assert.equal((await provisionPaidCloudOrder(unpaid.id)).status, "FAILED");
    assert.equal(creates, 0);
    const itemId = await pay(first.id);
    const results = await Promise.all([provisionPaidCloudOrder(itemId), provisionPaidCloudOrder(itemId)]);
    if (!REAL_KEY) {
      assert.equal(creates, 1);
      assert.ok(results.some((row) => row.status === "WAITING_MACHINE"));
      const machine = [...machines.values()][0]!;
      assert.equal(machine.auto_renew, false);
      machine.state = "active";
      const hook = webhook("vps.active", machine.id, `d-${stamp}`);
      assert.equal((await receiveCloudNestWebhook(hook.raw, hook.headers)).status, 200);
      assert.deepEqual((await receiveCloudNestWebhook(hook.raw, hook.headers)).body, { ok: true, duplicate: true });
      const stored = await prisma.cloudProviderWebhookEvent.findFirstOrThrow({ where: { deliveryId: `d-${stamp}` } });
      assert.ok(!JSON.stringify(stored.payload).includes("leak"));
      const bad = new Headers(hook.headers);
      bad.set("x-cloudnest-signature", "t=1,v1=" + "0".repeat(64));
      assert.equal((await receiveCloudNestWebhook(hook.raw, bad)).status, 401);
      const liveHook = webhook("vps.active", machine.id, `l-${stamp}`, null);
      await receiveCloudNestWebhook(liveHook.raw, liveHook.headers);
      assert.equal((await prisma.cloudProviderWebhookEvent.findFirstOrThrow({ where: { deliveryId: `l-${stamp}` } })).status, "IGNORED");
      await processCloudNestWebhooks((await resolveCloudProvider(ACCOUNT))!);
      assert.equal((await prisma.cloudProviderWebhookEvent.findUniqueOrThrow({ where: { id: stored.id } })).status, "DONE");
    }
    await runCloudNestSweep(provisionPaidCloudOrder);
    const service = await prisma.cloudService.findUniqueOrThrow({ where: { orderItemId: itemId }, include: { resources: true } });
    assert.equal(service.providerAccountId, ACCOUNT);
    assert.equal(service.costVnd, 108_900);
    const delivery = await readCloudNestDelivery(itemId);
    assert.ok(delivery?.record.password);
    assert.equal(delivery?.record.datacenter, "Việt Nam");
    assert.equal((await prisma.order.findUniqueOrThrow({ where: { id: first.id } })).status, "COMPLETED");
    assert.equal((await provisionPaidCloudOrder(itemId)).status, "SUCCEEDED");
    assert.equal(await prisma.delivery.count({ where: { orderItemId: itemId } }), 1);
    if (!REAL_KEY) assert.equal(creates, 1);
    assert.ok((await loadPortalCloudOrders(actor)).some((row) => row.id === first.id));
    assert.equal((await loadPortalCloudOrders(stranger)).length, 0);
    if (!REAL_KEY) {
      const extraItem = await prisma.orderItem.findFirstOrThrow({
        where: { order: { userId: user.id }, cloudVnConfig: { addCpu: 1 } },
      });
      const extraPaid = await pay(extraItem.orderId);
      const extraProvision = await provisionPaidCloudOrder(extraPaid);
      assert.equal(extraProvision.status, "WAITING_MACHINE", extraProvision.note ?? "");
      const extraMachine = [...machines.values()].find((row) => row.hostname === `keyon-${extraPaid.slice(-10).toLowerCase().replace(/[^a-z0-9]/g, "")}`);
      assert.equal(extraMachine?.price_month_vnd, 169_000);
      if (extraMachine) extraMachine.state = "active";
      await runCloudNestSweep(provisionPaidCloudOrder);
      const extraService = await prisma.cloudService.findUniqueOrThrow({ where: { orderItemId: extraPaid } });
      assert.equal(extraService.datacenter, "hcm");
    }
    console.log("PASS provision, webhook and delivery");

    if (!REAL_KEY) {
      const second = await order();
      const secondItem = await pay(second.id);
      failNextCreate = "timeout";
      assert.equal((await provisionPaidCloudOrder(secondItem)).status, "UNKNOWN");
      const count = creates;
      assert.equal((await provisionPaidCloudOrder(secondItem)).status, "UNKNOWN");
      assert.equal((await reconcileCloudProvision(secondItem)).status, "UNKNOWN");
      await runCloudNestSweep(provisionPaidCloudOrder);
      assert.equal(creates, count);
      await assert.rejects(linkCloudNestMachine(secondItem, service.resources[0]!.providerResourceId), /dịch vụ khác/);
      const spare: Machine = { ...[...machines.values()][0]!, id: randomUUID(), hostname: "keyon-otherorder", ip: "203.0.113.200" };
      machines.set(spare.id, spare);
      await assert.rejects(linkCloudNestMachine(secondItem, spare.id), /đơn khác/);
      spare.hostname = "";
      spare.os_family = "windows";
      await assert.rejects(linkCloudNestMachine(secondItem, spare.id), /Hệ điều hành/);
      spare.os_family = "linux";
      assert.equal((await linkCloudNestMachine(secondItem, spare.id)).status, "SUCCEEDED");

      const third = await order();
      const thirdItem = await pay(third.id);
      quoteOverride = 200_000;
      assert.equal((await provisionPaidCloudOrder(thirdItem)).status, "FAILED");
      quoteOverride = null;
      assert.equal(creates, count);
      failNextCreate = "pending";
      assert.equal((await provisionPaidCloudOrder(thirdItem)).status, "UNKNOWN");
      assert.equal((await prisma.cloudProvisionAttempt.findUniqueOrThrow({ where: { orderItemId: thirdItem } })).providerOrderId, "ORD-P");

      const fourth = await order();
      const fourthItem = await pay(fourth.id);
      failNextCreate = "timeout-created";
      assert.equal((await provisionPaidCloudOrder(fourthItem)).status, "UNKNOWN");
      const lost = [...machines.values()].find((row) => row.hostname === `keyon-${fourthItem.slice(-10).toLowerCase()}`);
      assert.ok(lost);
      lost.state = "active";
      await prisma.cloudProvisionAttempt.update({
        where: { orderItemId: fourthItem },
        data: { updatedAt: new Date(Date.now() - 6 * 60_000) },
      });
      await runCloudNestSweep(provisionPaidCloudOrder);
      assert.equal((await prisma.cloudProvisionAttempt.findUniqueOrThrow({ where: { orderItemId: fourthItem } })).status, "SUCCEEDED");
      assert.equal(creates, count + 2);
      console.log("PASS unclear results are never retried");
    }

    const renewal = await createCloudRenewalOrder({ actor, serviceId: service.id, sku: "KYN-CS-VN1-6M" });
    await runPaidCloudRenewals();
    assert.equal(renews, 0);
    const renewalItem = await pay(renewal.orderId);
    await assert.rejects(provisionPaidCloudOrder(renewalItem), /gia hạn/);
    await runPaidCloudRenewals();
    await runPaidCloudRenewals();
    const renewed = await prisma.cloudRenewal.findUniqueOrThrow({ where: { orderItemId: renewalItem } });
    assert.equal(renewed.status, "SUCCEEDED");
    if (!REAL_KEY) assert.equal(renews, 1);
    const after = await prisma.cloudService.findUniqueOrThrow({ where: { id: service.id } });
    assert.equal(after.expiresAt.getTime(), renewed.renewedUntil!.getTime());
    assert.ok(after.expiresAt.getTime() > service.expiresAt.getTime() + 150 * 86400_000);
    console.log("PASS renewal");

    assert.equal((await runCustomerCloudPower({ actor: stranger, serviceId: service.id, action: "stop" })).ok, false);
    const stop = await runCustomerCloudPower({ actor, serviceId: service.id, action: "stop" });
    assert.equal(stop.ok, true);
    assert.equal((await runCustomerCloudPower({ actor, serviceId: service.id, action: "start" })).ok, false);
    await prisma.cloudOperation.updateMany({ where: { cloudServiceId: service.id, type: "STOP" }, data: { createdAt: new Date(Date.now() - 20_000) } });
    assert.equal((await runCustomerCloudPower({ actor, serviceId: service.id, action: "start" })).ok, true);

    const provider = (await resolveCloudProvider(ACCOUNT))!;
    const machineId = service.resources[0]!.providerResourceId;
    assert.equal((await runCloudNestPasswordReset(actor, service.id)).ok, true);
    if (!REAL_KEY) {
      const machine = machines.get(machineId)!;
      machine.resetting = false;
      machine.root_password = `pw-${randomUUID()}`;
    }
    await refreshCloudNestService(service.id);
    const reset = await prisma.cloudOperation.findFirstOrThrow({ where: { cloudServiceId: service.id, type: "PASSWORD_RESET" } });
    assert.equal(reset.status, "SUCCEEDED");
    const changed = await readCloudNestDelivery(itemId);
    if (!REAL_KEY) assert.notEqual(changed?.record.password, delivery?.record.password);

    assert.equal((await requestCustomerCloudReinstall({ actor, serviceId: service.id, confirm: true, confirmAgain: false, osImage: "Debian 12" })).ok, false);
    assert.equal((await requestCustomerCloudReinstall({ actor, serviceId: service.id, confirm: true, confirmAgain: true, osImage: "Debian 12" })).ok, true);
    if (!REAL_KEY) machines.get(machineId)!.state = "active";
    await syncCloudNestResources(provider, true);
    assert.equal((await prisma.cloudService.findUniqueOrThrow({ where: { id: service.id } })).osImage, "Debian 12");
    assert.equal((await readCloudNestDelivery(itemId))?.record.os, "Debian 12");

    if (!REAL_KEY) {
      machines.get(machineId)!.ip = "203.0.113.150";
      await prisma.cloudResource.updateMany({ where: { cloudServiceId: service.id }, data: { lastSyncedAt: new Date(Date.now() - 120_000) } });
      await refreshCloudNestService(service.id);
      assert.equal((await readCloudNestDelivery(itemId))?.record.ipv4, "203.0.113.150");
    }
    assert.equal((await readCloudNestMetrics(actor, service.id, "1h")).ok, true);
    assert.equal((await readCloudNestMetrics(stranger, service.id, "1h")).ok, false);
    if (!REAL_KEY) {
      const one = await openCloudNestConsole(actor, service.id);
      const two = await openCloudNestConsole(actor, service.id);
      assert.ok(one.ok && two.ok);
      if (one.ok && two.ok) {
        assert.equal(await touchCloudNestConsole(actor, service.id, one.lease, false), false);
        assert.equal(await touchCloudNestConsole(actor, service.id, two.lease, false), true);
        assert.equal(await touchCloudNestConsole(actor, service.id, two.lease, true), true);
      }
      const ops = await prisma.cloudOperation.findMany({ where: { cloudServiceId: service.id } });
      assert.ok(!JSON.stringify(ops).includes("cn-ticket"));
      assert.ok(!JSON.stringify(ops).includes("pw-"));
    }
    console.log("PASS lifecycle, metrics and console");

    await prisma.cloudService.update({ where: { id: service.id }, data: { expiresAt: new Date(Date.now() + 2.5 * 86400_000) } });
    await sendCloudRenewalReminders();
    assert.equal(await prisma.cloudRenewalNotice.count({ where: { cloudServiceId: service.id, kind: "D3" } }), 1);
    await prisma.cloudService.update({ where: { id: service.id }, data: { status: "EXPIRED", expiresAt: new Date(Date.now() - 5 * 86400_000) } });
    await sendCloudRenewalReminders();
    assert.equal(await prisma.cloudRenewalNotice.count({ where: { cloudServiceId: service.id, kind: "DELETE_D3" } }), 1);
    console.log("PASS reminders");
  } finally {
    setCloudNestTransportForTest(null);
    const orders = await prisma.order.findMany({ where: { userId: user.id }, include: { items: true } });
    const orderIds = orders.map((row) => row.id);
    const itemIds = orders.flatMap((row) => row.items.map((item) => item.id));
    const services = (await prisma.cloudService.findMany({ where: { orderItemId: { in: itemIds } } })).map((row) => row.id);
    const ops = await prisma.cloudOperation.findMany({ where: { OR: [{ orderItemId: { in: itemIds } }, { cloudServiceId: { in: services } }] }, select: { id: true } });
    await prisma.cloudOpsAlert.deleteMany({ where: { OR: [{ operationId: { in: ops.map((row) => row.id) } }, { cloudServiceId: { in: services } }, { correlationId: { startsWith: "cloudnest-" } }] } });
    await prisma.cloudOperation.deleteMany({ where: { id: { in: ops.map((row) => row.id) } } });
    await prisma.cloudCostSnapshot.deleteMany({ where: { orderItemId: { in: itemIds } } });
    await prisma.cloudRenewal.deleteMany({ where: { orderItemId: { in: itemIds } } });
    await prisma.cloudResource.deleteMany({ where: { cloudServiceId: { in: services } } });
    await prisma.cloudService.deleteMany({ where: { id: { in: services } } });
    await prisma.cloudVnOrderConfig.deleteMany({ where: { orderItemId: { in: itemIds } } });
    await prisma.cloudProvisionAttempt.deleteMany({ where: { orderItemId: { in: itemIds } } });
    await prisma.delivery.deleteMany({ where: { orderItemId: { in: itemIds } } });
    await prisma.fulfillmentJob.deleteMany({ where: { orderId: { in: orderIds } } });
    await prisma.paymentDomainEvent.deleteMany({ where: { payment: { orderId: { in: orderIds } } } });
    await prisma.payment.deleteMany({ where: { orderId: { in: orderIds } } });
    await prisma.orderItem.deleteMany({ where: { id: { in: itemIds } } });
    await prisma.order.deleteMany({ where: { id: { in: orderIds } } });
    await prisma.userNotification.deleteMany({ where: { userId: user.id } });
    await prisma.auditLog.deleteMany({ where: { actorId: user.id } });
    await prisma.user.deleteMany({ where: { id: { in: [user.id, other.id] } } });
    await prisma.cloudProviderWebhookEvent.deleteMany({ where: { deliveryId: { endsWith: `-${stamp}` } } });
    await prisma.productVariant.deleteMany({ where: { sku: { in: skus } } });
    await prisma.product.deleteMany({ where: { slug: { in: Object.values(CLOUDOPS_VN_PRODUCT_SLUGS) } } });
    await prisma.cloudPlanMapping.deleteMany({ where: { providerAccountId: ACCOUNT } });
    for (const row of mappingsBefore) await prisma.cloudPlanMapping.create({ data: { ...row, osImages: row.osImages ?? [] } });
    await prisma.cloudProviderSecret.deleteMany({ where: { providerAccountId: ACCOUNT } });
    for (const row of secrets) await prisma.cloudProviderSecret.create({ data: row });
    await prisma.cloudProviderAccount.update({ where: { id: ACCOUNT }, data: { active: account.active, lastSyncAt: account.lastSyncAt, lastSyncOk: account.lastSyncOk, lastSyncNote: account.lastSyncNote } });
  }
  console.log("CLOUDOPS_PHASE10B_EXIT_PASS");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
    process.exit(process.exitCode ?? 0);
  });

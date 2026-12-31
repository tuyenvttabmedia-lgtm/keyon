import assert from "node:assert/strict";
import { prisma } from "../src/lib/db";
import { CLOUDOPS_PILOT_DEFAULT_OS } from "../src/lib/cloudops-pilot";
import { portalCustomerActionError, portalOperationMessage } from "../src/lib/portal-copy";
import {
  cloudFxProviderStatus,
  fetchVietcombankUsdSell,
  parseVietcombankJsonRate,
  parseVietcombankXmlRate,
  refreshCloudFxSnapshot,
  setCloudFxTransportForTest,
} from "../src/server/cloudops/fx";
import { disableOvhAutoRenew, ensureOvhAutoRenewOff, ovhAutoRenewState, retryOvhAutoRenewOff } from "../src/server/cloudops/ovh-autorenew";
import { setOvhTransportForTest } from "../src/server/cloudops/ovh-client";
import { assertOvhCheckoutCost, ovhCatalogPrices, setOvhCostTransportForTest } from "../src/server/cloudops/ovh-cost";
import { assertDedicatedDatacenterAvailable, assertVpsDatacenterAvailable, readVpsDatacenterRegions } from "../src/server/cloudops/regions";
import { cloudReminderKind } from "../src/server/cloudops/renewal";
import { assertCloudOpsCheckout } from "../src/server/cloudops/sellable";

const DAY = 86_400_000;
const unit = (usd: number) => Math.round(usd * 100_000_000);
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const xml = (rate: string) => `<ExrateList><Exrate CurrencyCode="EUR" Sell="30,000.00" /><Exrate CurrencyCode="USD" CurrencyName="US DOLLAR" Buy="25,900.00" Transfer="25,930.00" Sell="${rate}" /></ExrateList>`;

const setup = (usd: number, mode = "default", promotions: unknown[] = []) => ({ phase: 0, capacities: ["installation"], interval: 0, intervalUnit: "none", price: unit(usd), tax: 0, mode, promotions });
const rent = (usd: number, interval = 1, mode = "default", phase = 1) => ({ phase, capacities: ["renew"], interval, intervalUnit: "month", repeat: { min: 1 }, price: unit(usd), tax: 0, mode, promotions: [] });
const both = (usd: number) => [setup(0), rent(usd), setup(0, "upfront12"), rent(usd * 12, 12, "upfront12")];

function vpsCatalog(usd = 10) {
  return {
    locale: { currencyCode: "USD" },
    plans: [{
      planCode: "vps-2027-model2",
      pricings: both(usd),
      addonFamilies: [
        { name: "os", mandatory: true, addons: ["option-linux", "option-windows-2027-model2"] },
        { name: "storage", mandatory: true, addons: ["option-storage-local-2027-model2", "option-storage-remote-2027"] },
        { name: "snapshot", mandatory: false, addons: ["option-snapshot"] },
      ],
    }],
    addons: [
      { planCode: "option-linux", pricings: both(0) },
      { planCode: "option-windows-2027-model2", pricings: both(9.6) },
      { planCode: "option-storage-local-2027-model2", pricings: both(0) },
      { planCode: "option-storage-remote-2027", pricings: both(5) },
      { planCode: "option-snapshot", pricings: both(3) },
    ],
  };
}

async function main() {
  assert.match(process.env.DATABASE_URL ?? "", /@(localhost|127\.0\.0\.1)[:/]/, "phase11 only runs on a local database");
  const sku = "KYN-CS-VPS2-1M";
  const fxBefore = await prisma.cloudFxSnapshot.findMany();
  const mapping = await prisma.cloudPlanMapping.findUniqueOrThrow({ where: { sku } });
  const realFetch = globalThis.fetch;
  const openAlerts = (correlationId: string) => prisma.cloudOpsAlert.count({ where: { correlationId, status: "OPEN" } });

  try {
    // Exchange rate.
    delete process.env.CLOUDOPS_FX_SOURCE;
    assert.equal(cloudFxProviderStatus().status, "ACTIVE");
    assert.equal(parseVietcombankXmlRate(xml("26,250.00")), 26250);
    assert.equal(parseVietcombankXmlRate(xml("-")), null);
    assert.equal(parseVietcombankXmlRate(xml("262.50")), null);
    assert.equal(parseVietcombankJsonRate({ Data: [{ currencyCode: "USD", sell: "26310.00" }] }), 26310);
    let calls = 0;
    const serve = (rate: string | null) => setCloudFxTransportForTest(async (url) => {
      calls += 1;
      if (rate == null) return new Response("", { status: 503 });
      return url.includes("pXML") ? new Response(xml(rate)) : json({ Data: [] });
    });
    setCloudFxTransportForTest(async (url) => (url.includes("pXML") ? new Response("", { status: 500 }) : json({ Data: [{ currencyCode: "USD", sell: "26400" }] })));
    assert.equal(await fetchVietcombankUsdSell(), 26400);

    await prisma.cloudFxSnapshot.deleteMany();
    const age = () => prisma.cloudFxSnapshot.updateMany({ data: { capturedAt: new Date(Date.now() - 2 * DAY) } });
    serve(null);
    assert.equal((await refreshCloudFxSnapshot()).snapshot, null);
    assert.equal(await openAlerts("cloudops-fx"), 1);
    serve("26,000.00");
    calls = 0;
    assert.equal((await refreshCloudFxSnapshot()).snapshot?.rateVnd, 26000);
    await refreshCloudFxSnapshot();
    assert.equal(calls, 1, "a fresh rate is not fetched again");
    assert.equal(await openAlerts("cloudops-fx"), 0);
    await age();
    serve("40,000.00");
    const rejected = await refreshCloudFxSnapshot();
    assert.equal(rejected.snapshot?.rateVnd, 26000);
    assert.equal(rejected.stale, true);
    assert.equal(await prisma.cloudOpsAlert.count({ where: { code: "FX_REJECTED", status: "OPEN" } }), 1);
    serve(null);
    calls = 0;
    await refreshCloudFxSnapshot();
    await refreshCloudFxSnapshot();
    assert.equal(calls, 2, "a failing source is not hammered");
    process.env.CLOUDOPS_FX_SOURCE = "off";
    serve("26,100.00");
    assert.equal((await refreshCloudFxSnapshot()).snapshot?.rateVnd, 26000);
    delete process.env.CLOUDOPS_FX_SOURCE;
    assert.equal((await refreshCloudFxSnapshot()).snapshot?.rateVnd, 26100);
    assert.equal(await openAlerts("cloudops-fx"), 0);
    console.log("PASS daily exchange rate");

    // Catalog cost.
    const vps = ovhCatalogPrices("vps", vpsCatalog());
    assert.equal(vps.get("KYN-CS-VPS2-1M|vps-2027-model2|new"), 1000);
    assert.equal(vps.get("KYN-CS-VPS2-1Y|vps-2027-model2|renew"), 12000);
    assert.equal(vps.get("KYN-VPSW-VPS2-1M|vps-2027-model2|new"), 1960);
    assert.equal(ovhCatalogPrices("vps", { ...vpsCatalog(), locale: { currencyCode: "EUR" } }).size, 0);
    const hosting = ovhCatalogPrices("webHosting", {
      locale: { currencyCode: "USD" },
      plans: [{ planCode: "hosting-pro", pricings: [setup(0), rent(141.48, 12, "default", 2), rent(28.68, 12)], addonFamilies: [] }],
    });
    assert.equal(hosting.get("KYN-HOST-PRO-1Y|hosting-pro|new"), 2868);
    assert.equal(hosting.get("KYN-HOST-PRO-1Y|hosting-pro|renew"), 14148);
    const promo = (usd: number, extra = {}) => ({ context: "standard", startDate: "2020-01-01T00:00:00Z", endDate: null, total: { value: unit(usd), tax: 0 }, ...extra });
    const eco = ovhCatalogPrices("eco", {
      locale: { currencyCode: "USD" },
      plans: [{
        planCode: "24adv01-v3-mum",
        pricings: [setup(118, "default", [promo(59), promo(1, { endDate: "2021-01-01T00:00:00Z" }), promo(2, { context: "voucher" })]), rent(118)],
        addonFamilies: [{ name: "memory", mandatory: true, addons: ["ram-a", "ram-b"], default: "ram-b" }],
      }],
      addons: [{ planCode: "ram-a", pricings: [rent(0)] }, { planCode: "ram-b", pricings: [rent(10)] }],
    });
    assert.equal(eco.get("KYN-DS-ADV1-1M|24adv01-v3-mum|new"), 18700);
    assert.equal(eco.get("KYN-DS-ADV1-1M|24adv01-v3-mum|renew"), 12800);

    // Cost check before payment.
    process.env.OVH_APPLICATION_KEY ||= "phase11-ak";
    process.env.OVH_APPLICATION_SECRET ||= "phase11-as";
    process.env.OVH_CONSUMER_KEY ||= "phase11-ck";
    process.env.CLOUDOPS_LIVE_PROVISION = "1";
    process.env.CLOUDOPS_LIVE_RENEWAL = "1";
    await prisma.cloudPlanMapping.update({ where: { sku }, data: { enabled: true } });
    globalThis.fetch = (async () => json({ datacenters: [{ datacenter: "YNM", linuxStatus: "available" }] })) as typeof fetch;

    type Renew = { automatic: boolean; manualPayment: boolean; deleteAtExpiration: boolean; forced: boolean; period: number };
    const services = new Map<string, { renew: Renew; canDeleteAtExpiration: boolean; mode: "manual" | "expiry" | "locked" | "down" }>();
    const puts: string[] = [];
    const addService = (name: string, mode: "manual" | "expiry" | "locked" | "down") => {
      services.set(name, { renew: { automatic: true, manualPayment: false, deleteAtExpiration: false, forced: false, period: 12 }, canDeleteAtExpiration: mode !== "locked", mode });
      return name;
    };
    setOvhTransportForTest(async (input, init) => {
      const url = String(input);
      if (url.endsWith("/auth/time")) return new Response("1700000000");
      if (url.endsWith("/me/payment/method")) return json([1]);
      const name = /\/(?:hosting\/web|dedicated\/server)\/([^/]+)\/serviceInfos$/.exec(url)?.[1] ?? "";
      const service = services.get(name);
      if (!service) return json({}, 404);
      if (init?.method !== "PUT") return json({ renew: service.renew, canDeleteAtExpiration: service.canDeleteAtExpiration });
      puts.push(name);
      const next = JSON.parse(String(init.body)).renew as Renew;
      if (service.mode === "down") return json({}, 500);
      if (!next.deleteAtExpiration && service.mode !== "manual") return json({}, 400);
      service.renew = next;
      return new Response("");
    });

    const osImage = (Array.isArray(mapping.osImages) && (mapping.osImages[0] as string)) || CLOUDOPS_PILOT_DEFAULT_OS;
    const order = { sku, quantity: 1, osImage, datacenter: "YNM" };
    const costAlert = `cloudops-cost:${sku}|vps-2027-model2|new`;
    setOvhCostTransportForTest(async () => vpsCatalog(500));
    await assert.rejects(assertCloudOpsCheckout(order), (error: Error) => /chưa nhận đơn/.test(error.message) && !/ovh|giá vốn/i.test(error.message));
    assert.equal(await openAlerts(costAlert), 1);
    await assert.rejects(assertCloudOpsCheckout({ ...order, renewal: true }), /Gia hạn cho máy này/);
    setOvhCostTransportForTest(async () => vpsCatalog(5));
    assert.equal((await assertCloudOpsCheckout(order))?.datacenter, "YNM");
    assert.equal(await openAlerts(costAlert), 0);
    assert.ok(await assertCloudOpsCheckout({ ...order, renewal: true }));
    setOvhCostTransportForTest(async () => { throw new Error("down"); });
    await assertOvhCheckoutCost({ sku, datacenter: "YNM" });
    setOvhCostTransportForTest(null);
    console.log("PASS cost check before payment");

    // Auto-renewal.
    const credentials = { applicationKey: "a", applicationSecret: "b", consumerKey: "c", endpoint: "https://ovh.test/1.0" };
    assert.equal(ovhAutoRenewState({}), "unknown");
    assert.equal(await disableOvhAutoRenew(credentials, "hosting", addService("p11-a.example", "manual")), "manual");
    assert.equal(await disableOvhAutoRenew(credentials, "dedicated", addService("p11-b.example", "expiry")), "ends_at_expiry");
    const sent = puts.length;
    assert.equal(await disableOvhAutoRenew(credentials, "dedicated", "p11-b.example"), "ends_at_expiry");
    assert.equal(puts.length, sent, "an already stopped renewal is left alone");
    assert.match(await ensureOvhAutoRenewOff(credentials, "hosting", addService("p11-c.example", "locked")), /Chưa tắt/);
    assert.equal(await openAlerts("ovh-autorenew:p11-c.example"), 1);
    assert.match(await ensureOvhAutoRenewOff(credentials, "hosting", addService("p11-d.example", "down")), /Chưa tắt/);
    addService("p11-e.example", "manual");
    await prisma.cloudOpsAlert.create({ data: { level: "warn", code: "OVH_AUTO_RENEW", message: "x", correlationId: "ovh-autorenew:p11-e.example" } });
    await retryOvhAutoRenewOff(credentials, "hosting", "p11-e.example", services.get("p11-e.example"), new Date());
    assert.equal(services.get("p11-e.example")!.renew.automatic, false);
    assert.equal(await openAlerts("ovh-autorenew:p11-e.example"), 0);
    addService("p11-f.example", "manual");
    await retryOvhAutoRenewOff(credentials, "hosting", "p11-f.example", services.get("p11-f.example"), new Date());
    assert.equal(services.get("p11-f.example")!.renew.automatic, true, "later manual changes are kept");
    console.log("PASS hosting and dedicated auto-renewal");

    // Stock.
    setOvhTransportForTest(null);
    let tries = 0;
    globalThis.fetch = (async () => { tries += 1; throw new Error("unreachable"); }) as typeof fetch;
    const stock = { planCode: "vps-2027-model3", osImage: CLOUDOPS_PILOT_DEFAULT_OS };
    assert.ok((await readVpsDatacenterRegions(stock)).regions.every((row) => !row.available));
    assert.equal(tries, 2);
    assert.equal(await assertVpsDatacenterAvailable({ ...stock, datacenter: "YNM" }), null);
    assert.equal(await assertDedicatedDatacenterAvailable({ planCode: "24adv01-v3", datacenter: "ynm" }), null);
    process.env.CLOUDOPS_LIVE_PROVISION = "0";
    assert.ok(await assertVpsDatacenterAvailable({ ...stock, datacenter: "YNM" }));
    console.log("PASS unknown stock is not sold");

    // Reminders and customer copy.
    const now = Date.now();
    const kind = (days: number, family: string, code: string) => cloudReminderKind({ expiresAt: new Date(now + days * DAY), family, sku: code }, now);
    assert.equal(kind(25, "HOSTING", "KYN-HOST-PRO-1Y"), "D30");
    assert.equal(kind(10, "DEDICATED", "KYN-DS-ADV1-1Y"), "D14");
    assert.equal(kind(5, "HOSTING", "KYN-HOST-PRO-1Y"), "D7");
    assert.equal(kind(0.5, "VPS", sku), "D1");
    assert.equal(kind(25, "VPS", "KYN-CS-VPS2-1Y"), null);
    assert.equal(kind(25, "DEDICATED", "KYN-DS-ADV1-1M"), null);
    const leak = "Giá OVHcloud khoảng 900.000đ cao hơn giá bán";
    for (const type of ["RENEW", "PROVISION", "STOP"]) {
      for (const status of ["FAILED", "UNKNOWN"]) assert.doesNotMatch(portalOperationMessage({ type, status, safeErrorMessage: leak }) ?? "", /ovh|900/i);
    }
    assert.doesNotMatch(portalOperationMessage({ type: "RENEW", status: "FAILED", safeErrorMessage: "provider detail 123" }) ?? "", /123/);
    assert.doesNotMatch(portalCustomerActionError("OVH timeout"), /ovh/i);
    assert.equal(portalOperationMessage({ type: "STOP", status: "FAILED", safeErrorMessage: "Máy chưa sẵn sàng" }), "Máy chưa sẵn sàng");
    console.log("PASS reminders and customer copy");
  } finally {
    globalThis.fetch = realFetch;
    setOvhTransportForTest(null);
    setOvhCostTransportForTest(null);
    setCloudFxTransportForTest(null);
    await prisma.cloudPlanMapping.update({ where: { sku }, data: { enabled: mapping.enabled } });
    await prisma.cloudFxSnapshot.deleteMany();
    await prisma.cloudFxSnapshot.createMany({ data: fxBefore });
    await prisma.cloudOpsAlert.deleteMany({
      where: { OR: [{ correlationId: "cloudops-fx" }, { correlationId: { startsWith: "cloudops-cost:" } }, { correlationId: { startsWith: "ovh-autorenew:p11-" } }] },
    });
  }
  console.log("CLOUDOPS_PHASE11_EXIT_PASS");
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

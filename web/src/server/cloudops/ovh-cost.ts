import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { childLogger } from "@/lib/logger";
import {
  CLOUDOPS_ORDER_SKUS,
  cloudOpsDedicatedPlanCode,
  cloudOpsOrderFamily,
  cloudOpsOrderPlanCode,
  cloudOpsSkuTermMonths,
  type CloudOpsOrderFamily,
} from "@/lib/cloudops-order";
import { openCloudOpsAlert, resolveCloudOpsAlerts } from "@/server/cloudops/alerts";
import { estimateCostVnd } from "@/server/cloudops/fx";
import { ovhCostRateVnd } from "@/server/cloudops/ovh-cart";
import { CLOUDOPS_OVH_ENDPOINT, ovhTransportMocked } from "@/server/cloudops/ovh-client";

const log = childLogger("cloudops-cost");
const FRESH_MS = 60 * 60 * 1000;
const USABLE_MS = 24 * 60 * 60 * 1000;
const RETRY_MS = 60 * 1000;
const DEDICATED_DATACENTERS = ["ynm", "sgp", "syd"];

type Row = Record<string, unknown>;
type CatalogKind = "vps" | "eco" | "webHosting";
type CostTransport = (url: string) => Promise<unknown>;

const cache = new Map<CatalogKind, { at: number; prices: Map<string, number> }>();
const loading = new Map<CatalogKind, Promise<Map<string, number> | null>>();
const failedAt = new Map<CatalogKind, number>();
let testTransport: CostTransport | null = null;

export function setOvhCostTransportForTest(next: CostTransport | null) {
  testTransport = next;
  cache.clear();
  loading.clear();
  failedAt.clear();
}

function rows(value: unknown): Row[] {
  return Array.isArray(value) ? value.filter((item): item is Row => Boolean(item) && typeof item === "object") : [];
}

function str(value: unknown) {
  return typeof value === "string" ? value : "";
}

function num(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function has(row: Row, capacity: string) {
  return Array.isArray(row.capacities) && row.capacities.includes(capacity);
}

function withTax(row: Row, priceKey: string) {
  return num(row[priceKey]) + num(row.tax);
}

/** Price after promotions that apply to every buyer. */
function effectivePrice(row: Row, now: number) {
  let best = withTax(row, "price");
  for (const promo of rows(row.promotions)) {
    if (promo.context !== "standard" || promo.isForTestingPurpose === true || promo.isGlobalQuantityLimited === true) continue;
    if (Array.isArray(promo.customFieldValues) && promo.customFieldValues.length > 0) continue;
    const start = Date.parse(str(promo.startDate));
    const end = Date.parse(str(promo.endDate));
    if ((Number.isFinite(start) && start > now) || (Number.isFinite(end) && end <= now)) continue;
    const total = promo.total as Row | null | undefined;
    if (!total || typeof total.value !== "number" || total.value < 0) continue;
    best = Math.min(best, withTax(total, "value"));
  }
  return best;
}

/** Catalog units charged for `months` in one pricing mode, or null when the mode does not fit. */
function modeCost(item: Row, mode: string, months: number, renewal: boolean, now: number) {
  const pricings = rows(item.pricings).filter((row) => row.mode === mode);
  const renews = pricings
    .filter((row) => has(row, "renew") && row.intervalUnit === "month" && num(row.interval) > 0)
    .sort((a, b) => num(a.phase) - num(b.phase));
  const phase = renewal ? renews[renews.length - 1] : renews[0];
  if (!phase || typeof phase.price !== "number") return null;
  const interval = num(phase.interval);
  if (months % interval !== 0) return null;
  const setup = renewal ? 0 : pricings.filter((row) => has(row, "installation")).reduce((sum, row) => sum + effectivePrice(row, now), 0);
  return setup + effectivePrice(phase, now) * (months / interval);
}

function planMode(kind: CatalogKind, plan: Row, months: number) {
  const candidates = months === 1 ? ["default"] : kind === "vps" ? [`upfront${months}`] : [`upfront${months}`, "default"];
  return candidates.find((mode) =>
    rows(plan.pricings).some((row) => {
      if (row.mode !== mode || !has(row, "renew") || row.intervalUnit !== "month") return false;
      const repeat = num((row.repeat as Row | undefined)?.min) || 1;
      return num(row.interval) * repeat === months;
    }),
  );
}

function planCost(kind: CatalogKind, plan: Row, addons: Map<string, Row>, family: CloudOpsOrderFamily, months: number, renewal: boolean) {
  const mode = planMode(kind, plan, months);
  if (!mode) return null;
  const now = Date.now();
  const base = modeCost(plan, mode, months, renewal, now);
  if (base == null || base <= 0) return null;
  let total = base;
  for (const group of rows(plan.addonFamilies)) {
    if (group.mandatory !== true) continue;
    const name = str(group.name);
    let codes = Array.isArray(group.addons) ? group.addons.map(str) : [];
    if (kind === "vps" && name === "os") codes = codes.filter((code) => code.includes(family === "windows" ? "windows" : "linux"));
    else if (kind !== "vps" && str(group.default)) codes = [str(group.default)];
    else if (kind === "vps" && name === "storage" && codes.some((code) => code.includes("local"))) {
      codes = codes.filter((code) => code.includes("local"));
    }
    const costs = codes.flatMap((code) => {
      const addon = addons.get(code);
      const cost = addon ? modeCost(addon, mode, months, renewal, now) : null;
      return cost == null ? [] : [cost];
    });
    if (costs.length === 0) return null;
    total += Math.min(...costs);
  }
  return Math.round(total / 1_000_000);
}

function catalogKind(family: CloudOpsOrderFamily): CatalogKind {
  return family === "dedicated" ? "eco" : family === "hosting" ? "webHosting" : "vps";
}

function priceKey(sku: string, planCode: string, renewal: boolean) {
  return `${sku}|${planCode}|${renewal ? "renew" : "new"}`;
}

/** USD cents for every sold SKU found in one public catalog. */
export function ovhCatalogPrices(kind: CatalogKind, catalog: unknown) {
  const body = (catalog ?? {}) as Row;
  const currency = str((body.locale as Row | undefined)?.currencyCode).toUpperCase();
  const prices = new Map<string, number>();
  if (currency !== "USD") return prices;
  const plans = new Map(rows(body.plans).map((row) => [str(row.planCode), row]));
  const addons = new Map(rows(body.addons).map((row) => [str(row.planCode), row]));
  for (const sku of CLOUDOPS_ORDER_SKUS) {
    const family = cloudOpsOrderFamily(sku);
    const months = cloudOpsSkuTermMonths(sku);
    if (!family || !months || catalogKind(family) !== kind) continue;
    const codes = family === "dedicated"
      ? DEDICATED_DATACENTERS.map((code) => cloudOpsDedicatedPlanCode(sku, code))
      : [cloudOpsOrderPlanCode(sku)];
    for (const code of codes) {
      const plan = code ? plans.get(code) : undefined;
      if (!code || !plan) continue;
      for (const renewal of [false, true]) {
        const cents = planCost(kind, plan, addons, family, months, renewal);
        if (cents != null && cents > 0) prices.set(priceKey(sku, code, renewal), cents);
      }
    }
  }
  return prices;
}

async function fetchCatalog(url: string) {
  if (testTransport) return testTransport(url);
  const response = await fetch(url, { signal: AbortSignal.timeout(12_000), cache: "no-store" });
  if (!response.ok) throw new Error(`OVH catalog read failed (${response.status})`);
  return response.json() as Promise<unknown>;
}

async function catalogPrices(kind: CatalogKind) {
  const cached = cache.get(kind);
  const age = cached ? Date.now() - cached.at : Infinity;
  if (cached && age < FRESH_MS) return cached.prices;
  const usable = cached && age < USABLE_MS ? cached.prices : null;
  if (Date.now() - (failedAt.get(kind) ?? 0) < RETRY_MS) return usable;
  let pending = loading.get(kind);
  if (!pending) {
    pending = fetchCatalog(`${CLOUDOPS_OVH_ENDPOINT}/order/catalog/public/${kind}?ovhSubsidiary=WE`)
      .then((body) => {
        const prices = ovhCatalogPrices(kind, body);
        if (prices.size === 0) throw new Error("OVH catalog has no sold plan");
        cache.set(kind, { at: Date.now(), prices });
        failedAt.delete(kind);
        return prices;
      })
      .catch((error) => {
        failedAt.set(kind, Date.now());
        log.warn({ kind, err: error instanceof Error ? error.message : "catalog failed" }, "cloudops cost catalog unavailable");
        return usable;
      })
      .finally(() => loading.delete(kind));
    loading.set(kind, pending);
  }
  return usable ?? pending;
}

/**
 * Refuses an order whose provider cost is above the sale price before the customer pays.
 * Provisioning still checks the exact cart total, so an unreadable catalog does not block sales.
 */
export async function assertOvhCheckoutCost(input: { sku: string; datacenter: string; renewal?: boolean }) {
  if (ovhTransportMocked() && !testTransport) return;
  const family = cloudOpsOrderFamily(input.sku);
  if (!family) return;
  const renewal = input.renewal === true;
  const planCode = family === "dedicated" ? cloudOpsDedicatedPlanCode(input.sku, input.datacenter) : cloudOpsOrderPlanCode(input.sku);
  if (!planCode) return;
  const prices = await catalogPrices(catalogKind(family));
  const cents = prices?.get(priceKey(input.sku, planCode, renewal));
  if (!cents) {
    if (prices) log.warn({ sku: input.sku, planCode }, "cloudops cost missing from catalog");
    return;
  }
  const variant = await prisma.productVariant.findFirst({ where: { sku: input.sku }, select: { priceVnd: true } });
  if (!variant) return;
  const costVnd = estimateCostVnd(cents, await ovhCostRateVnd());
  const correlationId = `cloudops-cost:${priceKey(input.sku, planCode, renewal)}`;
  if (costVnd <= variant.priceVnd) {
    await resolveCloudOpsAlerts(correlationId);
    return;
  }
  await openCloudOpsAlert({
    level: "error",
    code: "OVH_COST_ABOVE_SALE",
    message: `${input.sku} (${planCode}): giá vốn OVHcloud khoảng ${costVnd.toLocaleString("vi-VN")}đ cao hơn giá bán ${variant.priceVnd.toLocaleString("vi-VN")}đ. Đã chặn đơn ${renewal ? "gia hạn" : "mới"}.`,
    correlationId,
  });
  throw renewal
    ? new AppError("Gia hạn cho máy này tạm thời chưa mở. Vui lòng liên hệ hỗ trợ.", 409, "RENEW_UNAVAILABLE")
    : new AppError("Gói này tạm thời chưa nhận đơn mới. Vui lòng thử lại sau.", 409, "CLOUD_UNAVAILABLE");
}

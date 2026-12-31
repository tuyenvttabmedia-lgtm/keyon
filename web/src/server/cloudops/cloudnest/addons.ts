import { prisma } from "@/lib/db";
import {
  CLOUD_VN_ADDONS_NONE,
  cloudVnAddonsEmpty,
  cloudVnBackupLabel,
  cloudVnEffectiveResources,
  cloudVnRegionLabel,
  type CloudVnAddonKey,
  type CloudVnAddonPrices,
  type CloudVnAddons,
  type CloudVnRegion,
} from "@/lib/cloudops-vn-addons";
import {
  cloudOpsVnAddonChargeVnd,
  cloudOpsVnMarkedUpSaleVnd,
  cloudOpsVnOsFor,
  parseCloudOpsVnSku,
  type CloudOpsVnTerm,
} from "@/lib/cloudops-vn";
import { CLOUDOPS_CLOUDNEST_ACCOUNT_ID } from "@/lib/cloudops-providers";
import { cloudNestCall } from "@/server/cloudops/providers/cloudnest-client";
import { readCloudProviderSecret } from "@/server/cloudops/providers/secrets";

export type CloudVnAddonRates = {
  cpu: number;
  ramGb: number;
  diskGb: number;
  ip: number;
  backup7: number;
  backup30: number;
};

export type CloudVnRegionOffer = {
  code: "auto" | "hcm" | "hn";
  label: string;
  surchargeVnd: number;
  note: string;
};

type Catalog = { rates: CloudVnAddonRates; regions: CloudVnRegionOffer[]; at: number };
/** Rates as published. Null means the provider did not list that item. */
type Published = { rates: Record<keyof CloudVnAddonRates, number | null>; surcharges: Partial<Record<CloudVnRegion, number>> };

/** Reference rates for machines already sold, used when the provider omits a rate. */
const REFERENCE_RATES: CloudVnAddonRates = { cpu: 27_000, ramGb: 27_000, diskGb: 1_800, ip: 45_000, backup7: 500, backup30: 700 };
const REFERENCE_REGION_SURCHARGE = 10_000;

let cached: { catalog: Catalog | null; published: Published; at: number } | null = null;
let lastPublished: Published | null = null;
let failedAt = 0;
const CACHE_MS = 5 * 60_000;
const RETRY_MS = 30_000;

export function resetCloudVnAddonCacheForTest() {
  cached = null;
  lastPublished = null;
  failedAt = 0;
}

function rec(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function money(value: unknown) {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : null;
}

async function liveCredentials() {
  const secret = await readCloudProviderSecret(CLOUDOPS_CLOUDNEST_ACCOUNT_ID, "API_KEY");
  if (!secret) return null;
  return { apiKey: secret.value, mode: secret.mode };
}

async function loadCatalog() {
  if (cached && Date.now() - cached.at < CACHE_MS) return cached;
  if (failedAt && Date.now() - failedAt < RETRY_MS) return null;
  const credentials = await liveCredentials();
  if (!credentials) return null;
  try {
    const [addons, regions] = await Promise.all([
      cloudNestCall(credentials, "GET", "/api/v1/addons"),
      cloudNestCall(credentials, "GET", "/api/v1/regions"),
    ]);
    const table = rec(addons.body.addons);
    const published: Published = {
      rates: {
        cpu: money(table.extra_cpu),
        ramGb: money(table.extra_ram_gb),
        diskGb: money(table.extra_disk_gb),
        ip: money(table.extra_ip),
        backup7: money(table.backup7),
        backup30: money(table.backup30),
      },
      surcharges: {},
    };
    const rows = Array.isArray(regions.body.regions) ? regions.body.regions : [];
    const offers: CloudVnRegionOffer[] = [{ code: "auto", label: "Tự động", surchargeVnd: 0, note: "Đặt máy ở nơi còn chỗ" }];
    for (const item of rows) {
      const row = rec(item);
      const code = row.code === "hcm" || row.code === "hn" ? row.code : null;
      const surcharge = money(row.surcharge_vnd);
      if (!code || surcharge == null) continue;
      published.surcharges[code] = surcharge;
      if (row.selectable !== true) continue;
      if (row.state !== "open" && row.state !== "near") continue;
      offers.push({
        code,
        label: cloudVnRegionLabel(code),
        surchargeVnd: surcharge,
        note: row.state === "near" ? "Còn ít chỗ" : "",
      });
    }
    const at = Date.now();
    const complete = Object.values(published.rates).every((value) => value != null);
    cached = { catalog: complete ? { rates: published.rates as CloudVnAddonRates, regions: offers, at } : null, published, at };
    lastPublished = published;
    failedAt = 0;
    return cached;
  } catch {
    failedAt = Date.now();
    return null;
  }
}

export async function readCloudVnAddonCatalog(): Promise<Catalog | null> {
  return (await loadCatalog())?.catalog ?? null;
}

/** True when the chosen fixed region is known but has no room for a new machine. */
export async function cloudVnRegionFull(region: CloudVnRegion) {
  if (region === "auto") return false;
  const catalog = await readCloudVnAddonCatalog();
  return Boolean(catalog && !catalog.regions.some((row) => row.code === region));
}

export function cloudVnAddonMonthlyVnd(
  plan: { diskGb: number },
  addons: CloudVnAddons,
  rates: CloudVnAddonRates,
  regionSurchargeVnd: number,
) {
  const diskGb = plan.diskGb + addons.addDiskGb;
  const backup = addons.backup === "7d" ? rates.backup7 : addons.backup === "30d" ? rates.backup30 : 0;
  return (
    addons.addCpu * rates.cpu +
    addons.addRamGb * rates.ramGb +
    addons.addDiskGb * rates.diskGb +
    addons.addIp * rates.ip +
    diskGb * backup +
    regionSurchargeVnd
  );
}

export function cloudVnAddonSaleVnd(monthlyVnd: number, term: CloudOpsVnTerm) {
  return cloudOpsVnMarkedUpSaleVnd(cloudOpsVnAddonChargeVnd(monthlyVnd, term));
}

export async function priceCloudVnAddons(sku: string, addons: CloudVnAddons) {
  const parsed = parseCloudOpsVnSku(sku);
  if (!parsed) return null;
  if (cloudVnAddonsEmpty(addons)) {
    return { monthlyVnd: 0, chargeVnd: 0, saleVnd: 0, regionLabel: cloudVnRegionLabel("auto") };
  }
  const catalog = await readCloudVnAddonCatalog();
  if (!catalog) return null;
  const region = catalog.regions.find((row) => row.code === addons.region);
  if (!region) return null;
  const monthlyVnd = cloudVnAddonMonthlyVnd(parsed.plan, addons, catalog.rates, region.surchargeVnd);
  return {
    monthlyVnd,
    chargeVnd: cloudOpsVnAddonChargeVnd(monthlyVnd, parsed.term),
    saleVnd: cloudVnAddonSaleVnd(monthlyVnd, parsed.term),
    regionLabel: region.code === "auto" ? "Việt Nam" : region.label,
  };
}

/**
 * Add-on price for a machine already sold or paid for. Free capacity in its region does not matter,
 * and a rate the provider stops publishing falls back to the last known one.
 */
export async function priceCloudVnSoldAddons(sku: string, addons: CloudVnAddons) {
  const parsed = parseCloudOpsVnSku(sku);
  if (!parsed) return null;
  const regionLabel = cloudVnRegionLabel(addons.region);
  if (cloudVnAddonsEmpty(addons)) return { monthlyVnd: 0, chargeVnd: 0, saleVnd: 0, regionLabel };
  const published = (await loadCatalog())?.published ?? lastPublished;
  const rates = { ...REFERENCE_RATES };
  for (const key of Object.keys(rates) as Array<keyof CloudVnAddonRates>) {
    rates[key] = published?.rates[key] ?? REFERENCE_RATES[key];
  }
  const surcharge = addons.region === "auto" ? 0 : (published?.surcharges[addons.region] ?? REFERENCE_REGION_SURCHARGE);
  const monthlyVnd = cloudVnAddonMonthlyVnd(parsed.plan, addons, rates, surcharge);
  return {
    monthlyVnd,
    chargeVnd: cloudOpsVnAddonChargeVnd(monthlyVnd, parsed.term),
    saleVnd: cloudVnAddonSaleVnd(monthlyVnd, parsed.term),
    regionLabel,
  };
}

/** Customer-facing price of each add-on for one term. */
export async function cloudVnAddonPrices(sku: string, addons: CloudVnAddons): Promise<CloudVnAddonPrices | null> {
  const parsed = parseCloudOpsVnSku(sku);
  const catalog = parsed ? await readCloudVnAddonCatalog() : null;
  if (!parsed || !catalog) return null;
  const { rates } = catalog;
  const sale = (monthly: number) => cloudVnAddonSaleVnd(monthly, parsed.term);
  const diskGb = parsed.plan.diskGb + addons.addDiskGb;
  const surcharge = catalog.regions.find((row) => row.code === addons.region)?.surchargeVnd ?? 0;
  const items: Array<{ key: CloudVnAddonKey; label: string; monthly: number }> = [
    { key: "addCpu", label: `+${addons.addCpu} vCPU`, monthly: addons.addCpu * rates.cpu },
    { key: "addRamGb", label: `+${addons.addRamGb} GB RAM`, monthly: addons.addRamGb * rates.ramGb },
    { key: "addDiskGb", label: `+${addons.addDiskGb} GB ổ cứng`, monthly: addons.addDiskGb * rates.diskGb },
    { key: "addIp", label: `+${addons.addIp} IPv4`, monthly: addons.addIp * rates.ip },
    { key: "backup", label: cloudVnBackupLabel(addons.backup), monthly: addons.backup === "7d" ? diskGb * rates.backup7 : addons.backup === "30d" ? diskGb * rates.backup30 : 0 },
    { key: "region", label: `Khu vực ${cloudVnRegionLabel(addons.region)}`, monthly: surcharge },
  ].filter((item) => item.monthly > 0) as Array<{ key: CloudVnAddonKey; label: string; monthly: number }>;
  // The total is rounded once, so each line takes its share of that rounded total.
  const monthlyTotal = items.reduce((sum, item) => sum + item.monthly, 0);
  const total = sale(monthlyTotal);
  let running = 0;
  let given = 0;
  const lines = items.map((item) => {
    running += item.monthly;
    const upTo = running === monthlyTotal ? total : Math.round((total * running) / monthlyTotal / 1_000) * 1_000;
    const priceVnd = upTo - given;
    given = upTo;
    return { key: item.key, label: item.label, priceVnd };
  });
  return {
    unit: { addCpu: sale(rates.cpu), addRamGb: sale(rates.ramGb), addDiskGb: sale(rates.diskGb * 10), addIp: sale(rates.ip) },
    backup: { "7d": sale(diskGb * rates.backup7), "30d": sale(diskGb * rates.backup30) },
    region: Object.fromEntries(catalog.regions.map((row) => [row.code, sale(row.surchargeVnd)])),
    lines,
  };
}

export function cloudVnOsChoices(
  sku: string,
  mappingImages: string[],
  addons: Pick<CloudVnAddons, "addCpu" | "addRamGb" | "addDiskGb">,
) {
  const parsed = parseCloudOpsVnSku(sku);
  if (!parsed) return [];
  const base = new Set(cloudOpsVnOsFor(parsed.plan, parsed.family).map((os) => os.label));
  const fit = cloudOpsVnOsFor(cloudVnEffectiveResources(parsed.plan, addons), parsed.family);
  return fit
    .filter((os) => mappingImages.includes(os.label) || !base.has(os.label))
    .map((os) => os.label);
}

export async function readCloudVnOrderConfig(orderItemId: string): Promise<CloudVnAddons> {
  const row = await prisma.cloudVnOrderConfig.findUnique({ where: { orderItemId } });
  return row ? cloudVnOrderAddons(row) : { ...CLOUD_VN_ADDONS_NONE };
}

export async function readCloudVnOrderConfigs(orderItemIds: string[]) {
  const rows = orderItemIds.length ? await prisma.cloudVnOrderConfig.findMany({ where: { orderItemId: { in: orderItemIds } } }) : [];
  return new Map(rows.map((row) => [row.orderItemId, cloudVnOrderAddons(row)]));
}

export function cloudVnOrderAddons(input: ProviderAddonFields): CloudVnAddons {
  return {
    addCpu: input.addCpu ?? 0,
    addRamGb: input.addRamGb ?? 0,
    addDiskGb: input.addDiskGb ?? 0,
    addIp: input.addIp ?? 0,
    backup: input.backup === "7d" || input.backup === "30d" ? input.backup : "",
    region: input.region === "hcm" || input.region === "hn" ? input.region : "auto",
  };
}

type ProviderAddonFields = {
  addCpu?: number;
  addRamGb?: number;
  addDiskGb?: number;
  addIp?: number;
  backup?: string;
  region?: string;
};

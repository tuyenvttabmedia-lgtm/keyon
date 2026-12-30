import { prisma } from "@/lib/db";
import {
  CLOUD_VN_ADDONS_NONE,
  cloudVnAddonsEmpty,
  cloudVnEffectiveResources,
  cloudVnRegionLabel,
  type CloudVnAddons,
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

let cached: Catalog | null = null;
const CACHE_MS = 5 * 60_000;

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

export async function readCloudVnAddonCatalog(): Promise<Catalog | null> {
  if (cached && Date.now() - cached.at < CACHE_MS) return cached;
  const credentials = await liveCredentials();
  if (!credentials) return null;
  try {
    const [addons, regions] = await Promise.all([
      cloudNestCall(credentials, "GET", "/api/v1/addons"),
      cloudNestCall(credentials, "GET", "/api/v1/regions"),
    ]);
    const table = rec(addons.body.addons);
    const rates: CloudVnAddonRates = {
      cpu: money(table.extra_cpu) ?? -1,
      ramGb: money(table.extra_ram_gb) ?? -1,
      diskGb: money(table.extra_disk_gb) ?? -1,
      ip: money(table.extra_ip) ?? -1,
      backup7: money(table.backup7) ?? -1,
      backup30: money(table.backup30) ?? -1,
    };
    if (Object.values(rates).some((value) => value < 0)) return null;
    const rows = Array.isArray(regions.body.regions) ? regions.body.regions : [];
    const offers: CloudVnRegionOffer[] = [{ code: "auto", label: "Tự động", surchargeVnd: 0, note: "Đặt máy ở nơi còn chỗ" }];
    for (const item of rows) {
      const row = rec(item);
      const code = row.code === "hcm" || row.code === "hn" ? row.code : null;
      const surcharge = money(row.surcharge_vnd);
      if (!code || surcharge == null || row.selectable !== true) continue;
      if (row.state !== "open" && row.state !== "near") continue;
      offers.push({
        code,
        label: cloudVnRegionLabel(code),
        surchargeVnd: surcharge,
        note: row.state === "near" ? "Còn ít chỗ" : "",
      });
    }
    cached = { rates, regions: offers, at: Date.now() };
    return cached;
  } catch {
    return null;
  }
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
  if (!row) return { ...CLOUD_VN_ADDONS_NONE };
  return {
    addCpu: row.addCpu,
    addRamGb: row.addRamGb,
    addDiskGb: row.addDiskGb,
    addIp: row.addIp,
    backup: row.backup === "7d" || row.backup === "30d" ? row.backup : "",
    region: row.region === "hcm" || row.region === "hn" ? row.region : "auto",
  };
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

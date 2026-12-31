import {
  CLOUDOPS_PILOT_DATACENTER,
  CLOUDOPS_PILOT_DEFAULT_OS,
  CLOUDOPS_PILOT_PLAN_CODE,
  isCloudOpsLinuxPlanCode,
} from "@/lib/cloudops-pilot";
import { CLOUDOPS_WINDOWS_DEFAULT_OS } from "@/lib/cloudops-order";
import {
  cloudOpsRegionLabel,
  defaultCloudOpsRegion,
  isCloudOpsVpsDatacenter,
  normalizeCloudOpsVpsDatacenter,
  sortCloudOpsRegions,
  type CloudOpsRegionOption,
} from "@/lib/cloudops-regions";
import { cloudOpsLiveProvisionEnabled } from "@/server/cloudops/gates";
import { CLOUDOPS_OVH_ENDPOINT, ovhTransportMocked } from "@/server/cloudops/ovh-client";

const WINDOWS_OS = CLOUDOPS_WINDOWS_DEFAULT_OS;
const DEDICATED_SELL_DATACENTERS = ["ynm", "sgp", "syd"] as const;

type CacheEntry<T> = { at: number; value: T };

const vpsCache = new Map<string, CacheEntry<CloudOpsRegionOption[]>>();
let dedicatedCache: CacheEntry<CloudOpsRegionOption[]> | null = null;

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

/** Live sales need confirmed stock. The Mumbai fallback only serves environments without live provisioning. */
function fallbackAllowed() {
  return !cloudOpsLiveProvisionEnabled() || ovhTransportMocked();
}

async function ovhPublicGet(path: string): Promise<unknown> {
  try {
    return await ovhPublicGetOnce(path);
  } catch (error) {
    if (fallbackAllowed() || (error instanceof Error && (error.name === "TimeoutError" || /\(4\d\d\)/.test(error.message)))) throw error;
    return ovhPublicGetOnce(path);
  }
}

async function ovhPublicGetOnce(path: string): Promise<unknown> {
  const response = await fetch(`${CLOUDOPS_OVH_ENDPOINT}${path}`, {
    method: "GET",
    signal: AbortSignal.timeout(20_000),
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`OVH public read failed (${response.status})`);
  }
  return response.json() as Promise<unknown>;
}

function fallbackVpsRegions(): CloudOpsRegionOption[] {
  return sortCloudOpsRegions(
    ["YNM", "SGP", "SYD", "BHS", "DE", "GRA", "SBG", "UK", "WAW", "EU-SOUTH-MIL", "EU-WEST-RBX"].map((code) => ({
      code,
      label: cloudOpsRegionLabel(code),
      available: code === CLOUDOPS_PILOT_DATACENTER && fallbackAllowed(),
    })),
  );
}

function mergeRegion(map: Map<string, CloudOpsRegionOption>, code: string, available: boolean) {
  const normalized = code.trim();
  if (!normalized) return;
  const current = map.get(normalized);
  map.set(normalized, {
    code: normalized,
    label: cloudOpsRegionLabel(normalized),
    available: Boolean(current?.available || available),
  });
}

export async function readVpsDatacenterRegions(input: {
  planCode?: string;
  osImage?: string;
  family?: "linux" | "windows";
}): Promise<{ regions: CloudOpsRegionOption[]; live: boolean }> {
  const family = input.family ?? "linux";
  const osImage = (input.osImage ?? (family === "windows" ? WINDOWS_OS : CLOUDOPS_PILOT_DEFAULT_OS)).trim();
  const planCode = (input.planCode ?? CLOUDOPS_PILOT_PLAN_CODE).trim();
  const cacheKey = `${family}:${planCode}:${osImage}`;
  const cached = vpsCache.get(cacheKey);
  if (cached && Date.now() - cached.at < 60_000) {
    return { regions: cached.value, live: true };
  }

  try {
    const plans = [planCode];
    const queryOs = family === "windows" ? osImage || WINDOWS_OS : osImage;
    const merged = new Map<string, CloudOpsRegionOption>();
    for (const plan of plans) {
      const path =
        `/vps/order/rule/datacenter?ovhSubsidiary=WE&planCode=${encodeURIComponent(plan)}` +
        `&os=${encodeURIComponent(queryOs)}`;
      const body = asRecord(await ovhPublicGet(path));
      const rows = Array.isArray(body?.datacenters) ? body.datacenters : [];
      for (const item of rows) {
        const row = asRecord(item);
        const code = normalizeCloudOpsVpsDatacenter(asString(row?.datacenter));
        if (!isCloudOpsVpsDatacenter(code)) continue;
        const status = family === "windows" ? asString(row?.windowsStatus) : asString(row?.linuxStatus) || asString(row?.status);
        mergeRegion(merged, code, status === "available");
      }
    }
    const regions = sortCloudOpsRegions([...merged.values()]);
    if (regions.length === 0) throw new Error("empty datacenter list");
    vpsCache.set(cacheKey, { at: Date.now(), value: regions });
    return { regions, live: true };
  } catch {
    return { regions: fallbackVpsRegions(), live: false };
  }
}

const dedicatedPlanCache = new Map<string, CacheEntry<CloudOpsRegionOption[]>>();

/** Only the default memory and storage are ordered, so only that configuration counts as stock. */
export function dedicatedBaseConfig(planBase: string) {
  return {
    memory: planBase === "24adv01-v3" ? "ram-32g-on-die-ecc-5200" : "ram-64g-on-die-ecc-5200",
    storage: "softraid-2x960nvme-pcie-gen4",
  };
}

export async function readDedicatedPlanRegions(planBase: string): Promise<{ regions: CloudOpsRegionOption[]; live: boolean }> {
  const base = planBase.trim();
  if (!/^24adv0[1-4]-v3$/.test(base)) {
    return { regions: [], live: false };
  }
  const cached = dedicatedPlanCache.get(base);
  if (cached && Date.now() - cached.at < 60_000) return { regions: cached.value, live: true };
  try {
    const config = dedicatedBaseConfig(base);
    const regions: CloudOpsRegionOption[] = await Promise.all(DEDICATED_SELL_DATACENTERS.map(async (code) => {
      const planCode = code === "ynm" ? `${base}-mum` : `${base}-${code}`;
      const body = await ovhPublicGet(
        `/dedicated/server/datacenter/availabilities?planCode=${planCode}&memory=${config.memory}&storage=${config.storage}`,
      );
      const rows = Array.isArray(body) ? body : [];
      let available = false;
      for (const item of rows) {
        const row = asRecord(item);
        if (asString(row?.planCode) !== planCode) continue;
        if (asString(row?.memory) !== config.memory || asString(row?.storage) !== config.storage) continue;
        const datacenters = Array.isArray(row?.datacenters) ? row.datacenters : [];
        for (const entry of datacenters) {
          const dc = asRecord(entry);
          if (asString(dc?.datacenter).toLowerCase() !== code) continue;
          const availability = asString(dc?.availability).toLowerCase();
          if (availability && availability !== "unavailable" && availability !== "unknown") available = true;
        }
      }
      return { code, label: cloudOpsRegionLabel(code), available };
    }));
    const sorted = sortCloudOpsRegions(regions);
    dedicatedPlanCache.set(base, { at: Date.now(), value: sorted });
    return { regions: sorted, live: true };
  } catch {
    return {
      live: false,
      regions: DEDICATED_SELL_DATACENTERS.map((code) => ({
        code,
        label: cloudOpsRegionLabel(code),
        available: code === "ynm" && fallbackAllowed(),
      })),
    };
  }
}

export async function assertDedicatedDatacenterAvailable(input: { planCode: string; datacenter: string }) {
  const offer = await readDedicatedPlanRegions(input.planCode);
  const code = input.datacenter.trim().toLowerCase();
  const match = offer.regions.find((item) => item.code === code);
  if (!match) return null;
  if (!offer.live) return code === "ynm" && fallbackAllowed() ? match : null;
  return match.available ? match : null;
}

export async function readDedicatedDatacenterRegions(): Promise<{ regions: CloudOpsRegionOption[]; live: boolean }> {
  if (dedicatedCache && Date.now() - dedicatedCache.at < 5 * 60_000) {
    return { regions: dedicatedCache.value, live: true };
  }
  try {
    const body = await ovhPublicGet("/dedicated/server/datacenter/availabilities");
    const rows = Array.isArray(body) ? body : [];
    const merged = new Map<string, CloudOpsRegionOption>();
    for (const item of rows) {
      const row = asRecord(item);
      const datacenters = Array.isArray(row?.datacenters) ? row.datacenters : [];
      for (const entry of datacenters) {
        const dc = asRecord(entry);
        const code = asString(dc?.datacenter).toLowerCase();
        if (!code) continue;
        const availability = asString(dc?.availability).toLowerCase();
        mergeRegion(merged, code, Boolean(availability && availability !== "unavailable"));
      }
    }
    // Paris and Milan expose several halls. Keep one customer choice per city.
    const byLabel = new Map<string, CloudOpsRegionOption>();
    for (const region of merged.values()) {
      const current = byLabel.get(region.label);
      if (!current || (!current.available && region.available)) {
        byLabel.set(region.label, {
          code: region.label,
          label: region.label,
          available: region.available,
        });
      }
    }
    const regions = sortCloudOpsRegions([...byLabel.values()]);
    if (regions.length === 0) throw new Error("empty dedicated datacenter list");
    dedicatedCache = { at: Date.now(), value: regions };
    return { regions, live: true };
  } catch {
    return {
      live: false,
      regions: sortCloudOpsRegions(
        ["Mumbai", "Singapore", "Sydney", "Frankfurt", "London", "Warsaw"].map((label) => ({
          code: label,
          label,
          available: true,
        })),
      ),
    };
  }
}

export async function assertVpsDatacenterAvailable(input: {
  datacenter: string;
  osImage: string;
  planCode?: string;
  family?: "linux" | "windows";
}) {
  const code = normalizeCloudOpsVpsDatacenter(input.datacenter);
  if (!isCloudOpsVpsDatacenter(code)) return null;
  const family = input.family ?? "linux";
  const planCode = input.planCode ?? CLOUDOPS_PILOT_PLAN_CODE;
  if (family === "linux" && input.planCode && !isCloudOpsLinuxPlanCode(input.planCode)) return null;
  const offer = await readVpsDatacenterRegions({
    planCode,
    osImage: input.osImage,
    family,
  });
  const match = offer.regions.find((item) => item.code === code);
  if (!match) return null;
  if (!offer.live) return code === CLOUDOPS_PILOT_DATACENTER && fallbackAllowed() ? match : null;
  return match.available ? match : null;
}

export function pickDefaultRegion(regions: CloudOpsRegionOption[]) {
  return defaultCloudOpsRegion(regions);
}

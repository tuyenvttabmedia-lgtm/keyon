import {
  CLOUDOPS_PILOT_DATACENTER,
  CLOUDOPS_PILOT_DEFAULT_OS,
  CLOUDOPS_PILOT_PLAN_CODE,
} from "@/lib/cloudops-pilot";
import {
  cloudOpsRegionLabel,
  defaultCloudOpsRegion,
  isCloudOpsVpsDatacenter,
  normalizeCloudOpsVpsDatacenter,
  sortCloudOpsRegions,
  type CloudOpsRegionOption,
} from "@/lib/cloudops-regions";
import { CLOUDOPS_OVH_ENDPOINT } from "@/server/cloudops/ovh-client";

const WINDOWS_OS = "Windows Server 2022 Standard (Desktop)";
const WINDOWS_PLANS = ["vps-2027-model1", "vps-2027-model2", "vps-2027-model3", "vps-2027-model4"] as const;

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

async function ovhPublicGet(path: string): Promise<unknown> {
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
      available: code === CLOUDOPS_PILOT_DATACENTER,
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
    const plans = family === "windows" ? [...WINDOWS_PLANS] : [planCode];
    const queryOs = family === "windows" ? WINDOWS_OS : osImage;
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
}) {
  const code = normalizeCloudOpsVpsDatacenter(input.datacenter);
  if (!isCloudOpsVpsDatacenter(code)) return null;
  const offer = await readVpsDatacenterRegions({
    planCode: input.planCode ?? CLOUDOPS_PILOT_PLAN_CODE,
    osImage: input.osImage,
    family: "linux",
  });
  const match = offer.regions.find((item) => item.code === code);
  if (!match) return null;
  if (!offer.live) return code === CLOUDOPS_PILOT_DATACENTER ? match : null;
  return match.available ? match : null;
}

export function pickDefaultRegion(regions: CloudOpsRegionOption[]) {
  return defaultCloudOpsRegion(regions, CLOUDOPS_PILOT_DATACENTER);
}

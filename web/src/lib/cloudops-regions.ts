/**
 * Customer-facing datacenter labels for CloudOps.
 * Codes come from the OVHcloud WE catalog and availability APIs.
 */

export type CloudOpsRegionOption = {
  code: string;
  label: string;
  available: boolean;
};

const VPS_DATACENTER_LABELS: Record<string, string> = {
  YNM: "Mumbai",
  SGP: "Singapore",
  SYD: "Sydney",
  BHS: "Beauharnois",
  DE: "Limburg",
  GRA: "Gravelines",
  SBG: "Strasbourg",
  UK: "Erith",
  WAW: "Warsaw",
  "EU-SOUTH-MIL": "Milan",
  "EU-WEST-RBX": "Roubaix",
};

const DEDICATED_DATACENTER_LABELS: Record<string, string> = {
  ynm: "Mumbai",
  sgp: "Singapore",
  syd: "Sydney",
  bhs: "Beauharnois",
  "ca-east-tor-a": "Toronto",
  fra: "Frankfurt",
  gra: "Gravelines",
  rbx: "Roubaix",
  sbg: "Strasbourg",
  lon: "London",
  waw: "Warsaw",
  "eu-west-par-a": "Paris",
  "eu-west-par-b": "Paris",
  "eu-west-par-c": "Paris",
  "eu-south-mil-a": "Milan",
  "eu-south-mil-b": "Milan",
  "eu-south-mil-c": "Milan",
};

export const CLOUDOPS_VPS_DATACENTERS = Object.keys(VPS_DATACENTER_LABELS);

export function normalizeCloudOpsVpsDatacenter(value: string | null | undefined): string {
  return (value ?? "").trim().toUpperCase();
}

export function isCloudOpsVpsDatacenter(value: string | null | undefined): boolean {
  const code = normalizeCloudOpsVpsDatacenter(value);
  return Boolean(code && VPS_DATACENTER_LABELS[code]);
}

export type CloudOpsRegionContinent = "europe" | "north-america" | "asia-oceania";

export const CLOUDOPS_REGION_CONTINENTS: Array<{ id: CloudOpsRegionContinent; label: string }> = [
  { id: "europe", label: "Europe" },
  { id: "north-america", label: "North America" },
  { id: "asia-oceania", label: "Asia/Oceania" },
];

const REGION_CONTINENT_BY_KEY: Record<string, CloudOpsRegionContinent> = {
  YNM: "asia-oceania",
  SGP: "asia-oceania",
  SYD: "asia-oceania",
  BHS: "north-america",
  DE: "europe",
  GRA: "europe",
  SBG: "europe",
  UK: "europe",
  WAW: "europe",
  "EU-SOUTH-MIL": "europe",
  "EU-WEST-RBX": "europe",
  Mumbai: "asia-oceania",
  Singapore: "asia-oceania",
  Sydney: "asia-oceania",
  Beauharnois: "north-america",
  Toronto: "north-america",
  Limburg: "europe",
  Gravelines: "europe",
  Strasbourg: "europe",
  Erith: "europe",
  Warsaw: "europe",
  Milan: "europe",
  Roubaix: "europe",
  Frankfurt: "europe",
  London: "europe",
  Paris: "europe",
  ynm: "asia-oceania",
  sgp: "asia-oceania",
  syd: "asia-oceania",
  bhs: "north-america",
  fra: "europe",
  lon: "europe",
  waw: "europe",
  gra: "europe",
  rbx: "europe",
  sbg: "europe",
  "ca-east-tor-a": "north-america",
  "eu-west-par-a": "europe",
  "eu-west-par-b": "europe",
  "eu-west-par-c": "europe",
  "eu-south-mil-a": "europe",
  "eu-south-mil-b": "europe",
  "eu-south-mil-c": "europe",
};

export function cloudOpsRegionContinent(codeOrLabel: string | null | undefined): CloudOpsRegionContinent | null {
  const raw = (codeOrLabel ?? "").trim();
  if (!raw) return null;
  return (
    REGION_CONTINENT_BY_KEY[raw] ??
    REGION_CONTINENT_BY_KEY[raw.toUpperCase()] ??
    REGION_CONTINENT_BY_KEY[raw.toLowerCase()] ??
    null
  );
}

export function cloudOpsRegionLabel(code: string | null | undefined): string {
  const raw = (code ?? "").trim();
  if (!raw) return "";
  if (raw === "auto") return "Việt Nam";
  if (raw.toLowerCase() === "hcm") return "Hồ Chí Minh";
  if (raw.toLowerCase() === "hn") return "Hà Nội";
  const vps = VPS_DATACENTER_LABELS[raw.toUpperCase()];
  if (vps) return vps;
  const dedicated = DEDICATED_DATACENTER_LABELS[raw.toLowerCase()];
  if (dedicated) return dedicated;
  return raw;
}

export function cloudOpsVpsDatacenterCodeFromLabel(label: string | null | undefined): string | null {
  const text = (label ?? "").trim();
  if (!text) return null;
  if (isCloudOpsVpsDatacenter(text)) return normalizeCloudOpsVpsDatacenter(text);
  const found = Object.entries(VPS_DATACENTER_LABELS).find(([, name]) => name === text);
  return found?.[0] ?? null;
}

export function cloudOpsKnownRegionLabel(label: string | null | undefined): boolean {
  const text = (label ?? "").trim();
  if (!text) return false;
  if (cloudOpsVpsDatacenterCodeFromLabel(text)) return true;
  return Object.values(DEDICATED_DATACENTER_LABELS).includes(text) || text === "Frankfurt" || text === "London" || text === "Toronto" || text === "Paris";
}

export function sortCloudOpsRegions(regions: CloudOpsRegionOption[]): CloudOpsRegionOption[] {
  return [...regions].sort((a, b) => {
    if (a.available !== b.available) return a.available ? -1 : 1;
    return a.label.localeCompare(b.label, "vi");
  });
}

export function defaultCloudOpsRegion(
  regions: CloudOpsRegionOption[],
  preferred: string[] = ["YNM", "Mumbai", "SGP", "Singapore"],
): CloudOpsRegionOption | null {
  for (const key of preferred) {
    const hit = regions.find((item) => item.available && (item.code === key || item.label === key));
    if (hit) return hit;
  }
  return regions.find((item) => item.available) ?? regions[0] ?? null;
}

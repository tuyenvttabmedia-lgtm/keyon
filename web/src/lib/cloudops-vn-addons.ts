/** Client-safe Vietnam VPS add-on choices. Provider cost stays on the server. */

export const CLOUD_VN_ADDON_LIMITS = {
  cpu: 16,
  ramGb: 64,
  diskGb: 500,
  ip: 8,
} as const;

export const CLOUD_VN_REGIONS = ["auto", "hcm", "hn"] as const;
export type CloudVnRegion = (typeof CLOUD_VN_REGIONS)[number];
export type CloudVnBackup = "" | "7d" | "30d";

export type CloudVnAddons = {
  addCpu: number;
  addRamGb: number;
  addDiskGb: number;
  addIp: number;
  backup: CloudVnBackup;
  region: CloudVnRegion;
};

export const CLOUD_VN_ADDONS_NONE: CloudVnAddons = {
  addCpu: 0,
  addRamGb: 0,
  addDiskGb: 0,
  addIp: 0,
  backup: "",
  region: "auto",
};

function whole(value: unknown, max: number) {
  if (value == null || value === "") return 0;
  const n = typeof value === "number" ? value : typeof value === "string" && /^\d+$/.test(value) ? Number(value) : NaN;
  if (!Number.isInteger(n) || n < 0 || n > max) return null;
  return n;
}

export function normalizeCloudVnAddons(input: unknown): CloudVnAddons | null {
  if (input == null) return { ...CLOUD_VN_ADDONS_NONE };
  if (typeof input !== "object" || Array.isArray(input)) return null;
  const row = input as Record<string, unknown>;
  const addCpu = whole(row.addCpu, CLOUD_VN_ADDON_LIMITS.cpu);
  const addRamGb = whole(row.addRamGb, CLOUD_VN_ADDON_LIMITS.ramGb);
  const addDiskGb = whole(row.addDiskGb, CLOUD_VN_ADDON_LIMITS.diskGb);
  const addIp = whole(row.addIp, CLOUD_VN_ADDON_LIMITS.ip);
  if (addCpu == null || addRamGb == null || addDiskGb == null || addIp == null) return null;
  if (addDiskGb % 10 !== 0) return null;
  const backup = row.backup == null || row.backup === "" ? "" : row.backup;
  if (backup !== "" && backup !== "7d" && backup !== "30d") return null;
  const region = row.region == null || row.region === "" ? "auto" : row.region;
  if (region !== "auto" && region !== "hcm" && region !== "hn") return null;
  return { addCpu, addRamGb, addDiskGb, addIp, backup, region };
}

export function cloudVnAddonsEmpty(addons: CloudVnAddons) {
  return addons.addCpu === 0 && addons.addRamGb === 0 && addons.addDiskGb === 0 && addons.addIp === 0 && addons.backup === "" && addons.region === "auto";
}

export function cloudVnRegionLabel(region: string) {
  if (region === "hcm") return "Hồ Chí Minh";
  if (region === "hn") return "Hà Nội";
  return "Việt Nam";
}

export function cloudVnAddonSummary(addons: CloudVnAddons) {
  const parts: string[] = [];
  if (addons.addCpu) parts.push(`+${addons.addCpu} vCPU`);
  if (addons.addRamGb) parts.push(`+${addons.addRamGb} GB RAM`);
  if (addons.addDiskGb) parts.push(`+${addons.addDiskGb} GB ổ cứng`);
  if (addons.addIp) parts.push(`+${addons.addIp} IPv4`);
  if (addons.backup === "7d") parts.push("sao lưu 7 ngày");
  if (addons.backup === "30d") parts.push("sao lưu 30 ngày");
  return parts.join(", ");
}

export function cloudVnEffectiveResources(
  plan: { vcpu: number; ramGb: number; diskGb: number },
  addons: Pick<CloudVnAddons, "addCpu" | "addRamGb" | "addDiskGb">,
) {
  return {
    vcpu: plan.vcpu + addons.addCpu,
    ramGb: plan.ramGb + addons.addRamGb,
    diskGb: plan.diskGb + addons.addDiskGb,
  };
}

export function cloudVnBackupLabel(backup: string) {
  if (backup === "7d") return "Sao lưu 7 ngày";
  if (backup === "30d") return "Sao lưu 30 ngày";
  return "Không sao lưu";
}

export function cloudVnBackupRetention(backup: string) {
  if (backup === "7d") return "Giữ 7 bản sao lưu gần nhất";
  if (backup === "30d") return "Giữ 7 bản hằng ngày và 4 bản hằng tuần";
  return "";
}

export type CloudVnAddonKey = "addCpu" | "addRamGb" | "addDiskGb" | "addIp" | "backup" | "region";

/** Sale prices for one term, including VAT. */
export type CloudVnAddonPrices = {
  /** Price of one step: 1 vCPU, 1 GB RAM, 10 GB disk, 1 IPv4. */
  unit: Record<"addCpu" | "addRamGb" | "addDiskGb" | "addIp", number>;
  backup: Record<"7d" | "30d", number>;
  region: Partial<Record<CloudVnRegion, number>>;
  /** Selected items. The lines add up to the add-on total. */
  lines: Array<{ key: CloudVnAddonKey; label: string; priceVnd: number }>;
};

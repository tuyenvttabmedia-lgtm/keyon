/** Client-safe Cloud VPS Việt Nam catalog. Provider pricing stays in cloudops-vn. */

export const CLOUDOPS_VN_REGION = "auto";
export const CLOUDOPS_VN_REGION_LABEL = "Việt Nam";
export const CLOUDOPS_VN_PRODUCT_SLUGS = { linux: "cloud-vps-viet-nam", windows: "cloud-vps-windows-viet-nam" } as const;
export const CLOUDOPS_VN_DELETE_AFTER_DAYS = 7;
export const CLOUDOPS_VN_TERMS = [1, 6, 12] as const;
export type CloudOpsVnTerm = (typeof CLOUDOPS_VN_TERMS)[number];

export type CloudOpsVnPublicPlan = {
  key: string;
  index: number;
  vcpu: number;
  ramGb: number;
  diskGb: number;
  windows: boolean;
};

export const CLOUDOPS_VN_PUBLIC_PLANS: readonly CloudOpsVnPublicPlan[] = [
  { key: "VN-1", index: 1, vcpu: 1, ramGb: 2, diskGb: 20, windows: false },
  { key: "VN-2", index: 2, vcpu: 2, ramGb: 2, diskGb: 20, windows: false },
  { key: "VN-3", index: 3, vcpu: 2, ramGb: 4, diskGb: 60, windows: true },
  { key: "VN-4", index: 4, vcpu: 4, ramGb: 4, diskGb: 60, windows: true },
  { key: "VN-5", index: 5, vcpu: 4, ramGb: 6, diskGb: 60, windows: true },
  { key: "VN-6", index: 6, vcpu: 8, ramGb: 16, diskGb: 60, windows: true },
];

export type CloudOpsVnOs = {
  template: string;
  label: string;
  family: "linux" | "windows";
  group: string;
  minCpu: number;
  minRamGb: number;
  minDiskGb: number;
  /** Kept for machines already sold. Not offered because the provider cannot configure it automatically. */
  hidden?: boolean;
  /** Remote Desktop account on port 3389, sharing the root password. */
  desktopUser?: string;
};

export const CLOUDOPS_VN_OS: readonly CloudOpsVnOs[] = [
  { template: "Ubuntu2604", label: "Ubuntu 26.04", family: "linux", group: "Ubuntu", minCpu: 0, minRamGb: 0, minDiskGb: 20, hidden: true },
  { template: "Ubuntu2404", label: "Ubuntu 24.04", family: "linux", group: "Ubuntu", minCpu: 0, minRamGb: 0, minDiskGb: 20 },
  { template: "Ubuntu2204", label: "Ubuntu 22.04", family: "linux", group: "Ubuntu", minCpu: 0, minRamGb: 0, minDiskGb: 20 },
  { template: "Ubuntu2404-Desktop", label: "Ubuntu 24.04 Desktop", family: "linux", group: "Ubuntu", minCpu: 0, minRamGb: 0, minDiskGb: 20, desktopUser: "ubuntu" },
  { template: "Debian13", label: "Debian 13", family: "linux", group: "Debian", minCpu: 0, minRamGb: 0, minDiskGb: 20, hidden: true },
  { template: "Debian12", label: "Debian 12", family: "linux", group: "Debian", minCpu: 0, minRamGb: 0, minDiskGb: 20 },
  { template: "AlmaLinux9", label: "AlmaLinux 9", family: "linux", group: "AlmaLinux", minCpu: 0, minRamGb: 0, minDiskGb: 20 },
  { template: "AlmaLinux8", label: "AlmaLinux 8", family: "linux", group: "AlmaLinux", minCpu: 0, minRamGb: 0, minDiskGb: 20 },
  { template: "Alpine324", label: "Alpine Linux 3.24", family: "linux", group: "Alpine Linux", minCpu: 0, minRamGb: 0, minDiskGb: 20, hidden: true },
  { template: "Win2025", label: "Windows Server 2025", family: "windows", group: "Windows Server", minCpu: 3, minRamGb: 6, minDiskGb: 60 },
  { template: "W2022", label: "Windows Server 2022", family: "windows", group: "Windows Server", minCpu: 2, minRamGb: 4, minDiskGb: 30 },
  { template: "W2019", label: "Windows Server 2019", family: "windows", group: "Windows Server", minCpu: 1, minRamGb: 2, minDiskGb: 20 },
  { template: "W2016", label: "Windows Server 2016", family: "windows", group: "Windows Server", minCpu: 0, minRamGb: 0, minDiskGb: 20 },
];

const VN_SKU = /^KYN-(CS|VPSW)-VN([1-9])-(1M|6M|1Y)$/;

export function cloudOpsVnSku(plan: CloudOpsVnPublicPlan, family: "linux" | "windows", term: CloudOpsVnTerm) {
  const prefix = family === "windows" ? "KYN-VPSW" : "KYN-CS";
  const suffix = term === 12 ? "1Y" : `${term}M`;
  return `${prefix}-VN${plan.index}-${suffix}`;
}

export function parseCloudOpsVnPublicSku(sku: string | null | undefined) {
  const match = VN_SKU.exec(sku ?? "");
  if (!match) return null;
  const plan = CLOUDOPS_VN_PUBLIC_PLANS.find((row) => row.index === Number(match[2]));
  if (!plan) return null;
  const family = match[1] === "VPSW" ? ("windows" as const) : ("linux" as const);
  if (family === "windows" && !plan.windows) return null;
  const term: CloudOpsVnTerm = match[3] === "1Y" ? 12 : match[3] === "6M" ? 6 : 1;
  return { plan, family, term };
}

export function isCloudOpsVnSku(sku: string | null | undefined) {
  return parseCloudOpsVnPublicSku(sku) !== null;
}

export function cloudOpsVnOsFor(
  plan: Pick<CloudOpsVnPublicPlan, "vcpu" | "ramGb" | "diskGb">,
  family: "linux" | "windows",
) {
  return CLOUDOPS_VN_OS.filter(
    (os) =>
      !os.hidden &&
      os.family === family &&
      plan.vcpu >= os.minCpu &&
      plan.ramGb >= os.minRamGb &&
      plan.diskGb >= os.minDiskGb,
  );
}

/** OS already installed on a sold machine, including one unlocked by extra resources. */
export function cloudOpsVnOsKnown(sku: string | null | undefined, label: string | null | undefined) {
  const parsed = parseCloudOpsVnPublicSku(sku);
  return Boolean(parsed && label && CLOUDOPS_VN_OS.some((os) => os.family === parsed.family && os.label === label));
}

export function cloudOpsVnOsTemplate(label: string) {
  return CLOUDOPS_VN_OS.find((os) => os.label === label)?.template ?? null;
}

export function cloudOpsVnOsLabel(template: string) {
  return CLOUDOPS_VN_OS.find((os) => os.template === template)?.label ?? null;
}

/** Maps a provider display name such as "Ubuntu 24.04 LTS" to a template. */
export function cloudOpsVnOsTemplateFromName(name: string) {
  const text = name.trim().toLowerCase().replace(/\s+lts$/, "");
  if (!text) return null;
  return CLOUDOPS_VN_OS.find((os) => os.label.toLowerCase() === text)?.template ?? null;
}

export function cloudOpsVnDesktopUser(label: string | null | undefined) {
  return CLOUDOPS_VN_OS.find((os) => os.label === label)?.desktopUser ?? "";
}

export const CLOUDOPS_VN_SKUS: readonly string[] = CLOUDOPS_VN_PUBLIC_PLANS.flatMap((plan) => {
  const families: Array<"linux" | "windows"> = plan.windows ? ["linux", "windows"] : ["linux"];
  return families.flatMap((family) => CLOUDOPS_VN_TERMS.map((term) => cloudOpsVnSku(plan, family, term)));
});

export function cloudOpsVnOsLabels(sku: string | null | undefined) {
  const parsed = parseCloudOpsVnPublicSku(sku);
  return parsed ? cloudOpsVnOsFor(parsed.plan, parsed.family).map((os) => os.label) : [];
}

export function cloudOpsVnOsAllowed(sku: string | null | undefined, label: string | null | undefined) {
  return Boolean(label && cloudOpsVnOsLabels(sku).includes(label));
}

export function cloudOpsVnOsFromTitle(title: string, sku: string | null | undefined) {
  const os = title.split(" — ").at(-1)?.trim() ?? "";
  return cloudOpsVnOsKnown(sku, os) ? os : null;
}

export function cloudOpsVnRenewSkus(sku: string | null | undefined) {
  const parsed = parseCloudOpsVnPublicSku(sku);
  return parsed ? CLOUDOPS_VN_TERMS.map((term) => cloudOpsVnSku(parsed.plan, parsed.family, term)) : [];
}

export function cloudOpsVnSamePlan(a: string | null | undefined, b: string | null | undefined) {
  const left = parseCloudOpsVnPublicSku(a);
  const right = parseCloudOpsVnPublicSku(b);
  return Boolean(left && right && left.plan.key === right.plan.key && left.family === right.family);
}

/** Cloud VPS Việt Nam catalog. Pricing approved in docs/cloudops/19-PHASE-10-CLOUDNEST-VPS-PLAN.md. */

export const CLOUDOPS_VN_VAT_PERCENT = 10;
export const CLOUDOPS_VN_MARKUP_PERCENT = 30;
export const CLOUDOPS_VN_REGION = "auto";
export const CLOUDOPS_VN_TERMS = [1, 6, 12] as const;
export type CloudOpsVnTerm = (typeof CLOUDOPS_VN_TERMS)[number];

export type CloudOpsVnPlan = {
  key: string;
  index: number;
  planCode: string;
  vcpu: number;
  ramGb: number;
  diskGb: number;
  /** Bronze-tier monthly provider price before VAT. */
  providerMonthlyVnd: number;
  windows: boolean;
};

export const CLOUDOPS_VN_PLANS: readonly CloudOpsVnPlan[] = [
  { key: "VN-1", index: 1, planCode: "vpscb2", vcpu: 1, ramGb: 2, diskGb: 20, providerMonthlyVnd: 99_000, windows: false },
  { key: "VN-2", index: 2, planCode: "vpscb3", vcpu: 2, ramGb: 2, diskGb: 20, providerMonthlyVnd: 126_000, windows: false },
  { key: "VN-3", index: 3, planCode: "vpscb4", vcpu: 2, ramGb: 4, diskGb: 60, providerMonthlyVnd: 144_000, windows: true },
  { key: "VN-4", index: 4, planCode: "vpscb5", vcpu: 4, ramGb: 4, diskGb: 60, providerMonthlyVnd: 216_000, windows: true },
  { key: "VN-5", index: 5, planCode: "vpscb6", vcpu: 4, ramGb: 6, diskGb: 60, providerMonthlyVnd: 288_000, windows: true },
  { key: "VN-6", index: 6, planCode: "vpscb7", vcpu: 8, ramGb: 16, diskGb: 60, providerMonthlyVnd: 630_000, windows: true },
];

export type CloudOpsVnOs = {
  template: string;
  label: string;
  family: "linux" | "windows";
  group: string;
  minCpu: number;
  minRamGb: number;
  minDiskGb: number;
};

export const CLOUDOPS_VN_OS: readonly CloudOpsVnOs[] = [
  { template: "Ubuntu2604", label: "Ubuntu 26.04", family: "linux", group: "Ubuntu", minCpu: 0, minRamGb: 0, minDiskGb: 20 },
  { template: "Ubuntu2404", label: "Ubuntu 24.04", family: "linux", group: "Ubuntu", minCpu: 0, minRamGb: 0, minDiskGb: 20 },
  { template: "Ubuntu2204", label: "Ubuntu 22.04", family: "linux", group: "Ubuntu", minCpu: 0, minRamGb: 0, minDiskGb: 20 },
  { template: "Ubuntu2404-Desktop", label: "Ubuntu 24.04 Desktop", family: "linux", group: "Ubuntu", minCpu: 0, minRamGb: 0, minDiskGb: 20 },
  { template: "Debian13", label: "Debian 13", family: "linux", group: "Debian", minCpu: 0, minRamGb: 0, minDiskGb: 20 },
  { template: "Debian12", label: "Debian 12", family: "linux", group: "Debian", minCpu: 0, minRamGb: 0, minDiskGb: 20 },
  { template: "AlmaLinux9", label: "AlmaLinux 9", family: "linux", group: "AlmaLinux", minCpu: 0, minRamGb: 0, minDiskGb: 20 },
  { template: "AlmaLinux8", label: "AlmaLinux 8", family: "linux", group: "AlmaLinux", minCpu: 0, minRamGb: 0, minDiskGb: 20 },
  { template: "Alpine324", label: "Alpine Linux 3.24", family: "linux", group: "Alpine Linux", minCpu: 0, minRamGb: 0, minDiskGb: 20 },
  { template: "Win2025", label: "Windows Server 2025", family: "windows", group: "Windows Server", minCpu: 3, minRamGb: 6, minDiskGb: 60 },
  { template: "W2022", label: "Windows Server 2022", family: "windows", group: "Windows Server", minCpu: 2, minRamGb: 4, minDiskGb: 30 },
  { template: "W2019", label: "Windows Server 2019", family: "windows", group: "Windows Server", minCpu: 1, minRamGb: 2, minDiskGb: 20 },
  { template: "W2016", label: "Windows Server 2016", family: "windows", group: "Windows Server", minCpu: 0, minRamGb: 0, minDiskGb: 20 },
];

const VN_SKU = /^KYN-(CS|VPSW)-VN([1-9])-(1M|6M|1Y)$/;

export function cloudOpsVnSku(plan: CloudOpsVnPlan, family: "linux" | "windows", term: CloudOpsVnTerm) {
  const prefix = family === "windows" ? "KYN-VPSW" : "KYN-CS";
  const suffix = term === 12 ? "1Y" : `${term}M`;
  return `${prefix}-VN${plan.index}-${suffix}`;
}

export function parseCloudOpsVnSku(sku: string | null | undefined) {
  const match = VN_SKU.exec(sku ?? "");
  if (!match) return null;
  const plan = CLOUDOPS_VN_PLANS.find((row) => row.index === Number(match[2]));
  if (!plan) return null;
  const family = match[1] === "VPSW" ? ("windows" as const) : ("linux" as const);
  if (family === "windows" && !plan.windows) return null;
  const term: CloudOpsVnTerm = match[3] === "1Y" ? 12 : match[3] === "6M" ? 6 : 1;
  return { plan, family, term };
}

export function isCloudOpsVnSku(sku: string | null | undefined) {
  return parseCloudOpsVnSku(sku) !== null;
}

export function cloudOpsVnOsFor(plan: CloudOpsVnPlan, family: "linux" | "windows") {
  return CLOUDOPS_VN_OS.filter(
    (os) =>
      os.family === family &&
      plan.vcpu >= os.minCpu &&
      plan.ramGb >= os.minRamGb &&
      plan.diskGb >= os.minDiskGb,
  );
}

export function cloudOpsVnOsTemplate(label: string) {
  return CLOUDOPS_VN_OS.find((os) => os.label === label)?.template ?? null;
}

export function cloudOpsVnTermDiscountPercent(term: CloudOpsVnTerm) {
  return term === 12 ? 10 : 0;
}

/** Provider charge before VAT for one term. */
export function cloudOpsVnProviderChargeVnd(plan: CloudOpsVnPlan, term: CloudOpsVnTerm) {
  return Math.round((plan.providerMonthlyVnd * term * (100 - cloudOpsVnTermDiscountPercent(term))) / 100);
}

/** Provider charge including the VAT paid on company wallet top-ups. */
export function cloudOpsVnCostWithVatVnd(providerChargeVnd: number) {
  return Math.ceil((providerChargeVnd * (100 + CLOUDOPS_VN_VAT_PERCENT)) / 100);
}

/** Sale price including VAT, rounded up to the next 1,000 VND. */
export function cloudOpsVnSalePriceVnd(plan: CloudOpsVnPlan, term: CloudOpsVnTerm) {
  const charge = cloudOpsVnProviderChargeVnd(plan, term);
  const scaled = charge * (100 + CLOUDOPS_VN_VAT_PERCENT) * (100 + CLOUDOPS_VN_MARKUP_PERCENT);
  return Math.ceil(scaled / (10_000 * 1_000)) * 1_000;
}

export function cloudOpsVnCatalog() {
  return CLOUDOPS_VN_PLANS.flatMap((plan) => {
    const families: Array<"linux" | "windows"> = plan.windows ? ["linux", "windows"] : ["linux"];
    return families.flatMap((family) =>
      CLOUDOPS_VN_TERMS.map((term) => {
        const charge = cloudOpsVnProviderChargeVnd(plan, term);
        return {
          sku: cloudOpsVnSku(plan, family, term),
          plan,
          family,
          term,
          providerChargeVnd: charge,
          costVnd: cloudOpsVnCostWithVatVnd(charge),
          priceVnd: cloudOpsVnSalePriceVnd(plan, term),
          osImages: cloudOpsVnOsFor(plan, family).map((os) => os.label),
        };
      }),
    );
  });
}

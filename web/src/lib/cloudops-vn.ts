/** Cloud VPS Việt Nam catalog. Pricing approved in docs/cloudops/19-PHASE-10-CLOUDNEST-VPS-PLAN.md. */

import {
  CLOUDOPS_VN_PUBLIC_PLANS,
  CLOUDOPS_VN_TERMS,
  cloudOpsVnOsFor,
  cloudOpsVnSku,
  parseCloudOpsVnPublicSku,
  type CloudOpsVnPublicPlan,
  type CloudOpsVnTerm,
} from "@/lib/cloudops-vn-public";

export * from "@/lib/cloudops-vn-public";

export const CLOUDOPS_VN_VAT_PERCENT = 10;
export const CLOUDOPS_VN_MARKUP_PERCENT = 30;

export type CloudOpsVnPlan = CloudOpsVnPublicPlan & {
  planCode: string;
  /** Bronze-tier monthly provider price before VAT. */
  providerMonthlyVnd: number;
};

const PROVIDER_PLANS: Record<number, { planCode: string; providerMonthlyVnd: number }> = {
  1: { planCode: "vpscb2", providerMonthlyVnd: 99_000 },
  2: { planCode: "vpscb3", providerMonthlyVnd: 126_000 },
  3: { planCode: "vpscb4", providerMonthlyVnd: 144_000 },
  4: { planCode: "vpscb5", providerMonthlyVnd: 216_000 },
  5: { planCode: "vpscb6", providerMonthlyVnd: 288_000 },
  6: { planCode: "vpscb7", providerMonthlyVnd: 630_000 },
};

export const CLOUDOPS_VN_PLANS: readonly CloudOpsVnPlan[] = CLOUDOPS_VN_PUBLIC_PLANS.map((plan) => ({
  ...plan,
  ...PROVIDER_PLANS[plan.index]!,
}));

export function parseCloudOpsVnSku(sku: string | null | undefined) {
  const parsed = parseCloudOpsVnPublicSku(sku);
  if (!parsed) return null;
  const plan = CLOUDOPS_VN_PLANS.find((row) => row.index === parsed.plan.index);
  return plan ? { ...parsed, plan } : null;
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
export function cloudOpsVnMarkedUpSaleVnd(providerChargeVnd: number) {
  if (providerChargeVnd <= 0) return 0;
  const scaled = providerChargeVnd * (100 + CLOUDOPS_VN_VAT_PERCENT) * (100 + CLOUDOPS_VN_MARKUP_PERCENT);
  return Math.ceil(scaled / (10_000 * 1_000)) * 1_000;
}

/** Sale price including VAT, rounded up to the next 1,000 VND. */
export function cloudOpsVnSalePriceVnd(plan: CloudOpsVnPlan, term: CloudOpsVnTerm) {
  return cloudOpsVnMarkedUpSaleVnd(cloudOpsVnProviderChargeVnd(plan, term));
}

/** Provider charge before VAT for one add-on amount over one term. 12 months uses the plan discount. */
export function cloudOpsVnAddonChargeVnd(monthlyVnd: number, term: CloudOpsVnTerm) {
  if (monthlyVnd <= 0) return 0;
  return Math.round((monthlyVnd * term * (100 - cloudOpsVnTermDiscountPercent(term))) / 100);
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

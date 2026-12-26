/**
 * Quantity rules per variant SKU (outer layer — no schema change).
 *
 * Default: 1–5 units per order. Volume-priced products list one variant per
 * price band; each band has its own min/max. Checkout re-validates server-side.
 */

import { isCloudOpsOrderSku } from "@/lib/cloudops-order";

export type QuantityRule = { min: number; max: number };

export const DEFAULT_QUANTITY_RULE: QuantityRule = { min: 1, max: 5 };

/** Hard ceiling accepted by the checkout API schema. Per-SKU rules are stricter. */
export const CHECKOUT_QUANTITY_CEILING = 1000;

/** Orders above this count need distributor deal registration → quote flow. */
export const EDR_ONLINE_MAX_NODES = 199;

const RULES: Record<string, QuantityRule> = {
  // CloudOps VPS Linux: one machine per order
  "KYN-CS-VPS1-1M": { min: 1, max: 1 },
  "KYN-CS-VPS1-6M": { min: 1, max: 1 },
  "KYN-CS-VPS1-1Y": { min: 1, max: 1 },
  "KYN-CS-VPS2-1M": { min: 1, max: 1 },
  "KYN-CS-VPS2-6M": { min: 1, max: 1 },
  "KYN-CS-VPS2-1Y": { min: 1, max: 1 },
  "KYN-CS-VPS3-1M": { min: 1, max: 1 },
  "KYN-CS-VPS3-6M": { min: 1, max: 1 },
  "KYN-CS-VPS3-1Y": { min: 1, max: 1 },
  "KYN-CS-VPS4-1M": { min: 1, max: 1 },
  "KYN-CS-VPS4-6M": { min: 1, max: 1 },
  "KYN-CS-VPS4-1Y": { min: 1, max: 1 },
  // Kaspersky Next EDR Foundations — Base Plus, 1 year, per node
  "KNEDR-FND-BP-5-24-1Y": { min: 5, max: 24 },
  "KNEDR-FND-BP-25-49-1Y": { min: 25, max: 49 },
  "KNEDR-FND-BP-50-99-1Y": { min: 50, max: 99 },
  "KNEDR-FND-BP-100-199-1Y": { min: 100, max: EDR_ONLINE_MAX_NODES },
  // Kaspersky Next EDR Optimum — Base Plus, 1 year, per node
  "KNEDR-OPT-BP-5-24-1Y": { min: 5, max: 24 },
  "KNEDR-OPT-BP-25-49-1Y": { min: 25, max: 49 },
  "KNEDR-OPT-BP-50-99-1Y": { min: 50, max: 99 },
  "KNEDR-OPT-BP-100-199-1Y": { min: 100, max: EDR_ONLINE_MAX_NODES },
};

export function hasQuantityRule(sku: string | null | undefined): boolean {
  return Boolean(sku && (RULES[sku] || isCloudOpsOrderSku(sku)));
}

export function quantityRuleForSku(sku: string | null | undefined): QuantityRule {
  if (isCloudOpsOrderSku(sku)) return { min: 1, max: 1 };
  return (sku && RULES[sku]) || DEFAULT_QUANTITY_RULE;
}

/** Returns an error message (customer-facing) or null when the quantity is allowed. */
export function quantityRuleViolation(
  sku: string | null | undefined,
  quantity: number,
): string | null {
  if (!Number.isInteger(quantity) || quantity < 1) return "Số lượng không hợp lệ.";
  const rule = quantityRuleForSku(sku);
  if (quantity < rule.min) return `Số lượng tối thiểu là ${rule.min}.`;
  if (quantity > rule.max) return `Số lượng tối đa cho gói này là ${rule.max}.`;
  return null;
}

export type QuantityTier<T extends { sku?: string | null }> = {
  variant: T;
  rule: QuantityRule;
};

/**
 * Volume tiers for a product: variants that all carry a SKU rule, sorted by min.
 * Returns [] when the product is not volume-priced.
 */
export function volumeTiers<T extends { sku?: string | null }>(variants: T[]): QuantityTier<T>[] {
  if (variants.length < 2) return [];
  if (!variants.every((v) => hasQuantityRule(v.sku))) return [];
  return variants
    .map((variant) => ({ variant, rule: quantityRuleForSku(variant.sku) }))
    .sort((a, b) => a.rule.min - b.rule.min);
}

export function tierForQuantity<T extends { sku?: string | null }>(
  tiers: QuantityTier<T>[],
  quantity: number,
): QuantityTier<T> | undefined {
  return tiers.find((t) => quantity >= t.rule.min && quantity <= t.rule.max);
}

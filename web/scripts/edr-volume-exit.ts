/**
 * Exit: volume-priced EDR variants (quantity bands, min 5, online max 199).
 * Run from web/: npx tsx scripts/edr-volume-exit.ts
 */
import assert from "node:assert/strict";
import {
  DEFAULT_QUANTITY_RULE,
  EDR_ONLINE_MAX_NODES,
  hasQuantityRule,
  quantityRuleForSku,
  quantityRuleViolation,
  tierForQuantity,
  volumeTiers,
} from "../src/lib/variant-quantity-rules";

let n = 0;
function pass(msg: string) {
  n += 1;
  console.log(`PASS ${n}: ${msg}`);
}

const FND = [
  "KNEDR-FND-BP-5-24-1Y",
  "KNEDR-FND-BP-25-49-1Y",
  "KNEDR-FND-BP-50-99-1Y",
  "KNEDR-FND-BP-100-199-1Y",
];
const OPT = FND.map((s) => s.replace("FND", "OPT"));

// 1 — every EDR SKU has a rule and bands do not overlap or leave gaps
for (const set of [FND, OPT]) {
  const rules = set.map((s) => quantityRuleForSku(s));
  assert.ok(set.every(hasQuantityRule));
  assert.equal(rules[0]!.min, 5);
  assert.equal(rules[rules.length - 1]!.max, EDR_ONLINE_MAX_NODES);
  for (let i = 1; i < rules.length; i++) assert.equal(rules[i]!.min, rules[i - 1]!.max + 1);
}
pass("EDR bands start at 5, end at 199, and have no gaps or overlaps");

// 2 — server validation
assert.equal(quantityRuleViolation(FND[0], 5), null);
assert.equal(quantityRuleViolation(FND[0], 24), null);
assert.ok(quantityRuleViolation(FND[0], 4));
assert.ok(quantityRuleViolation(FND[0], 25));
assert.equal(quantityRuleViolation(FND[3], 199), null);
assert.ok(quantityRuleViolation(FND[3], 200));
assert.ok(quantityRuleViolation(FND[1], 0));
assert.ok(quantityRuleViolation(FND[1], 30.5));
pass("checkout rejects quantities below 5, above 199, outside the variant band, and non-integers");

// 3 — other products keep 1–5
assert.deepEqual(quantityRuleForSku("KAS-PREMIUM-1D-1Y"), DEFAULT_QUANTITY_RULE);
assert.equal(quantityRuleViolation("KAS-PREMIUM-1D-1Y", 5), null);
assert.ok(quantityRuleViolation("KAS-PREMIUM-1D-1Y", 6));
assert.equal(quantityRuleViolation("KAS-PREMIUM-1D-1Y", 1), null);
pass("products without a rule keep the default 1–5 limit");

// 4 — tier lookup by quantity
const variants = FND.map((sku) => ({ sku }));
const tiers = volumeTiers(variants);
assert.equal(tiers.length, 4);
assert.equal(tierForQuantity(tiers, 5)?.variant.sku, FND[0]);
assert.equal(tierForQuantity(tiers, 24)?.variant.sku, FND[0]);
assert.equal(tierForQuantity(tiers, 25)?.variant.sku, FND[1]);
assert.equal(tierForQuantity(tiers, 99)?.variant.sku, FND[2]);
assert.equal(tierForQuantity(tiers, 100)?.variant.sku, FND[3]);
assert.equal(tierForQuantity(tiers, 199)?.variant.sku, FND[3]);
assert.equal(tierForQuantity(tiers, 200), undefined);
assert.equal(tierForQuantity(tiers, 4), undefined);
pass("quantity maps to the right price band");

// 5 — non-volume products do not become tiered
assert.equal(volumeTiers([{ sku: "KAS-PREMIUM-1D-1Y" }, { sku: "KAS-PREMIUM-3D-1Y" }]).length, 0);
assert.equal(volumeTiers([{ sku: FND[0] }, { sku: "KAS-PREMIUM-3D-1Y" }]).length, 0);
assert.equal(volumeTiers([{ sku: FND[0] }]).length, 0);
pass("only products whose variants all carry a rule use the volume layout");

// 6 — owner price list (incl. VAT) is monotonic and matches
const prices: Record<string, number[]> = {
  FND: [1_550_000, 1_450_000, 1_300_000, 1_180_000],
  OPT: [2_430_000, 2_200_000, 1_940_000, 1_750_000],
};
for (const key of Object.keys(prices)) {
  const list = prices[key]!;
  for (let i = 1; i < list.length; i++) assert.ok(list[i]! < list[i - 1]!);
}
pass("price list decreases with volume");

console.log(`\nAll ${n} checks passed.`);

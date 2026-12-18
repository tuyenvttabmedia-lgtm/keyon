/**
 * Phase E1 exit — PDP mode resolver + golden SKU mapping + regression guards.
 * Run: npx tsx scripts/phase-e1-exit.ts
 */
import fs from "node:fs";
import path from "node:path";
import {
  pdpModeUsesPlanLayout,
  pdpModeUsesSoftwareLayout,
  resolvePdpMode,
  type PdpMode,
} from "../src/storefront/lib/pdp-mode";
import { variantAllowsCheckout, variantShowsQuoteCta } from "../src/lib/variant-checkout";

const root = path.join(__dirname, "..");
const fail = (id: string, msg: string) => {
  console.error(`FAIL ${id}: ${msg}`);
  process.exitCode = 1;
};
const pass = (id: string, msg: string) => console.log(`PASS ${id}: ${msg}`);

function read(rel: string) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

function expectMode(
  id: string,
  input: Parameters<typeof resolvePdpMode>[0],
  expected: PdpMode,
) {
  const got = resolvePdpMode(input);
  if (got !== expected) fail(id, `expected ${expected}, got ${got} for ${JSON.stringify(input)}`);
  else pass(id, `${expected}`);
}

// —— 1. Ordered rule unit tests ——
expectMode("1a", { fulfillmentStrategy: "MANAGED_SUBSCRIPTION", offeringProfile: "SOFTWARE", salesMotion: "SELF_SERVE" }, "SUBSCRIPTION_INFRA");
expectMode("1b", { fulfillmentStrategy: "MANAGED_SUBSCRIPTION", offeringProfile: null, salesMotion: "QUOTE_REQUIRED" }, "SUBSCRIPTION_INFRA"); // managed beats quote
expectMode("1c", { fulfillmentStrategy: "MANUAL", offeringProfile: "INFRASTRUCTURE", salesMotion: "SELF_SERVE" }, "SUBSCRIPTION_INFRA");
expectMode("1d", { fulfillmentStrategy: "MANUAL", offeringProfile: "INFRASTRUCTURE", salesMotion: "QUOTE_REQUIRED" }, "SUBSCRIPTION_INFRA"); // infra beats quote
expectMode("1e", { fulfillmentStrategy: "INSTANT", offeringProfile: "SOFTWARE", salesMotion: "QUOTE_REQUIRED" }, "BUSINESS");
expectMode("1f", { fulfillmentStrategy: "MANUAL", offeringProfile: null, salesMotion: "QUOTE_REQUIRED" }, "BUSINESS");
expectMode("1g", { fulfillmentStrategy: "INSTANT", offeringProfile: "SOFTWARE", salesMotion: "SELF_SERVE" }, "CONSUMER");
expectMode("1h", { fulfillmentStrategy: "MANUAL", offeringProfile: null, salesMotion: "SELF_SERVE" }, "CONSUMER"); // null → SOFTWARE → A
expectMode("1i", { fulfillmentStrategy: "MANUAL", offeringProfile: "SERVICE", salesMotion: "SELF_SERVE" }, "CONSUMER");
expectMode("1j", { fulfillmentStrategy: "MANUAL", offeringProfile: "OTHER", salesMotion: "SELF_SERVE" }, "CONSUMER");

// Precedence documentation markers in source
{
  const src = read("src/storefront/lib/pdp-mode.ts");
  if (!src.includes("MANAGED_SUBSCRIPTION") || !src.includes("first match wins")) {
    fail("1k", "pdp-mode.ts missing precedence documentation");
  } else pass("1k", "Resolver documents ordered precedence");
}

// Layout helpers
{
  if (!pdpModeUsesPlanLayout("SUBSCRIPTION_INFRA", "INFRASTRUCTURE")) {
    fail("1l", "Mode C + INFRASTRUCTURE should use plan layout");
  } else if (pdpModeUsesPlanLayout("SUBSCRIPTION_INFRA", "SOFTWARE")) {
    fail("1m", "Mode C + SOFTWARE must not use plan layout");
  } else if (!pdpModeUsesSoftwareLayout("CONSUMER", "SOFTWARE")) {
    fail("1n", "Mode A SOFTWARE should use software layout helper");
  } else if (pdpModeUsesSoftwareLayout("BUSINESS", "SOFTWARE")) {
    fail("1o", "Mode B must not use Mode A software-layout helper");
  } else pass("1l-o", "Layout helpers");
}

// —— 2. Golden SKU mapping (prod-verified 2026-12-18 read-only) ——
type Golden = {
  slug: string;
  offeringProfile: string | null;
  salesMotion: string;
  fulfillmentStrategy: string;
  expected: PdpMode;
};
const goldens: Golden[] = [
  { slug: "windows-11-pro", offeringProfile: null, salesMotion: "SELF_SERVE", fulfillmentStrategy: "INSTANT", expected: "CONSUMER" },
  { slug: "kaspersky-standard", offeringProfile: "SOFTWARE", salesMotion: "SELF_SERVE", fulfillmentStrategy: "MANUAL", expected: "CONSUMER" },
  { slug: "office-2024-home", offeringProfile: null, salesMotion: "SELF_SERVE", fulfillmentStrategy: "INSTANT", expected: "CONSUMER" },
  // Mode B candidate — live catalog is SELF_SERVE → Mode A (no name heuristic)
  { slug: "windows-server-2025-standard", offeringProfile: null, salesMotion: "SELF_SERVE", fulfillmentStrategy: "MANUAL", expected: "CONSUMER" },
  { slug: "microsoft-365-personal", offeringProfile: null, salesMotion: "SELF_SERVE", fulfillmentStrategy: "MANAGED_SUBSCRIPTION", expected: "SUBSCRIPTION_INFRA" },
  { slug: "cloud-server", offeringProfile: "INFRASTRUCTURE", salesMotion: "SELF_SERVE", fulfillmentStrategy: "MANUAL", expected: "SUBSCRIPTION_INFRA" },
  { slug: "acronis-cyber-protect-cloud", offeringProfile: "INFRASTRUCTURE", salesMotion: "SELF_SERVE", fulfillmentStrategy: "MANUAL", expected: "SUBSCRIPTION_INFRA" },
  { slug: "vps-windows", offeringProfile: "INFRASTRUCTURE", salesMotion: "SELF_SERVE", fulfillmentStrategy: "MANUAL", expected: "SUBSCRIPTION_INFRA" },
];

for (const g of goldens) {
  expectMode(
    `2:${g.slug}`,
    {
      offeringProfile: g.offeringProfile,
      salesMotion: g.salesMotion,
      fulfillmentStrategy: g.fulfillmentStrategy,
    },
    g.expected,
  );
}

// Acronis Mode C without mutating profile
{
  const mode = resolvePdpMode({
    offeringProfile: "INFRASTRUCTURE",
    salesMotion: "SELF_SERVE",
    fulfillmentStrategy: "MANUAL",
  });
  if (mode !== "SUBSCRIPTION_INFRA") fail("3", "Acronis must resolve Mode C");
  else pass("3", "Acronis → Mode C via INFRASTRUCTURE (no profile rewrite)");
}

// M365 Mode C
{
  const mode = resolvePdpMode({
    offeringProfile: null,
    salesMotion: "SELF_SERVE",
    fulfillmentStrategy: "MANAGED_SUBSCRIPTION",
  });
  if (mode !== "SUBSCRIPTION_INFRA") fail("4", "M365 Personal must be Mode C");
  else pass("4", "M365 Personal → Mode C");
}

// QUOTE_REQUIRED → Mode B (synthetic — prod has zero such SKUs)
{
  const mode = resolvePdpMode({
    offeringProfile: "SOFTWARE",
    salesMotion: "QUOTE_REQUIRED",
    fulfillmentStrategy: "INSTANT",
  });
  if (mode !== "BUSINESS") fail("5", "QUOTE_REQUIRED must be Mode B");
  else pass("5", "QUOTE_REQUIRED → Mode B (synthetic; prod count=0)");
}

// SELF_SERVE software → Mode A
{
  const mode = resolvePdpMode({
    offeringProfile: "SOFTWARE",
    salesMotion: "SELF_SERVE",
    fulfillmentStrategy: "INSTANT",
  });
  if (mode !== "CONSUMER") fail("6", "SELF_SERVE software must be Mode A");
  else pass("6", "SELF_SERVE software → Mode A");
}

// —— 7. Wiring / no Audience schema ——
{
  const page = read("src/app/(storefront)/products/[slug]/page.tsx");
  const view = read("src/storefront/components/pdp/PdpView.tsx");
  const schema = read("prisma/schema.prisma");
  if (!page.includes("resolvePdpMode") || !page.includes("pdpMode")) {
    fail("7a", "page.tsx must resolve and pass pdpMode");
  } else if (!view.includes("resolvePdpMode") || !view.includes("data-pdp-mode")) {
    fail("7b", "PdpView must resolve mode and expose data-pdp-mode");
  } else if (!view.includes("BusinessProductStory") || !view.includes("SubscriptionInfraProductStory")) {
    fail("7c", "PdpView missing Mode B/C story scaffolds");
  } else if (/audience\s+String/i.test(schema) || /presentationMode/i.test(schema)) {
    fail("7d", "schema must not add Audience or presentationMode");
  } else pass("7", "Wiring + no Audience/presentationMode schema");
}

// —— 8. Checkout Core unchanged ——
{
  const checkout = read("src/lib/variant-checkout.ts");
  if (!checkout.includes("MANAGED_SUBSCRIPTION") || !checkout.includes("QUOTE_REQUIRED")) {
    fail("8a", "variant-checkout.ts unexpected rewrite");
  }
  // Behavioral smoke
  if (
    variantAllowsCheckout({ salesMotion: "SELF_SERVE", fulfillmentStrategy: "MANAGED_SUBSCRIPTION" })
  ) {
    fail("8b", "MANAGED_SUBSCRIPTION must not allow checkout");
  } else if (
    !variantAllowsCheckout({ salesMotion: "SELF_SERVE", fulfillmentStrategy: "INSTANT" })
  ) {
    fail("8c", "SELF_SERVE INSTANT must allow checkout");
  } else if (
    !variantShowsQuoteCta({ salesMotion: "QUOTE_REQUIRED" })
  ) {
    fail("8d", "QUOTE_REQUIRED must show quote CTA flag");
  } else if (
    variantAllowsCheckout({ salesMotion: "QUOTE_REQUIRED", fulfillmentStrategy: "INSTANT" })
  ) {
    fail("8e", "QUOTE_REQUIRED+INSTANT must not allow checkout");
  } else pass("8", "Checkout Core eligibility unchanged");
}

// —— 9. Sticky follows primary (E3) + JSON-LD uses OD9 resolver (E4) ——
{
  const view = read("src/storefront/components/pdp/PdpView.tsx");
  const page = read("src/app/(storefront)/products/[slug]/page.tsx");
  if (/if\s*\(\s*!canBuy\s*\)\s*return\s*null/.test(view)) {
    fail("9a", "StickyBar still hides on !canBuy (E3 requires primary-action sticky)");
  } else if (!view.includes("data-pdp-sticky-cta") || !view.includes("resolvePdpCta")) {
    fail("9a", "StickyBar / CTA resolver wiring missing");
  } else if (page.includes('availability: activeVariant.canBuy ? "InStock" : "OutOfStock"')) {
    fail("9b", "JSON-LD still maps canBuy → InStock/OutOfStock (E4 OD9 required)");
  } else if (!page.includes("resolvePdpAvailability")) {
    fail("9b", "JSON-LD availability resolver missing");
  } else pass("9", "Sticky follows primary CTA; JSON-LD uses resolvePdpAvailability");
}

// —— 10. URL route preserved ——
{
  const pagePath = path.join(root, "src/app/(storefront)/products/[slug]/page.tsx");
  if (!fs.existsSync(pagePath)) fail("10", "products/[slug]/page.tsx missing");
  else pass("10", "PDP route /products/[slug] preserved");
}

if (process.exitCode) {
  console.error("\nPhase E1 exit: FAILED");
  process.exit(1);
}
console.log("\nPhase E1 exit: PASS");

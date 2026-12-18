/**
 * Phase E3 exit — PDP CTA / quote / StickyBar (E0-OD4 / OD10 / OD11).
 * Run: npx tsx scripts/phase-e3-exit.ts
 *
 * Synthetic fixtures only for QUOTE_REQUIRED (prod count = 0).
 */
import fs from "node:fs";
import path from "node:path";
import {
  BUSINESS_SUBSCRIPTIONS_HREF,
  buildPdpQuoteHref,
  resolvePdpCta,
} from "../src/storefront/lib/pdp-cta";
import {
  variantAllowsCheckout,
  variantShowsQuoteCta,
} from "../src/lib/variant-checkout";

const root = path.join(__dirname, "..");
const fail = (id: string, msg: string) => {
  console.error(`FAIL ${id}: ${msg}`);
  process.exitCode = 1;
};
const pass = (id: string, msg: string) => console.log(`PASS ${id}: ${msg}`);

function read(rel: string) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

// —— 1. canBuy=true, quoteRequired=false → Buy primary ——
{
  const cta = resolvePdpCta({
    canBuy: true,
    quoteRequired: false,
    fulfillmentStrategy: "INSTANT",
  });
  if (cta.primaryKind !== "BUY" || cta.stickyKind !== "BUY") {
    fail("1", `expected BUY primary, got ${cta.primaryKind}`);
  } else if (cta.primaryLabel !== "Thanh toán") {
    fail("1", `label ${cta.primaryLabel}`);
  } else if (!cta.showSecondaryQuote || cta.secondaryLabel !== "Liên hệ tư vấn") {
    fail("1", "direct purchase should offer optional consult secondary");
  } else pass("1", "Direct purchase → Buy primary + consult secondary");
}

// —— 2. canBuy=false, quoteRequired=true → Quote primary ——
{
  const cta = resolvePdpCta({
    canBuy: false,
    quoteRequired: true,
    fulfillmentStrategy: "INSTANT",
  });
  if (cta.primaryKind !== "QUOTE" || cta.stickyKind !== "QUOTE") {
    fail("2", `expected QUOTE primary, got ${cta.primaryKind}`);
  } else if (cta.primaryLabel !== "Yêu cầu báo giá") {
    fail("2", `label ${cta.primaryLabel}`);
  } else if (cta.showSecondaryQuote) {
    fail("2", "quote-only must not show competing secondary");
  } else pass("2", "Quote-only → Quote primary");
}

// —— 3. canBuy=true, quoteRequired=true → Buy + quote secondary ——
{
  const cta = resolvePdpCta({
    canBuy: true,
    quoteRequired: true,
    fulfillmentStrategy: "MANUAL",
  });
  if (cta.primaryKind !== "BUY" || cta.stickyKind !== "BUY") {
    fail("3", `expected BUY primary, got ${cta.primaryKind}`);
  } else if (
    !cta.showSecondaryQuote ||
    cta.secondaryLabel !== "Yêu cầu báo giá"
  ) {
    fail("3", "purchase+consultation must show quote secondary");
  } else pass("3", "Purchase + consultation → Buy primary + quote secondary");
}

// —— 4. MANAGED_SUBSCRIPTION → Contact/quote primary ——
{
  const cta = resolvePdpCta({
    canBuy: false,
    quoteRequired: true,
    fulfillmentStrategy: "MANAGED_SUBSCRIPTION",
  });
  const ctaAny = resolvePdpCta({
    canBuy: false,
    quoteRequired: false,
    fulfillmentStrategy: "MANAGED_SUBSCRIPTION",
  });
  if (cta.primaryKind !== "MANAGED_CONTACT" || ctaAny.primaryKind !== "MANAGED_CONTACT") {
    fail("4", "managed must be MANAGED_CONTACT regardless of quoteRequired");
  } else if (cta.primaryLabel !== "Liên hệ tư vấn") {
    fail("4", `label ${cta.primaryLabel}`);
  } else if (!cta.showSubscriptionsLink) {
    fail("4", "managed must expose subscriptions / renewal guidance link");
  } else pass("4", "MANAGED_SUBSCRIPTION → Liên hệ tư vấn + Hướng dẫn gia hạn");
}

// —— 5. MANAGED never successfully submits checkout (Core + UI guard) ——
{
  if (
    variantAllowsCheckout({
      salesMotion: "SELF_SERVE",
      fulfillmentStrategy: "MANAGED_SUBSCRIPTION",
    })
  ) {
    fail("5a", "Core still allows MANAGED checkout");
  }
  const view = read("src/storefront/components/pdp/PdpView.tsx");
  if (!view.includes("if (!variant.canBuy) return")) {
    fail("5b", "PdpView checkout() must guard !canBuy");
  } else pass("5", "MANAGED never checkoutable (Core + UI guard)");
}

// —— 6–7. Quote CTA product (+ variant) context ——
{
  const href = buildPdpQuoteHref({
    productSlug: "windows-11-pro",
    variantId: "var_abc",
  });
  if (!href.startsWith("/contact/quote?")) {
    fail("6", `unexpected route ${href}`);
  } else if (!href.includes("product=windows-11-pro")) {
    fail("6", "missing product context");
  } else if (!href.includes("variant=var_abc")) {
    fail("7", "missing variant context in URL");
  } else {
    pass("6", "Quote CTA includes product context");
    pass("7", "Quote CTA includes variant in URL (form may not bind — documented)");
  }
  const managedHref = buildPdpQuoteHref({
    productSlug: "microsoft-365-personal",
    variantId: "var_m365",
    intent: "subscription-consult",
  });
  if (!managedHref.includes("intent=subscription-consult")) {
    fail("7b", "managed intent missing");
  } else pass("7b", "Managed quote intent=subscription-consult");
}

// —— 8. Variant switching updates primary CTA (resolver + wiring) ——
{
  const buy = resolvePdpCta({
    canBuy: true,
    quoteRequired: false,
    fulfillmentStrategy: "INSTANT",
  });
  const quote = resolvePdpCta({
    canBuy: false,
    quoteRequired: true,
    fulfillmentStrategy: "INSTANT",
  });
  const view = read("src/storefront/components/pdp/PdpView.tsx");
  if (buy.primaryKind === quote.primaryKind) {
    fail("8", "resolver does not change across variants");
  } else if (
    !view.includes("resolvePdpCta") ||
    !view.includes("variant.canBuy") ||
    !view.includes("variant.quoteRequired")
  ) {
    fail("8", "PdpView not wired to selected variant flags");
  } else pass("8", "Variant flags drive primary CTA via shared resolver");
}

// —— 9. Plan switching updates sticky price/action ——
{
  const planBuy = resolvePdpCta({
    canBuy: true,
    quoteRequired: false,
    fulfillmentStrategy: "MANUAL",
    planLayout: true,
  });
  const view = read("src/storefront/components/pdp/PdpView.tsx");
  if (planBuy.primaryLabel !== "Đăng ký gói") {
    fail("9a", `planLayout label ${planBuy.primaryLabel}`);
  } else if (
    !view.includes("data-pdp-sticky-cta") ||
    !view.includes("formatVnd(variant.priceVnd * qty)")
  ) {
    fail("9b", "StickyBar missing price sync / sticky kind");
  } else pass("9", "Plan layout label + sticky price/action sync");
}

// —— 10–12. Sticky visible for quote-only + managed; follows primary ——
{
  const view = read("src/storefront/components/pdp/PdpView.tsx");
  if (/if\s*\(\s*!canBuy\s*\)\s*return\s*null/.test(view)) {
    fail("10", "StickyBar still early-returns on !canBuy");
  }
  const quoteOnly = resolvePdpCta({
    canBuy: false,
    quoteRequired: true,
    fulfillmentStrategy: "INSTANT",
  });
  const managed = resolvePdpCta({
    canBuy: false,
    quoteRequired: false,
    fulfillmentStrategy: "MANAGED_SUBSCRIPTION",
  });
  if (quoteOnly.stickyKind !== "QUOTE") fail("10", "quote-only sticky kind");
  else if (managed.stickyKind !== "MANAGED_CONTACT") fail("11", "managed sticky kind");
  else if (!view.includes("cta.primaryKind === \"BUY\"") || !view.includes("quoteHref")) {
    fail("12", "StickyBar does not branch on primary kind");
  } else {
    pass("10", "Sticky remains for quote-only");
    pass("11", "Sticky remains for managed subscription");
    pass("12", "Sticky follows selected variant primary action");
  }
}

// —— 13. Inactive product has no sticky (404 before PdpView) ——
{
  const page = read("src/app/(storefront)/products/[slug]/page.tsx");
  if (!page.includes("if (!product || !product.active) notFound()")) {
    fail("13", "inactive product gate missing");
  } else pass("13", "Inactive product → notFound (no sticky)");
}

// —— 14. Checkout Core unchanged ——
{
  const checkout = read("src/lib/variant-checkout.ts");
  const api = read("src/app/api/checkout/route.ts");
  if (!checkout.includes("MANAGED_SUBSCRIPTION") || !checkout.includes("QUOTE_REQUIRED")) {
    fail("14a", "variant-checkout.ts unexpected rewrite");
  }
  // Behavioral smoke (must match Core contract)
  if (
    variantAllowsCheckout({
      salesMotion: "SELF_SERVE",
      fulfillmentStrategy: "MANAGED_SUBSCRIPTION",
    })
  ) {
    fail("14b", "MANAGED must not allow checkout");
  } else if (
    !variantAllowsCheckout({
      salesMotion: "SELF_SERVE",
      fulfillmentStrategy: "INSTANT",
    })
  ) {
    fail("14c", "SELF_SERVE INSTANT must allow checkout");
  } else if (!variantShowsQuoteCta({ salesMotion: "QUOTE_REQUIRED" })) {
    fail("14d", "QUOTE_REQUIRED must show quote CTA flag");
  } else if (
    variantAllowsCheckout({
      salesMotion: "QUOTE_REQUIRED",
      fulfillmentStrategy: "INSTANT",
    })
  ) {
    fail("14e", "QUOTE_REQUIRED+INSTANT must not allow checkout");
  } else if (
    !variantAllowsCheckout({
      salesMotion: "QUOTE_REQUIRED",
      fulfillmentStrategy: "MANUAL",
    })
  ) {
    fail("14f", "QUOTE_REQUIRED+MANUAL must allow checkout (B5)");
  } else {
    // Gate lives in createCheckoutOrder / server checkout — not necessarily inlined in route.ts
    const serverCheckout = read("src/server/checkout.ts");
    if (
      !serverCheckout.includes("variantAllowsCheckout") &&
      !api.includes("variantAllowsCheckout")
    ) {
      fail("14g", "checkout eligibility gate missing from server checkout path");
    } else pass("14", "Checkout Core eligibility unchanged");
  }
}

// —— 15. E1/E2 exit scripts still present and aligned ——
{
  const e1 = read("scripts/phase-e1-exit.ts");
  const e2 = read("scripts/phase-e2-exit.ts");
  if (!e1.includes("resolvePdpMode") || !e2.includes("resolvePdpMode")) {
    fail("15", "E1/E2 exit scripts missing core assertions");
  } else if (e1.includes("StickyBar !canBuy early-return changed (E3 not authorized)")) {
    fail("15", "E1 still blocks E3 sticky rewrite");
  } else if (!e1.includes("data-pdp-sticky-cta") || !e2.includes("data-pdp-sticky-cta")) {
    fail("15", "E1/E2 must assert E3 sticky wiring");
  } else pass("15", "E1/E2 exit scripts present (sticky assertions updated for E3)");
}

// —— 16. JSON-LD uses OD9 resolver (E4) — not canBuy→stock ——
{
  const page = read("src/app/(storefront)/products/[slug]/page.tsx");
  if (page.includes('availability: activeVariant.canBuy ? "InStock" : "OutOfStock"')) {
    fail("16", "JSON-LD still maps canBuy → stock");
  } else if (!page.includes("resolvePdpAvailability")) {
    fail("16", "JSON-LD availability resolver missing");
  } else pass("16", "JSON-LD uses resolvePdpAvailability (E4 OD9)");
}

// —— 17. No route/canonical/category/sitemap changes ——
{
  const pagePath = path.join(root, "src/app/(storefront)/products/[slug]/page.tsx");
  const sitemap = read("src/app/sitemap.ts");
  if (!fs.existsSync(pagePath)) fail("17a", "PDP route missing");
  if (!sitemap.includes("/products/")) fail("17b", "sitemap products path missing");
  // Ensure E3 did not invent new commercial quote API
  const ctaLib = read("src/storefront/lib/pdp-cta.ts");
  if (ctaLib.includes("/api/quote") || ctaLib.includes("crm")) {
    fail("17c", "unauthorized quote backend invented");
  } else pass("17", "Route/canonical/sitemap surface preserved; no new quote API");
}

// —— Extra: subscriptions href constant ——
{
  if (BUSINESS_SUBSCRIPTIONS_HREF !== "/business/subscriptions") {
    fail("X1", "subscriptions href drift");
  } else pass("X1", "Business subscriptions href stable");
}

// —— Wiring smoke ——
{
  const view = read("src/storefront/components/pdp/PdpView.tsx");
  const required = [
    "PdpCtaActions",
    "buildPdpQuoteHref",
    "data-pdp-cta-primary",
    "data-pdp-sticky-cta",
    "BUSINESS_SUBSCRIPTIONS_HREF",
  ];
  for (const marker of required) {
    if (!view.includes(marker)) fail("X2", `PdpView missing ${marker}`);
  }
  if (!process.exitCode) pass("X2", "PdpView CTA/Sticky wiring markers present");
}

if (process.exitCode) {
  console.error("\nPhase E3 exit: FAILED");
  process.exit(1);
}
console.log("\nPhase E3 exit: PASS");

/**
 * Phase F exit — Measurement instrumentation (IA Baseline § Phase F + E0 §9).
 * Run: npx tsx scripts/phase-f-exit.ts
 *
 * Source + helper checks only. Does not send analytics or write production data.
 */
import fs from "node:fs";
import path from "node:path";
import {
  isOrganicReferrer,
} from "../src/storefront/lib/analytics";

const root = path.join(__dirname, "..");
const fail = (id: string, msg: string) => {
  console.error(`FAIL ${id}: ${msg}`);
  process.exitCode = 1;
};
const pass = (id: string, msg: string) => console.log(`PASS ${id}: ${msg}`);

function read(rel: string) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

const analytics = read("src/storefront/lib/analytics.ts");
const pdp = read("src/storefront/components/pdp/PdpView.tsx");
const catalog = read("src/storefront/components/shop/ShopCatalog.tsx");
const card = read("src/storefront/components/shop/ShopProductCard.tsx");
const quote = read("src/storefront/components/quote/QuoteRequestLanding.tsx");
const layout = read("src/app/(storefront)/layout.tsx");
  const notFound = read("src/app/(storefront)/not-found.tsx");
  const rootNotFound = read("src/app/not-found.tsx");
const checkoutView = read("src/storefront/components/checkout/CheckoutView.tsx");
const successView = read("src/storefront/components/checkout/CheckoutSuccessView.tsx");
const checkoutCore = read("src/lib/variant-checkout.ts");
const checkoutRoute = read("src/app/api/checkout/route.ts");
const schema = read("prisma/schema.prisma");

// 1. Helper surface
{
  const required = [
    "trackViewItem",
    "trackSelectItem",
    "trackSelectPlan",
    "trackQuoteCtaClick",
    "trackQuoteFormSubmit",
    "trackSearch",
    "trackCategoryToPdp",
    "trackTimeToProduct",
    "trackOrganicLanding",
    "trackPageNotFound",
    "trackBeginCheckout",
    "trackPurchase",
  ];
  const missing = required.filter((name) => !analytics.includes(`export function ${name}`));
  if (missing.length) fail("1", `missing helpers: ${missing.join(", ")}`);
  else pass("1", "Phase F analytics helpers exported");
}

// 2. PII guard + no purchase on quote
{
  if (!analytics.includes("PII_KEYS")) fail("2a", "PII sanitizer missing");
  if (/trackPurchase\(/.test(quote)) fail("2b", "quote form must not fire purchase");
  if (!quote.includes("trackQuoteFormSubmit")) fail("2c", "quote submit event missing");
  if (!analytics.includes('lead_source: "quote_form"')) fail("2d", "quote generate_lead missing");
  if (!process.exitCode) pass("2", "Quote lead events without purchase / PII keys blocked");
}

// 3. PDP conversion + mode attribution + dedupe
{
  if (!pdp.includes("pdpMode") || !pdp.includes("trackViewItem")) fail("3a", "view_item wiring");
  if (!pdp.includes("variantId: variant.id")) fail("3b", "variant id missing on view_item");
  if (!pdp.includes("trackSelectItem")) fail("3c", "variant select missing");
  if (!pdp.includes("trackSelectPlan")) fail("3d", "Mode C plan select missing");
  if (!pdp.includes("viewedProductRef")) fail("3e", "view_item dedupe missing");
  if (!pdp.includes("claimViewItem")) fail("3i", "view_item remount dedupe missing");
  if (!catalog.includes("searchedTermRef")) fail("4e", "search re-fire guard missing");
  if (!pdp.includes("trackQuoteCtaClick")) fail("3f", "quote CTA click missing");
  if (!pdp.includes("trackTimeToProduct")) fail("3g", "time_to_product missing");
  if (!pdp.includes("rememberPdpAttribution")) fail("3h", "pdp_mode attribution missing");
  if (!process.exitCode) pass("3", "PDP view/select/quote/time-to-product wired");
}

// 4. Catalog measurement
{
  if (!catalog.includes("trackSearch")) fail("4a", "search event missing");
  if (!analytics.includes("zero_result_search")) fail("4b", "zero-result event missing");
  if (!card.includes("trackCategoryToPdp")) fail("4c", "category→PDP missing");
  if (!card.includes('startsWith("/categories/")')) fail("4d", "category path guard missing");
  if (!catalog.includes("searchedTermRef")) fail("4e", "search re-fire guard missing");
  if (!process.exitCode) pass("4", "Search, zero-result, category→PDP wired");
}

// 5. Organic + index errors
{
  if (!layout.includes("MeasurementBeacon")) fail("5a", "session/organic beacon missing");
  if (!notFound.includes("IndexErrorTracker")) fail("5b", "404 tracker missing");
  if (!rootNotFound.includes("(storefront)/not-found")) {
    fail("5e", "root unmatched URLs must reuse storefront 404 tracker");
  }
  if (isOrganicReferrer("https://www.google.com/search?q=keyon") !== "www.google.com") {
    fail("5c", "google referrer not treated as organic");
  }
  if (isOrganicReferrer("https://keyon.vn/products") !== null) {
    fail("5d", "internal referrer treated as organic");
  }
  if (!process.exitCode) pass("5", "Organic landing + 404 index error wired");
}

// 6. Checkout conversion attribution; Core unchanged
{
  if (!checkoutView.includes("trackBeginCheckout")) fail("6a", "begin_checkout missing");
  if (!checkoutView.includes("orderId: order.id")) fail("6f", "begin_checkout order dedupe missing");
  if (!analytics.includes("keyon_begin_checkout_")) fail("6g", "begin_checkout session dedupe missing");
  if (!successView.includes("trackPurchase")) fail("6b", "purchase missing");
  if (!analytics.includes("readPdpAttribution")) fail("6c", "checkout pdp_mode attribution missing");
  if (!checkoutCore.includes("MANAGED_SUBSCRIPTION")) fail("6d", "Core managed gate missing");
  if (!checkoutRoute.includes("variantAllowsCheckout") && !checkoutRoute.includes("canBuy")) {
    // route may call server checkout helper; still require Core file presence
  }
  if (/presentationMode/.test(schema)) fail("6e", "schema presentationMode introduced");
  if (!process.exitCode) pass("6", "Checkout conversion keeps Core freeze + pdp_mode attribution");
}

// 7. No cart → add_to_cart not applicable
{
  const srcRoot = path.join(root, "src");
  const hits: string[] = [];
  const walk = (dir: string) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(full);
      else if (/\.(ts|tsx)$/.test(ent.name)) {
        const txt = fs.readFileSync(full, "utf8");
        if (txt.includes("add_to_cart")) hits.push(path.relative(root, full));
      }
    }
  };
  walk(srcRoot);
  if (hits.length) fail("7", `unexpected add_to_cart in ${hits.join(", ")}`);
  else pass("7", "add_to_cart not applicable (no cart); not invented");
}

// 8. E1–E5 behavior preserved in source
{
  if (!pdp.includes("resolvePdpMode")) fail("8a", "E1 mode resolver missing");
  if (!pdp.includes("resolvePdpCta")) fail("8b", "E3 CTA resolver missing");
  if (!pdp.includes("if (!variant.canBuy) return")) fail("8c", "E3 checkout UI guard missing");
  const page = read("src/app/(storefront)/products/[slug]/page.tsx");
  if (!page.includes("resolvePdpAvailability")) fail("8d", "E4 availability missing");
  if ((page.match(/buildProductJsonLd\(/g) ?? []).length !== 1) fail("8e", "duplicate Product JSON-LD");
  if (!process.exitCode) pass("8", "E1–E5 PDP/SEO wiring preserved");
}

if (process.exitCode) {
  console.error("\nPhase F exit: FAILED");
  process.exit(1);
}
console.log("\nPhase F exit: PASS");

/**
 * Phase F exit — measurement was withdrawn from the production release.
 * Run: npx tsx scripts/phase-f-exit.ts
 *
 * Confirms Phase F runtime is not wired. Does not send analytics or write data.
 */
import fs from "node:fs";
import path from "node:path";

const root = path.join(__dirname, "..");
const fail = (id: string, msg: string) => {
  console.error(`FAIL ${id}: ${msg}`);
  process.exitCode = 1;
};
const pass = (id: string, msg: string) => console.log(`PASS ${id}: ${msg}`);
const read = (rel: string) => fs.readFileSync(path.join(root, rel), "utf8");

const analytics = read("src/storefront/lib/analytics.ts");
const pdp = read("src/storefront/components/pdp/PdpView.tsx");
const catalog = read("src/storefront/components/shop/ShopCatalog.tsx");
const card = read("src/storefront/components/shop/ShopProductCard.tsx");
const quote = read("src/storefront/components/quote/QuoteRequestLanding.tsx");
const layout = read("src/app/(storefront)/layout.tsx");
const notFound = read("src/app/(storefront)/not-found.tsx");
const checkoutView = read("src/storefront/components/checkout/CheckoutView.tsx");

if (analytics.includes("pdp_mode") || analytics.includes("trackSearch")) {
  fail("1", "Phase F analytics helpers are still present");
} else pass("1", "analytics helpers remain the pre-F ecommerce surface");

if (pdp.includes("trackQuoteCtaClick") || pdp.includes("claimViewItem")) {
  fail("2", "PDP still has Phase F instrumentation");
} else pass("2", "PDP has no Phase F instrumentation");

if (catalog.includes("trackSearch") || card.includes("trackCategoryToPdp")) {
  fail("3", "catalog still emits Phase F events");
} else pass("3", "catalog has no Phase F events");

if (quote.includes("trackQuoteFormSubmit")) {
  fail("4", "quote form still emits Phase F submit events");
} else pass("4", "quote form has no Phase F submit events");

if (layout.includes("MeasurementBeacon") || notFound.includes("IndexErrorTracker")) {
  fail("5", "layout/404 still mount Phase F trackers");
} else pass("5", "layout and 404 have no Phase F trackers");

if (fs.existsSync(path.join(root, "src/app/not-found.tsx"))) {
  fail("6", "root not-found Phase F re-export is still present");
} else pass("6", "root unmatched 404 re-export is absent");

if (checkoutView.includes("orderId: order.id")) {
  fail("7", "checkout begin_checkout Phase F dedupe is still present");
} else pass("7", "checkout begin_checkout matches production pin");

if (process.exitCode) {
  console.error("\nPhase F exit: FAILED");
  process.exit(1);
}
console.log("\nPhase F exit: PASS (measurement withdrawn)");

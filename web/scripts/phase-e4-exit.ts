/**
 * Phase E4 exit — PDP JSON-LD availability (E0-OD9) + SEO regression.
 * Run: npx tsx scripts/phase-e4-exit.ts
 *
 * Note: does not import product-json-ld / site-url (server-only).
 * Offer builder contract is asserted via source + availability resolver.
 */
import fs from "node:fs";
import path from "node:path";
import {
  resolvePdpAvailability,
  type ResolvePdpAvailabilityInput,
} from "../src/server/seo/pdp-availability";
import { resolvePdpMode } from "../src/storefront/lib/pdp-mode";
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

function expectAvail(
  id: string,
  input: ResolvePdpAvailabilityInput,
  expect: { emitOffer: boolean; availability: string | null; reasonIncludes?: string },
) {
  const got = resolvePdpAvailability(input);
  if (got.emitOffer !== expect.emitOffer) {
    fail(id, `emitOffer expected ${expect.emitOffer}, got ${got.emitOffer} (${got.reason})`);
  } else if (got.availability !== expect.availability) {
    fail(
      id,
      `availability expected ${expect.availability}, got ${got.availability} (${got.reason})`,
    );
  } else if (
    expect.reasonIncludes &&
    !got.reason.includes(expect.reasonIncludes)
  ) {
    fail(id, `reason ${got.reason} missing ${expect.reasonIncludes}`);
  } else pass(id, `${got.availability ?? "no-offer"} (${got.reason})`);
}

// —— 1. Active + SELF_SERVE + canBuy → InStock when price valid ——
expectAvail(
  "1",
  {
    productActive: true,
    canBuy: true,
    quoteRequired: false,
    fulfillmentStrategy: "INSTANT",
    priceVnd: 350000,
    instantInventory: "UNKNOWN",
  },
  { emitOffer: true, availability: "InStock" },
);

// —— 2. Quote-only + canBuy=false → not OutOfStock solely due to canBuy ——
{
  const got = resolvePdpAvailability({
    productActive: true,
    canBuy: false,
    quoteRequired: true,
    fulfillmentStrategy: "INSTANT",
    priceVnd: 990000,
    instantInventory: "UNKNOWN",
  });
  if (got.availability === "OutOfStock") {
    fail("2", "quote-only must not be OutOfStock from canBuy");
  } else if (!got.emitOffer || got.availability !== "LimitedAvailability") {
    fail("2", `expected LimitedAvailability offer, got ${JSON.stringify(got)}`);
  } else pass("2", "Quote-only → LimitedAvailability (not OutOfStock)");
}

// —— 3. Managed subscription → not OutOfStock solely due to canBuy ——
{
  const got = resolvePdpAvailability({
    productActive: true,
    canBuy: false,
    quoteRequired: false,
    fulfillmentStrategy: "MANAGED_SUBSCRIPTION",
    priceVnd: 1200000,
  });
  if (got.availability === "OutOfStock") {
    fail("3", "managed must not be OutOfStock from canBuy");
  } else if (!got.emitOffer || got.availability !== "LimitedAvailability") {
    fail("3", `expected LimitedAvailability, got ${JSON.stringify(got)}`);
  } else pass("3", "MANAGED_SUBSCRIPTION → LimitedAvailability");
}

// —— 4. True verified empty Instant inventory → OutOfStock ——
expectAvail(
  "4",
  {
    productActive: true,
    canBuy: true,
    quoteRequired: false,
    fulfillmentStrategy: "INSTANT",
    priceVnd: 350000,
    instantInventory: "VERIFIED_EMPTY",
  },
  { emitOffer: true, availability: "OutOfStock", reasonIncludes: "verified_empty" },
);

// —— 5. Unknown inventory → no invented OutOfStock ——
expectAvail(
  "5",
  {
    productActive: true,
    canBuy: true,
    quoteRequired: false,
    fulfillmentStrategy: "INSTANT",
    priceVnd: 350000,
    instantInventory: "UNKNOWN",
  },
  { emitOffer: true, availability: "InStock" },
);

// —— 6. Missing price → no invalid Offer ——
{
  const got = resolvePdpAvailability({
    productActive: true,
    canBuy: true,
    quoteRequired: false,
    fulfillmentStrategy: "INSTANT",
    priceVnd: 0,
  });
  const builder = read("src/server/seo/product-json-ld.ts");
  if (got.emitOffer) {
    fail("6a", "zero price must not emitOffer");
  } else if (
    !builder.includes("input.priceVnd > 0") ||
    !builder.includes("emitOffer")
  ) {
    fail("6b", "product-json-ld missing price/emitOffer guards");
  } else pass("6", "Missing/invalid price → no Offer");
}

// —— 7. Missing rating → no AggregateRating ——
{
  const builder = read("src/server/seo/product-json-ld.ts");
  const page = read("src/app/(storefront)/products/[slug]/page.tsx");
  // Fail only on emitted schema type — comments mentioning AggregateRating are OK.
  if (
    /"@type"\s*:\s*"AggregateRating"/.test(builder) ||
    /"@type"\s*:\s*"AggregateRating"/.test(page) ||
    /\baggregateRating\s*:/.test(builder) ||
    /\baggregateRating\s*:/.test(page)
  ) {
    fail("7", "invented AggregateRating");
  } else pass("7", "No AggregateRating when ratings absent");
}

// —— 8. Missing image → no invented image URL ——
{
  const builder = read("src/server/seo/product-json-ld.ts");
  if (!builder.includes("...(image ? { image: [image] } : {})")) {
    fail("8", "image omission guard missing");
  } else if (
    /https?:\/\/placeholder\.|https?:\/\/example\.com\/.*image|\/fake-product\.png/i.test(
      builder,
    )
  ) {
    fail("8", "invented image URL pattern");
  } else pass("8", "Missing image → omitted");
}

// —— 9. Inactive product → existing notFound behavior ——
{
  const page = read("src/app/(storefront)/products/[slug]/page.tsx");
  const got = resolvePdpAvailability({
    productActive: false,
    canBuy: false,
    priceVnd: 100000,
  });
  if (!page.includes("if (!product || !product.active) notFound()")) {
    fail("9a", "inactive notFound missing");
  } else if (got.emitOffer) {
    fail("9b", "inactive must not emit Offer");
  } else pass("9", "Inactive → notFound + no Offer");
}

// —— 10. Synthetic Mode B quote fixture ——
{
  const mode = resolvePdpMode({
    offeringProfile: "SOFTWARE",
    salesMotion: "QUOTE_REQUIRED",
    fulfillmentStrategy: "INSTANT",
  });
  const canBuy = variantAllowsCheckout({
    salesMotion: "QUOTE_REQUIRED",
    fulfillmentStrategy: "INSTANT",
  });
  const quoteRequired = variantShowsQuoteCta({ salesMotion: "QUOTE_REQUIRED" });
  const got = resolvePdpAvailability({
    productActive: true,
    canBuy,
    quoteRequired,
    fulfillmentStrategy: "INSTANT",
    priceVnd: 5000000,
  });
  if (mode !== "BUSINESS") fail("10a", `mode ${mode}`);
  else if (canBuy) fail("10b", "QUOTE_REQUIRED+INSTANT must not canBuy");
  else if (got.availability !== "LimitedAvailability") {
    fail("10c", `expected LimitedAvailability got ${got.availability}`);
  } else pass("10", "Synthetic Mode B quote → LimitedAvailability");
}

// —— 11. M365 Personal fixture ——
{
  const mode = resolvePdpMode({
    offeringProfile: "SOFTWARE",
    salesMotion: "SELF_SERVE",
    fulfillmentStrategy: "MANAGED_SUBSCRIPTION",
  });
  const canBuy = variantAllowsCheckout({
    salesMotion: "SELF_SERVE",
    fulfillmentStrategy: "MANAGED_SUBSCRIPTION",
  });
  const got = resolvePdpAvailability({
    productActive: true,
    canBuy,
    quoteRequired: false,
    fulfillmentStrategy: "MANAGED_SUBSCRIPTION",
    priceVnd: 990000,
  });
  if (mode !== "SUBSCRIPTION_INFRA") fail("11a", `mode ${mode}`);
  else if (canBuy) fail("11b", "managed must not canBuy");
  else if (got.availability !== "LimitedAvailability") {
    fail("11c", `got ${got.availability}`);
  } else pass("11", "M365 Personal managed → LimitedAvailability");
}

// —— 12. Acronis fixture (INFRASTRUCTURE / Mode C) ——
{
  const mode = resolvePdpMode({
    offeringProfile: "INFRASTRUCTURE",
    salesMotion: "SELF_SERVE",
    fulfillmentStrategy: "MANUAL",
  });
  const canBuy = variantAllowsCheckout({
    salesMotion: "SELF_SERVE",
    fulfillmentStrategy: "MANUAL",
  });
  const got = resolvePdpAvailability({
    productActive: true,
    canBuy,
    quoteRequired: false,
    fulfillmentStrategy: "MANUAL",
    priceVnd: 2500000,
  });
  if (mode !== "SUBSCRIPTION_INFRA") fail("12a", `mode ${mode}`);
  else if (!canBuy || got.availability !== "InStock") {
    fail("12b", `expected InStock buyable, got canBuy=${canBuy} ${got.availability}`);
  } else pass("12", "Acronis INFRASTRUCTURE buyable → InStock");
}

// —— 13. Multiple variants with different prices ——
{
  const page = read("src/app/(storefront)/products/[slug]/page.tsx");
  // Documented: single Offer for initial/default variant — no multi-Offer fan-out
  if (page.includes("AggregateOffer")) {
    fail("13a", "unexpected AggregateOffer invent");
  } else if (
    !page.includes("initial/default selected variant") &&
    !page.includes("Multi-variant")
  ) {
    fail("13b", "multi-variant Offer policy not documented in page");
  } else if (!page.includes("activeVariant.priceVnd")) {
    fail("13c", "Offer price must use selected/default variant price");
  } else pass("13", "Single Offer = initial/default variant price");
}

// —— 14. No duplicate Product JSON-LD ——
{
  const page = read("src/app/(storefront)/products/[slug]/page.tsx");
  const builds = page.match(/buildProductJsonLd\(/g) ?? [];
  if (builds.length !== 1) {
    fail("14", `expected 1 Product JSON-LD build, got ${builds.length}`);
  } else pass("14", "Single Product JSON-LD graph");
}

// —— 15. Valid BreadcrumbList ——
{
  const structured = read("src/server/seo/structured-data.ts");
  const page = read("src/app/(storefront)/products/[slug]/page.tsx");
  if (!structured.includes('"@type": "BreadcrumbList"')) {
    fail("15a", "BreadcrumbList builder missing");
  } else if (!page.includes("buildBreadcrumbJsonLd")) {
    fail("15b", "page missing breadcrumb");
  } else if (
    !page.includes('{ name: \"Trang chủ\", path: \"/\" }') &&
    !page.includes('name: "Trang chủ"')
  ) {
    fail("15c", "PDP breadcrumb hierarchy missing home");
  } else pass("15", "BreadcrumbList wiring OK");
}

// —— 16. Canonical URL unchanged ——
{
  const page = read("src/app/(storefront)/products/[slug]/page.tsx");
  if (!page.includes("product.canonicalUrl") || !page.includes("alternates: { canonical }")) {
    fail("16", "canonical metadata wiring changed unexpectedly");
  } else pass("16", "Canonical URL generation preserved");
}

// —— 17. Sitemap/category regression ——
{
  const sitemap = read("src/app/sitemap.ts");
  const pagePath = path.join(root, "src/app/(storefront)/products/[slug]/page.tsx");
  if (!fs.existsSync(pagePath)) fail("17a", "PDP route missing");
  else if (!sitemap.includes("/products/")) fail("17b", "sitemap products missing");
  else if (!fs.existsSync(path.join(root, "src/app/(storefront)/categories/[slug]/page.tsx"))) {
    fail("17c", "categories route missing");
  } else pass("17", "Sitemap/category/route structure preserved");
}

// —— Wiring / Core / CTA regression ——
{
  const page = read("src/app/(storefront)/products/[slug]/page.tsx");
  const checkout = read("src/lib/variant-checkout.ts");
  const view = read("src/storefront/components/pdp/PdpView.tsx");
  const avail = read("src/server/seo/pdp-availability.ts");
  const builder = read("src/server/seo/product-json-ld.ts");

  if (page.includes('canBuy ? "InStock" : "OutOfStock"')) {
    fail("X1", "old canBuy stock mapping still present");
  } else if (!page.includes("resolvePdpAvailability")) {
    fail("X1", "page not wired to resolver");
  } else if (!avail.includes("LimitedAvailability")) {
    fail("X1", "resolver missing LimitedAvailability");
  } else if (!builder.includes("LimitedAvailability") && !builder.includes("SchemaAvailability")) {
    fail("X1", "product-json-ld missing SchemaAvailability support");
  } else pass("X1", "OD9 wiring present");

  if (!checkout.includes("MANAGED_SUBSCRIPTION")) fail("X2", "checkout Core drift");
  else pass("X2", "variant-checkout.ts gate present (unchanged contract)");

  if (!view.includes("resolvePdpCta") || !view.includes("data-pdp-sticky-cta")) {
    fail("X3", "E3 CTA/Sticky regression");
  } else pass("X3", "E3 CTA/Sticky preserved");

  if (!page.includes("InventoryReadModel.getBySku")) {
    fail("X4", "Instant verified inventory read missing for OutOfStock path");
  } else pass("X4", "Instant inventory evidence wired via InventoryReadModel");
}

// —— Golden SKU mode map (synthetic commercial flags; no catalog invent) ——
{
  const golden: Array<{
    slug: string;
    offeringProfile: string | null;
    salesMotion: string;
    fulfillmentStrategy: string;
    expectMode: string;
  }> = [
    { slug: "windows-11-pro", offeringProfile: "SOFTWARE", salesMotion: "SELF_SERVE", fulfillmentStrategy: "INSTANT", expectMode: "CONSUMER" },
    { slug: "kaspersky-standard", offeringProfile: "SOFTWARE", salesMotion: "SELF_SERVE", fulfillmentStrategy: "INSTANT", expectMode: "CONSUMER" },
    { slug: "office-2024-home", offeringProfile: "SOFTWARE", salesMotion: "SELF_SERVE", fulfillmentStrategy: "INSTANT", expectMode: "CONSUMER" },
    { slug: "windows-server-2025-standard", offeringProfile: "SOFTWARE", salesMotion: "SELF_SERVE", fulfillmentStrategy: "MANUAL", expectMode: "CONSUMER" },
    { slug: "microsoft-365-personal", offeringProfile: "SOFTWARE", salesMotion: "SELF_SERVE", fulfillmentStrategy: "MANAGED_SUBSCRIPTION", expectMode: "SUBSCRIPTION_INFRA" },
    { slug: "cloud-server", offeringProfile: "INFRASTRUCTURE", salesMotion: "SELF_SERVE", fulfillmentStrategy: "MANUAL", expectMode: "SUBSCRIPTION_INFRA" },
    { slug: "acronis-cyber-protect-cloud", offeringProfile: "INFRASTRUCTURE", salesMotion: "SELF_SERVE", fulfillmentStrategy: "MANUAL", expectMode: "SUBSCRIPTION_INFRA" },
    { slug: "vps-windows", offeringProfile: "INFRASTRUCTURE", salesMotion: "SELF_SERVE", fulfillmentStrategy: "MANUAL", expectMode: "SUBSCRIPTION_INFRA" },
    { slug: "dedicated-server", offeringProfile: "INFRASTRUCTURE", salesMotion: "SELF_SERVE", fulfillmentStrategy: "MANUAL", expectMode: "SUBSCRIPTION_INFRA" },
  ];

  let ok = true;
  for (const g of golden) {
    const mode = resolvePdpMode({
      offeringProfile: g.offeringProfile,
      salesMotion: g.salesMotion,
      fulfillmentStrategy: g.fulfillmentStrategy,
    });
    const canBuy = variantAllowsCheckout({
      salesMotion: g.salesMotion,
      fulfillmentStrategy: g.fulfillmentStrategy,
    });
    const quoteRequired = variantShowsQuoteCta({ salesMotion: g.salesMotion });
    const avail = resolvePdpAvailability({
      productActive: true,
      canBuy,
      quoteRequired,
      fulfillmentStrategy: g.fulfillmentStrategy,
      priceVnd: 100000,
      instantInventory: "UNKNOWN",
    });
    if (mode !== g.expectMode) {
      fail("G", `${g.slug} mode ${mode} ≠ ${g.expectMode}`);
      ok = false;
    }
    if (!canBuy && avail.availability === "OutOfStock") {
      fail("G", `${g.slug} OutOfStock from !canBuy`);
      ok = false;
    }
  }
  if (ok) pass("G", "Golden SKU commercial→availability map OK (synthetic flags)");
}

if (process.exitCode) {
  console.error("\nPhase E4 exit: FAILED");
  process.exit(1);
}
console.log("\nPhase E4 exit: PASS");

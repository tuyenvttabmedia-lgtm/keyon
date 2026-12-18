/**
 * Phase E5-A integrated exit — combined E1–E4 candidate verification.
 * Run: npx tsx scripts/phase-e5a-exit.ts
 *
 * Does not import server-only SEO modules. Uses pure resolvers + source wiring.
 */
import fs from "node:fs";
import path from "node:path";
import { resolvePdpMode } from "../src/storefront/lib/pdp-mode";
import { resolvePdpCta, buildPdpQuoteHref } from "../src/storefront/lib/pdp-cta";
import { resolvePdpAvailability } from "../src/server/seo/pdp-availability";
import {
  variantAllowsCheckout,
  variantShowsQuoteCta,
} from "../src/lib/variant-checkout";
import { subscriptionFactRows } from "../src/storefront/lib/pdp-info";

const root = path.join(__dirname, "..");
const fail = (id: string, msg: string) => {
  console.error(`FAIL ${id}: ${msg}`);
  process.exitCode = 1;
};
const pass = (id: string, msg: string) => console.log(`PASS ${id}: ${msg}`);

function read(rel: string) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

type Golden = {
  slug: string;
  offeringProfile: string | null;
  salesMotion: string;
  fulfillmentStrategy: string;
  expectMode: "CONSUMER" | "BUSINESS" | "SUBSCRIPTION_INFRA";
};

const GOLDEN: Golden[] = [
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

// —— 1. Combined golden SKU: mode + CTA + availability ——
{
  let ok = true;
  for (const g of GOLDEN) {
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
    const cta = resolvePdpCta({
      canBuy,
      quoteRequired,
      fulfillmentStrategy: g.fulfillmentStrategy,
      planLayout: g.offeringProfile === "INFRASTRUCTURE",
    });
    const avail = resolvePdpAvailability({
      productActive: true,
      canBuy,
      quoteRequired,
      fulfillmentStrategy: g.fulfillmentStrategy,
      priceVnd: 100000,
      instantInventory: "UNKNOWN",
    });

    if (mode !== g.expectMode) {
      fail("1", `${g.slug} mode ${mode} ≠ ${g.expectMode}`);
      ok = false;
    }

    if (g.fulfillmentStrategy === "MANAGED_SUBSCRIPTION") {
      if (cta.primaryKind !== "MANAGED_CONTACT" || cta.stickyKind !== "MANAGED_CONTACT") {
        fail("1", `${g.slug} managed CTA ${cta.primaryKind}`);
        ok = false;
      }
      if (avail.availability !== "LimitedAvailability") {
        fail("1", `${g.slug} managed JSON-LD ${avail.availability}`);
        ok = false;
      }
      if (canBuy) {
        fail("1", `${g.slug} managed must not canBuy`);
        ok = false;
      }
    } else if (canBuy) {
      if (cta.primaryKind !== "BUY" || cta.stickyKind !== "BUY") {
        fail("1", `${g.slug} buyable CTA ${cta.primaryKind}`);
        ok = false;
      }
      if (avail.availability !== "InStock") {
        fail("1", `${g.slug} buyable JSON-LD ${avail.availability}`);
        ok = false;
      }
    }

    if (!canBuy && avail.availability === "OutOfStock") {
      fail("1", `${g.slug} OutOfStock from !canBuy`);
      ok = false;
    }
    if (cta.stickyKind !== cta.primaryKind) {
      fail("1", `${g.slug} stickyKind ≠ primaryKind`);
      ok = false;
    }
  }
  if (ok) pass("1", "Golden SKU mode+CTA+JSON-LD integrated map OK");
}

// —— 2. Synthetic Mode B quote-only: CTA + availability together ——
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
  const cta = resolvePdpCta({ canBuy, quoteRequired, fulfillmentStrategy: "INSTANT" });
  const avail = resolvePdpAvailability({
    productActive: true,
    canBuy,
    quoteRequired,
    fulfillmentStrategy: "INSTANT",
    priceVnd: 2_000_000,
  });
  const href = buildPdpQuoteHref({ productSlug: "synthetic-quote", variantId: "var_q" });
  if (mode !== "BUSINESS") fail("2a", `mode ${mode}`);
  else if (canBuy) fail("2b", "quote+INSTANT must not canBuy");
  else if (cta.primaryKind !== "QUOTE" || cta.stickyKind !== "QUOTE") {
    fail("2c", `CTA ${cta.primaryKind}/${cta.stickyKind}`);
  } else if (avail.availability !== "LimitedAvailability") {
    fail("2d", `JSON-LD ${avail.availability}`);
  } else if (!href.includes("product=synthetic-quote") || !href.includes("variant=var_q")) {
    fail("2e", `quote href ${href}`);
  } else pass("2", "Mode B quote-only: CTA QUOTE + LimitedAvailability + quote URL");
}

// —— 3. Buy + quote (B5 QUOTE_REQUIRED+MANUAL) ——
{
  const canBuy = variantAllowsCheckout({
    salesMotion: "QUOTE_REQUIRED",
    fulfillmentStrategy: "MANUAL",
  });
  const quoteRequired = variantShowsQuoteCta({ salesMotion: "QUOTE_REQUIRED" });
  const cta = resolvePdpCta({
    canBuy,
    quoteRequired,
    fulfillmentStrategy: "MANUAL",
  });
  const avail = resolvePdpAvailability({
    productActive: true,
    canBuy,
    quoteRequired,
    fulfillmentStrategy: "MANUAL",
    priceVnd: 1_500_000,
  });
  if (!canBuy) fail("3a", "QUOTE_REQUIRED+MANUAL must canBuy (B5)");
  else if (cta.primaryKind !== "BUY" || !cta.showSecondaryQuote) {
    fail("3b", "buy+quote CTA matrix");
  } else if (cta.secondaryLabel !== "Yêu cầu báo giá") {
    fail("3c", `secondary ${cta.secondaryLabel}`);
  } else if (avail.availability !== "InStock") {
    fail("3d", `buyable quote-required JSON-LD ${avail.availability}`);
  } else pass("3", "Purchase+consultation: Buy primary + quote secondary + InStock");
}

// —— 4. Variant switch updates CTA and quote URL; sticky follows ——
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
  const hrefA = buildPdpQuoteHref({ productSlug: "cloud-server", variantId: "plan_a" });
  const hrefB = buildPdpQuoteHref({ productSlug: "cloud-server", variantId: "plan_b" });
  const view = read("src/storefront/components/pdp/PdpView.tsx");
  if (buy.primaryKind === quote.primaryKind) fail("4a", "variant switch CTA unchanged");
  else if (hrefA === hrefB) fail("4b", "quote URL does not change with variant");
  else if (!view.includes("resolvePdpCta") || !view.includes("variant.quoteRequired")) {
    fail("4c", "PdpView not bound to selected variant flags");
  } else if (!view.includes("cta={cta}") || !view.includes("quoteHref={quoteHref}")) {
    fail("4d", "purchase panel / sticky not sharing resolver outputs");
  } else pass("4", "Variant/plan switch updates CTA, quote URL, shared sticky resolver");
}

// —— 5. Instant empty vs unknown vs managed JSON-LD ——
{
  const empty = resolvePdpAvailability({
    productActive: true,
    canBuy: true,
    quoteRequired: false,
    fulfillmentStrategy: "INSTANT",
    priceVnd: 350000,
    instantInventory: "VERIFIED_EMPTY",
  });
  const unknown = resolvePdpAvailability({
    productActive: true,
    canBuy: true,
    quoteRequired: false,
    fulfillmentStrategy: "INSTANT",
    priceVnd: 350000,
    instantInventory: "UNKNOWN",
  });
  const noPrice = resolvePdpAvailability({
    productActive: true,
    canBuy: true,
    fulfillmentStrategy: "INSTANT",
    priceVnd: 0,
  });
  if (empty.availability !== "OutOfStock") fail("5a", "verified empty must OutOfStock");
  else if (unknown.availability !== "InStock") fail("5b", "unknown inventory invented OutOfStock");
  else if (noPrice.emitOffer) fail("5c", "invalid price emitted Offer");
  else pass("5", "Inventory/price JSON-LD honesty integrated");
}

// —— 6. M365 managed facts + no auto-billing claim ——
{
  const rows = subscriptionFactRows({
    license: {
      termLabel: "1 năm",
      seats: "1 người dùng",
      channelLabel: "Retail",
      activationLabel: "Product Key",
      platformLabels: ["Windows"],
    } as never,
    fulfillmentStrategy: "MANAGED_SUBSCRIPTION",
    deliveryLabel: "KEYON xử lý",
    licenseModel: "PERPETUAL",
  });
  const blob = JSON.stringify(rows);
  const view = read("src/storefront/components/pdp/PdpView.tsx");
  if (/PERPETUAL/i.test(blob)) fail("6a", "contradictory licenseModel exposed");
  else if (!rows.some((r) => r.label === "Gia hạn" && /không tự động trừ tiền/.test(r.value))) {
    fail("6b", "managed renewal honesty missing");
  } else if (/tự động trừ tiền/.test(view) && !/không tự động trừ tiền/.test(view)) {
    fail("6c", "auto-billing claim");
  } else pass("6", "M365 managed facts honest; licenseModel omitted");
}

// —— 7. Wiring / Core / SEO freeze / one PDP ——
{
  const page = read("src/app/(storefront)/products/[slug]/page.tsx");
  const view = read("src/storefront/components/pdp/PdpView.tsx");
  const checkout = read("src/lib/variant-checkout.ts");
  const schema = read("prisma/schema.prisma");
  const availSrc = read("src/server/seo/pdp-availability.ts");
  const ctaSrc = read("src/storefront/lib/pdp-cta.ts");

  if (!fs.existsSync(path.join(root, "src/app/(storefront)/products/[slug]/page.tsx"))) {
    fail("7a", "PDP route missing");
  }
  if ((view.match(/export function PdpView/g) ?? []).length !== 1) {
    fail("7b", "PdpView export count");
  }
  if (/audience\s+String|presentationMode/i.test(schema)) fail("7c", "Audience/presentationMode schema");
  if (!page.includes("resolvePdpMode")) fail("7d", "mode resolver not wired");
  if (!page.includes("resolvePdpAvailability")) fail("7e", "availability resolver not wired");
  if (page.includes('canBuy ? "InStock" : "OutOfStock"')) fail("7f", "old JSON-LD mapping");
  if (/if\s*\(\s*!canBuy\s*\)\s*return\s*null/.test(view)) fail("7g", "sticky still hides on !canBuy");
  if (!view.includes("if (!variant.canBuy) return")) fail("7h", "UI checkout guard missing");
  if (!checkout.includes("MANAGED_SUBSCRIPTION")) fail("7i", "Core managed gate missing");
  if (
    /from\s+["'][^"']*pdp-cta["']/.test(availSrc) ||
    /from\s+["'][^"']*pdp-availability["']/.test(ctaSrc)
  ) {
    fail("7j", "CTA and availability resolvers coupled");
  }
  if ((page.match(/buildProductJsonLd\(/g) ?? []).length !== 1) fail("7k", "duplicate Product JSON-LD");
  if (!page.includes("buildBreadcrumbJsonLd")) fail("7l", "breadcrumb missing");
  if (!page.includes("buildFaqPageJsonLd")) fail("7m", "FAQ JSON-LD missing");
  if (!page.includes("product.canonicalUrl") || !page.includes("alternates: { canonical }")) {
    fail("7n", "canonical wiring");
  }
  if (!page.includes("if (!product || !product.active) notFound()")) fail("7o", "inactive notFound");
  if (!process.exitCode) pass("7", "Wiring, Core freeze, SEO freeze, one PDP system");
}

// —— 8. E1–E4 exit scripts remain present ——
{
  for (const f of [
    "scripts/phase-e1-exit.ts",
    "scripts/phase-e2-exit.ts",
    "scripts/phase-e3-exit.ts",
    "scripts/phase-e4-exit.ts",
  ]) {
    if (!fs.existsSync(path.join(root, f))) fail("8", `${f} missing`);
  }
  if (!process.exitCode) pass("8", "E1–E4 exit scripts present on candidate");
}

if (process.exitCode) {
  console.error("\nPhase E5-A integrated exit: FAILED");
  process.exit(1);
}
console.log("\nPhase E5-A integrated exit: PASS");

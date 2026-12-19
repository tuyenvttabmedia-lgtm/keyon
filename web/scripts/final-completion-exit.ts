/**
 * Final completion exit — Office canonical + quote variant binding.
 * Run: npx tsx scripts/final-completion-exit.ts
 * Pure/source checks. Does not write production data.
 */
import fs from "node:fs";
import path from "node:path";
import { resolveProductCanonicalUrl } from "../src/server/seo/product-canonical";
import {
  bindQuoteSearchParams,
  validateQuoteInterests,
  type QuoteCatalogProduct,
} from "../src/lib/quote-variant";
const root = path.join(__dirname, "..");
const fail = (id: string, msg: string) => {
  console.error(`FAIL ${id}: ${msg}`);
  process.exitCode = 1;
};
const pass = (id: string, msg: string) => console.log(`PASS ${id}: ${msg}`);
const read = (rel: string) => fs.readFileSync(path.join(root, rel), "utf8");

const origin = "https://keyon.vn";

{
  const office = resolveProductCanonicalUrl({
    slug: "office-2024-home",
    storedCanonical: "https://keyon.vn/products/office-home-2024",
    fallbackCanonical: `${origin}/products/office-2024-home`,
    origin,
  });
  if (office !== "https://keyon.vn/products/office-2024-home") {
    fail("seo-1", `Office canonical ${office}`);
  } else pass("seo-1", "Office 2024 Home canonical uses live slug");

  const self = resolveProductCanonicalUrl({
    slug: "windows-11-pro",
    storedCanonical: "https://keyon.vn/products/windows-11-pro",
    fallbackCanonical: `${origin}/products/windows-11-pro`,
    origin,
  });
  if (self !== "https://keyon.vn/products/windows-11-pro") {
    fail("seo-2", "self canonical rewritten");
  } else pass("seo-2", "matching stored canonical kept");

  const empty = resolveProductCanonicalUrl({
    slug: "cloud-server",
    storedCanonical: null,
    fallbackCanonical: `${origin}/products/cloud-server`,
    origin,
  });
  if (empty !== `${origin}/products/cloud-server`) fail("seo-3", "fallback canonical");
  else pass("seo-3", "empty stored canonical falls back to live path");
}

{
  const page = read("src/app/(storefront)/products/[slug]/page.tsx");
  if (!page.includes("resolveProductCanonicalUrl")) fail("seo-4", "page canonical resolver missing");
  if (!page.includes("url: canonical") && !page.includes("url: canonical,")) {
    // openGraph url uses canonical variable
  }
  if (!page.includes("url: canonical")) fail("seo-5", "og:url must use resolved canonical");
  if (!page.includes("absoluteUrl(`/products/${product.slug}`)")) {
    fail("seo-6", "JSON-LD URL must stay on live product slug");
  }
  const sitemap = read("src/app/sitemap.ts");
  if (!sitemap.includes("`/products/${p.slug}`") && !sitemap.includes("/products/${p.slug}")) {
    fail("seo-7", "sitemap must emit live product slug");
  }
  if (sitemap.includes("canonicalUrl")) fail("seo-8", "sitemap must not use stored canonicalUrl");
  const nextConfig = read("next.config.ts");
  if (
    !nextConfig.includes('source: "/products/office-home-2024"') ||
    !nextConfig.includes('destination: "/products/office-2024-home"')
  ) {
    fail("seo-9", "alias redirect missing");
  }
  if (nextConfig.includes('source: "/products/office-2024-home"')) {
    fail("seo-10", "live Office URL must not redirect");
  }
  if (!process.exitCode) pass("seo-4", "canonical, og:url, JSON-LD, sitemap, redirect wired");
}

const catalog: QuoteCatalogProduct[] = [
  {
    slug: "microsoft-365-personal",
    name: "Microsoft 365 Personal",
    variants: [
      {
        id: "var-m365",
        name: "Microsoft 365 Personal - 1 Năm",
        sku: "MS365-PERSONAL-1Y",
        active: true,
      },
    ],
  },
  {
    slug: "cloud-server",
    name: "VPS Linux",
    variants: [
      {
        id: "var-vps",
        name: "VPS Linux Basic · 1 tháng",
        sku: "KYN-CS-BASIC-1M",
        active: true,
      },
    ],
  },
];

{
  const bound = bindQuoteSearchParams({
    productSlug: "microsoft-365-personal",
    variantId: "var-m365",
    catalog,
  });
  if (bound.status !== "bound" || bound.variant?.id !== "var-m365") {
    fail("quote-1", "valid product+variant");
  } else pass("quote-1", "valid product + valid variant binds");

  const missingVariant = bindQuoteSearchParams({
    productSlug: "microsoft-365-personal",
    catalog,
  });
  if (missingVariant.status !== "product_only" || missingVariant.variant) {
    fail("quote-2", "product + missing variant");
  } else pass("quote-2", "product without variant binds product only");

  const invalid = bindQuoteSearchParams({
    productSlug: "microsoft-365-personal",
    variantId: "does-not-exist",
    catalog,
  });
  if (invalid.status !== "invalid_variant" || invalid.variant) {
    fail("quote-3", "invalid variant");
  } else pass("quote-3", "invalid variant is not bound");

  const mismatch = bindQuoteSearchParams({
    productSlug: "microsoft-365-personal",
    variantId: "var-vps",
    catalog,
  });
  if (mismatch.status !== "variant_mismatch" || mismatch.variant) {
    fail("quote-4", "cross-product variant");
  } else pass("quote-4", "variant from another product is rejected");

  const missingProduct = bindQuoteSearchParams({
    productSlug: "no-such-product",
    variantId: "var-m365",
    catalog,
  });
  if (missingProduct.status !== "missing_product" || missingProduct.product) {
    fail("quote-5", "missing product");
  } else pass("quote-5", "missing product is not bound");

  const legacy = bindQuoteSearchParams({ catalog });
  if (legacy.status !== "legacy") fail("quote-6", "legacy URL");
  else pass("quote-6", "legacy quote URL without product/variant stays unbound");
}

{
  const ok = validateQuoteInterests(
    [
      {
        slug: "microsoft-365-personal",
        name: "spoofed",
        variantId: "var-m365",
        variantName: "spoofed plan",
      },
    ],
    catalog,
  );
  if (!ok.ok || ok.items[0]?.name !== "Microsoft 365 Personal" || ok.items[0]?.variantName !== "Microsoft 365 Personal - 1 Năm") {
    fail("quote-7", "server must rewrite names from catalog");
  } else pass("quote-7", "server stores catalog product and variant names");

  const legacyPost = validateQuoteInterests(
    [{ slug: "microsoft-365-personal", name: "Microsoft 365 Personal" }],
    catalog,
  );
  if (!legacyPost.ok || legacyPost.items[0]?.variantId) fail("quote-8", "legacy payload");
  else pass("quote-8", "legacy quote payload without variant remains valid");

  const bad = validateQuoteInterests(
    [{ slug: "microsoft-365-personal", name: "Microsoft 365 Personal", variantId: "var-vps" }],
    catalog,
  );
  if (bad.ok) fail("quote-9", "cross-product variant accepted");
  else pass("quote-9", "server rejects variant from another product");
}

{
  const analytics = read("src/storefront/lib/analytics.ts");
  const layout = read("src/app/(storefront)/layout.tsx");
  const pdp = read("src/storefront/components/pdp/PdpView.tsx");
  if (analytics.includes("pdp_mode") || analytics.includes("time_to_product")) {
    fail("f-1", "Phase F analytics helpers must stay undeployed");
  }
  if (layout.includes("MeasurementBeacon")) fail("f-2", "MeasurementBeacon must stay undeployed");
  if (pdp.includes("trackQuoteCtaClick") || pdp.includes("claimViewItem")) {
    fail("f-3", "PDP Phase F instrumentation must stay undeployed");
  }
  if (!process.exitCode) pass("f-1", "Phase F measurement runtime is not in this release");
}

{
  const quotePage = read("src/app/(storefront)/contact/quote/page.tsx");
  const quoteApi = read("src/app/api/quote/route.ts");
  const checkout = read("src/lib/variant-checkout.ts");
  if (!quotePage.includes("variant")) fail("quote-10", "quote page ignores variant");
  if (!quoteApi.includes("resolveQuoteInterests")) fail("quote-11", "API validation missing");
  if (!checkout.includes("MANAGED_SUBSCRIPTION")) fail("core-1", "checkout core gate missing");
  if (!process.exitCode) pass("quote-10", "quote page and API carry validated variant context");
}

if (process.exitCode) {
  console.error("\nFinal completion exit: FAILED");
  process.exit(1);
}
console.log("\nFinal completion exit: PASS");

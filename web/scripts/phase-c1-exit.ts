/**
 * Phase C1 — catalog filter/search/sitemap exit checks (no DB writes).
 * Run: npx tsx scripts/phase-c1-exit.ts
 */
import { PRODUCT_CATEGORY_KEYS } from "../src/storefront/lib/product-cms";
import {
  brandsEligibleForSitemap,
} from "../src/storefront/lib/sitemap-brands";
import {
  buildShopSearchHaystack,
  normalizeSearchText,
  resolveShopPlatforms,
  shopSearchMatches,
} from "../src/storefront/lib/shop-search";
import { filterProducts } from "../src/storefront/components/shop/shop-utils";
import type { ShopProduct } from "../src/storefront/components/shop/types";

let failed = 0;

function assert(cond: boolean, msg: string) {
  if (!cond) {
    console.error("FAIL:", msg);
    failed += 1;
  } else {
    console.log("OK:", msg);
  }
}

/** Approved C0 production matrix (slug → categoryKey). No remapping in C1. */
const APPROVED_CATEGORY_BY_SLUG: Record<string, string> = {
  "windows-11-home": "windows",
  "windows-11-pro": "windows",
  "windows-11-pro-for-workstations": "windows",
  "windows-server-2025-standard": "windows",
  "microsoft-365-personal": "office",
  "office-2024-home": "office",
  "kaspersky-standard": "security",
  "kaspersky-plus": "security",
  "kaspersky-premium": "security",
  "bitdefender-total-security": "security",
  "acronis-cyber-protect-cloud": "backup",
  "adobe-illustrator": "adobe",
  "autodesk-autocad-lt-2027": "autodesk",
  "cloud-server": "cloud",
  "vps-windows": "cloud",
  "dedicated-server": "cloud",
};

const PUBLIC_CATEGORY_KEYS = [
  "windows",
  "office",
  "security",
  "backup",
  "adobe",
  "autodesk",
  "cloud",
  "hosting",
] as const;

function mockProduct(
  partial: Partial<ShopProduct> &
    Pick<ShopProduct, "id" | "productName" | "brandName" | "brandSlug" | "slug">,
): ShopProduct {
  const packageName = partial.packageName ?? partial.productName;
  const skus = partial.skus ?? [];
  const searchHaystack =
    partial.searchHaystack ??
    buildShopSearchHaystack({
      productName: partial.productName,
      brandName: partial.brandName,
      packageName,
      slug: partial.slug,
      skus,
    });
  return {
    id: partial.id,
    brandName: partial.brandName,
    brandSlug: partial.brandSlug,
    productName: partial.productName,
    packageName,
    slug: partial.slug,
    skus,
    searchHaystack,
    priceVnd: partial.priceVnd ?? 100_000,
    receiveLabel: "Key",
    receiveKind: "key",
    deliveryLabel: "Manual",
    deliveryActionLabel: "Manual",
    href: `/products/${partial.slug}`,
    ctaLabel: "Mua ngay",
    categoryId: partial.categoryId ?? "other",
    licenseTypes: partial.licenseTypes ?? ["retail"],
    platforms: partial.platforms ?? [],
    sortIndex: partial.sortIndex ?? 0,
  };
}

function main() {
  // C1-a — category integrity (code + approved matrix)
  const publicFromCode = PRODUCT_CATEGORY_KEYS.filter((k) => k !== "other").slice().sort();
  const publicExpected = [...PUBLIC_CATEGORY_KEYS].slice().sort();
  assert(
    publicFromCode.join("|") === publicExpected.join("|") &&
      PRODUCT_CATEGORY_KEYS.includes("other"),
    "eight public category keys (+ other internal)",
  );
  assert(
    Object.keys(APPROVED_CATEGORY_BY_SLUG).length === 16,
    "approved matrix has 16 SKUs",
  );
  assert(
    Object.values(APPROVED_CATEGORY_BY_SLUG).every((k) =>
      (PUBLIC_CATEGORY_KEYS as readonly string[]).includes(k),
    ),
    "all approved categoryKeys are public shelves",
  );
  assert(
    APPROVED_CATEGORY_BY_SLUG["windows-server-2025-standard"] === "windows",
    "Windows Server stays under windows",
  );
  assert(
    APPROVED_CATEGORY_BY_SLUG["cloud-server"] === "cloud",
    "VPS Linux (cloud-server) stays under cloud",
  );

  // C1-b — empty brands excluded from sitemap eligibility
  const eligible = brandsEligibleForSitemap([
    {
      slug: "microsoft",
      active: true,
      products: [{ active: true }, { active: false }],
    },
    { slug: "eset", active: true, products: [] },
    {
      slug: "norton",
      active: true,
      products: [{ active: false }],
    },
    {
      slug: "archived",
      active: false,
      products: [{ active: true }],
    },
    {
      slug: "kaspersky",
      active: true,
      products: [{ active: true }],
    },
  ]);
  assert(
    eligible.join("|") === "kaspersky|microsoft",
    "sitemap brands: only active brands with ≥1 active product",
  );
  assert(!eligible.includes("eset"), "empty eset excluded");
  assert(!eligible.includes("norton"), "inactive-only products excluded");

  // Platforms: persisted only
  assert(
    resolveShopPlatforms(["windows", "macos", "ios", "web"]).join("|") ===
      "windows|macos",
    "normalize platforms; drop non-shop values",
  );
  assert(
    resolveShopPlatforms([]).length === 0,
    "empty platforms → [] (no invent)",
  );
  assert(
    resolveShopPlatforms(null).length === 0,
    "null platforms → []",
  );

  // Search: accent, case, SKU, slug, brand
  assert(
    normalizeSearchText("Bảo mật") === "bao mat",
    "accent fold Bảo mật → bao mat",
  );
  const vps = mockProduct({
    id: "1",
    productName: "VPS Linux",
    brandName: "KEYON",
    brandSlug: "keyon",
    slug: "cloud-server",
    skus: ["KYN-CS-BASIC-1M", "KYN-CS-PRO-1Y"],
    categoryId: "cloud",
    platforms: [],
  });
  const win = mockProduct({
    id: "2",
    productName: "Windows 11 Pro",
    brandName: "Microsoft",
    brandSlug: "microsoft",
    slug: "windows-11-pro",
    skus: ["WIN11-PRO-RET"],
    categoryId: "windows",
    platforms: ["windows"],
    licenseTypes: ["retail"],
  });
  const kas = mockProduct({
    id: "3",
    productName: "Kaspersky Standard",
    brandName: "Kaspersky",
    brandSlug: "kaspersky",
    slug: "kaspersky-standard",
    skus: ["KAS-STD-1D-1Y"],
    categoryId: "security",
    platforms: ["windows", "macos"],
    licenseTypes: ["subscription"],
    packageName: "1 thiết bị · 1 năm",
  });
  const catalog = [vps, win, kas];

  assert(
    shopSearchMatches(vps.searchHaystack, "KYN-CS-BASIC-1M"),
    "SKU search finds VPS Linux",
  );
  assert(
    shopSearchMatches(vps.searchHaystack, "cloud-server"),
    "slug search finds VPS Linux",
  );
  assert(
    shopSearchMatches(win.searchHaystack, "windows 11 pro"),
    "case-insensitive name search",
  );
  assert(
    shopSearchMatches(kas.searchHaystack, "Kaspersky"),
    "brand search",
  );

  const baoMatHay = buildShopSearchHaystack({
    productName: "Phần mềm Bảo mật endpoint",
    brandName: "Demo",
    packageName: "1 năm",
    slug: "bao-mat-endpoint",
    skus: [],
  });
  assert(
    shopSearchMatches(baoMatHay, "Bao mat"),
    "accent-insensitive: Bao mat matches Bảo mật",
  );

  assert(
    filterProducts(catalog, {
      licenses: [],
      platforms: [],
      priceMin: 0,
      priceMax: 1e12,
      query: "KYN-CS-BASIC-1M",
    }).map((p) => p.slug).join("|") === "cloud-server",
    "filterProducts SKU query",
  );

  assert(
    filterProducts(catalog, {
      brands: ["microsoft"],
      licenses: [],
      platforms: [],
      priceMin: 0,
      priceMax: 1e12,
    }).map((p) => p.slug).join("|") === "windows-11-pro",
    "brand multi-select filters",
  );

  assert(
    filterProducts(catalog, {
      brands: ["kaspersky"],
      licenses: [],
      platforms: ["macos"],
      priceMin: 0,
      priceMax: 1e12,
    }).map((p) => p.slug).join("|") === "kaspersky-standard",
    "brand + platform combine",
  );

  assert(
    filterProducts(catalog, {
      licenses: [],
      platforms: [],
      priceMin: 0,
      priceMax: 1e12,
      query: "zzzz-not-found",
    }).length === 0,
    "empty search result",
  );

  // Zero-count license Volume not present in catalog counts
  const volumeCount = catalog.filter((p) =>
    p.licenseTypes.includes("volume"),
  ).length;
  assert(volumeCount === 0, "fixture has zero Volume (hide in UI)");

  // Products without platforms must not invent filter values
  assert(
    vps.platforms.length === 0,
    "infra mock has empty platforms (no invent)",
  );

  if (failed) {
    console.error(`\nPhase C1 exit: ${failed} failure(s)`);
    process.exit(1);
  }
  console.log("\nPhase C1 exit: PASS");
}

main();

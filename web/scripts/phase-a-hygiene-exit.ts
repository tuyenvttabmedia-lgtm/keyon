/**
 * Phase A hygiene exit checks (local / CI).
 * Run: npx tsx scripts/phase-a-hygiene-exit.ts
 */
import nextConfig from "../next.config";
import { CATEGORY_LABELS } from "../src/storefront/components/shop/shop-utils";
import { PRODUCT_CATEGORY_KEYS } from "../src/storefront/lib/product-cms";
import { MAIN_SEO_PATHS } from "../src/lib/seo-main-pages";
import { remapLegacyKnowledgeHref } from "../src/storefront/lib/legacy-knowledge-urls";

const expectedLabels: Record<string, string> = {
  windows: "Windows & Hệ điều hành",
  office: "Microsoft 365 & Office",
  security: "Bảo mật máy tính",
  backup: "Backup & Storage",
  adobe: "Adobe Creative",
  autodesk: "Autodesk",
  cloud: "VPS & Máy chủ",
  hosting: "Hosting",
};

let failed = 0;

function assert(cond: boolean, msg: string) {
  if (!cond) {
    console.error("FAIL:", msg);
    failed += 1;
  } else {
    console.log("OK:", msg);
  }
}

async function main() {
  // A1 — labels
  for (const [key, label] of Object.entries(expectedLabels)) {
    assert(
      CATEGORY_LABELS[key as keyof typeof CATEGORY_LABELS] === label,
      `CATEGORY_LABELS[${key}] === ${label}`,
    );
  }

  // Hotfix 1 — shared remap helper
  assert(remapLegacyKnowledgeHref("/knowledge") === "/kien-thuc", "remap /knowledge");
  assert(remapLegacyKnowledgeHref("/knowledge/") === "/kien-thuc", "remap /knowledge/");
  assert(
    remapLegacyKnowledgeHref("/knowledge/news") === "/kien-thuc/tin-tuc",
    "remap /knowledge/news",
  );
  assert(
    remapLegacyKnowledgeHref("/knowledge/news/") === "/kien-thuc/tin-tuc",
    "remap /knowledge/news/",
  );
  assert(remapLegacyKnowledgeHref("/products") === "/products", "remap leaves other hrefs");

  // A3 — redirects present in next.config
  const redirects = await nextConfig.redirects!();
  const pairs = [
    ["/knowledge", "/kien-thuc"],
    ["/knowledge/", "/kien-thuc"],
    ["/knowledge/news", "/kien-thuc/tin-tuc"],
    ["/knowledge/news/", "/kien-thuc/tin-tuc"],
  ] as const;
  for (const [source, destination] of pairs) {
    const hit = redirects.find(
      (r) => r.source === source && r.destination === destination && r.permanent === true,
    );
    assert(Boolean(hit), `redirect ${source} → ${destination} permanent`);
  }

  // A4 — sitemap dedupe source: MAIN has /categories once; keys exclude other
  const mainCatCount = MAIN_SEO_PATHS.filter((p) => p === "/categories").length;
  assert(mainCatCount === 1, "MAIN_SEO_PATHS includes /categories exactly once");
  const publicCats = PRODUCT_CATEGORY_KEYS.filter((k) => k !== "other");
  assert(publicCats.length === 8, "eight public category keys");

  if (failed) {
    console.error(`\nPhase A exit: ${failed} failure(s)`);
    process.exit(1);
  }
  console.log("\nPhase A exit: PASS");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

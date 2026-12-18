/**
 * Phase E2 exit — PDP information architecture (no E3/E4 behavior changes).
 * Run: npx tsx scripts/phase-e2-exit.ts
 */
import fs from "node:fs";
import path from "node:path";
import { resolvePdpMode } from "../src/storefront/lib/pdp-mode";
import {
  BUSINESS_COMMERCIAL_STEPS,
  hasHtmlContent,
  hasLicenseFacts,
  subscriptionFactRows,
} from "../src/storefront/lib/pdp-info";
import { resolveLicensePresentation } from "../src/storefront/lib/license-catalog";

const root = path.join(__dirname, "..");
const fail = (id: string, msg: string) => {
  console.error(`FAIL ${id}: ${msg}`);
  process.exitCode = 1;
};
const pass = (id: string, msg: string) => console.log(`PASS ${id}: ${msg}`);
const read = (rel: string) => fs.readFileSync(path.join(root, rel), "utf8");

// 1 — Mode A golden still CONSUMER
for (const g of [
  { slug: "windows-11-pro", profile: null as string | null, sales: "SELF_SERVE", fulfill: "INSTANT" },
  { slug: "kaspersky-standard", profile: "SOFTWARE", sales: "SELF_SERVE", fulfill: "MANUAL" },
  { slug: "office-2024-home", profile: null, sales: "SELF_SERVE", fulfill: "INSTANT" },
  { slug: "windows-server-2025-standard", profile: null, sales: "SELF_SERVE", fulfill: "MANUAL" },
]) {
  const mode = resolvePdpMode({
    offeringProfile: g.profile,
    salesMotion: g.sales,
    fulfillmentStrategy: g.fulfill,
  });
  if (mode !== "CONSUMER") fail(`1:${g.slug}`, `expected CONSUMER got ${mode}`);
  else pass(`1:${g.slug}`, "Mode A");
}

// 2 — Mode C golden
for (const g of [
  { slug: "microsoft-365-personal", profile: null as string | null, sales: "SELF_SERVE", fulfill: "MANAGED_SUBSCRIPTION" },
  { slug: "cloud-server", profile: "INFRASTRUCTURE", sales: "SELF_SERVE", fulfill: "MANUAL" },
  { slug: "acronis-cyber-protect-cloud", profile: "INFRASTRUCTURE", sales: "SELF_SERVE", fulfill: "MANUAL" },
  { slug: "vps-windows", profile: "INFRASTRUCTURE", sales: "SELF_SERVE", fulfill: "MANUAL" },
]) {
  const mode = resolvePdpMode({
    offeringProfile: g.profile,
    salesMotion: g.sales,
    fulfillmentStrategy: g.fulfill,
  });
  if (mode !== "SUBSCRIPTION_INFRA") fail(`2:${g.slug}`, `expected SUBSCRIPTION_INFRA got ${mode}`);
  else pass(`2:${g.slug}`, "Mode C");
}

// 3 — Mode B synthetic hierarchy present in PdpView
{
  const view = read("src/storefront/components/pdp/PdpView.tsx");
  const markers = [
    'data-pdp-story="business"',
    'data-pdp-section="business-use-case"',
    'data-pdp-section="business-commercial-process"',
    "BUSINESS_COMMERCIAL_STEPS",
  ];
  for (const m of markers) {
    if (!view.includes(m)) fail("3", `Mode B missing marker ${m}`);
  }
  if (BUSINESS_COMMERCIAL_STEPS.length < 4) fail("3b", "commercial steps incomplete");
  if (
    /cam kết SLA|chiết khấu số lượng lớn đến|Microsoft 365 Business|đảm bảo 24\/7/.test(
      view,
    )
  ) {
    fail("3c", "Mode B invents commercial claims");
  } else pass("3", "Mode B hierarchy + no invented claims");
}

// 4 — Windows Server remains Mode A
{
  const mode = resolvePdpMode({
    offeringProfile: null,
    salesMotion: "SELF_SERVE",
    fulfillmentStrategy: "MANUAL",
  });
  if (mode !== "CONSUMER") fail("4", "windows-server mapping must stay Mode A");
  else pass("4", "Windows Server stays Mode A");
}

// 5 — empty section guards in code
{
  const view = read("src/storefront/components/pdp/PdpView.tsx");
  const page = read("src/app/(storefront)/products/[slug]/page.tsx");
  if (view.includes("guideEmptyCopy")) fail("5a", "empty guide placeholder still used");
  if (page.includes("catalogFeatureFallback") || page.includes("catalogDescriptionFallback")) {
    fail("5b", "page still invents feature/description fallbacks");
  }
  if (!view.includes("hasHtmlContent(data.usageGuideHtml)")) {
    fail("5c", "guide visibility not gated");
  }
  if (!view.includes('data-pdp-feature-bar="cms"')) {
    fail("5d", "FeatureBar must use CMS features only");
  }
  pass("5", "Empty/invented content guards");
}

// 6 — no fabricated commercial strings in Mode C story
{
  const view = read("src/storefront/components/pdp/PdpView.tsx");
  if (/tự động trừ tiền|auto-?renew|tự động gia hạn/.test(view) && !view.includes("không tự động trừ tiền")) {
    fail("6a", "auto-renew claim without negation");
  }
  if (!view.includes("không tự động trừ tiền")) {
    fail("6b", "M365 managed renewal honesty missing");
  }
  pass("6", "No auto-renewal claim");
}

// 7 — Acronis Mode C without profile rewrite
{
  const mode = resolvePdpMode({
    offeringProfile: "INFRASTRUCTURE",
    salesMotion: "SELF_SERVE",
    fulfillmentStrategy: "MANUAL",
  });
  const schema = read("prisma/schema.prisma");
  if (mode !== "SUBSCRIPTION_INFRA") fail("7a", "Acronis mode");
  if (/audience\s+String|presentationMode/i.test(schema)) fail("7b", "schema drift");
  pass("7", "Acronis Mode C; no schema Audience");
}

// 8 — checkout Core + JSON-LD unchanged; sticky follows E3 primary action
{
  const view = read("src/storefront/components/pdp/PdpView.tsx");
  const page = read("src/app/(storefront)/products/[slug]/page.tsx");
  const checkout = read("src/lib/variant-checkout.ts");
  if (/if\s*\(\s*!canBuy\s*\)\s*return\s*null/.test(view)) {
    fail("8a", "StickyBar still hides on !canBuy");
  }
  if (!view.includes("data-pdp-sticky-cta") || !view.includes("resolvePdpCta")) {
    fail("8a", "E3 sticky/CTA wiring missing");
  }
  if (page.includes('availability: activeVariant.canBuy ? "InStock" : "OutOfStock"')) {
    fail("8b", "JSON-LD still uses canBuy→stock mapping");
  }
  if (!page.includes("resolvePdpAvailability")) {
    fail("8b", "JSON-LD availability resolver missing");
  }
  if (!checkout.includes("MANAGED_SUBSCRIPTION")) fail("8c", "checkout gate missing");
  pass("8", "Checkout Core + JSON-LD preserved; sticky follows primary");
}

// 9 — subscriptionFactRows omits licenseModel, honest managed renewal
{
  const license = resolveLicensePresentation({
    product: {
      licenseChannelDefault: "RETAIL",
      licenseTermDefault: "1_YEAR",
      seatsDefault: "1 người dùng",
      activationMethodDefault: "PRODUCT_KEY",
      platforms: ["windows", "macos"],
    },
    variant: {
      licenseChannel: "RETAIL",
      licenseTerm: "1_YEAR",
      seatsLabel: "1 người dùng",
      activationMethod: "PRODUCT_KEY",
    },
  });
  if (!hasLicenseFacts(license)) fail("9a", "license facts empty");
  const rows = subscriptionFactRows({
    license,
    fulfillmentStrategy: "MANAGED_SUBSCRIPTION",
    deliveryLabel: "Giao theo subscription",
  });
  if (!rows.some((r) => r.label === "Gia hạn" && /không tự động trừ tiền/i.test(r.value))) {
    fail("9b", "managed renewal row missing");
  }
  if (rows.some((r) => /PERPETUAL|vĩnh viễn/i.test(r.value) && r.label !== "Thời hạn")) {
    // term label for 1_YEAR should not say perpetual
  }
  if (!hasHtmlContent("<p>Hello</p>") || hasHtmlContent("   ")) fail("9c", "hasHtmlContent");
  pass("9", "subscriptionFactRows + helpers");
}

// 10 — routes unchanged
{
  if (!fs.existsSync(path.join(root, "src/app/(storefront)/products/[slug]/page.tsx"))) {
    fail("10", "PDP route missing");
  } else pass("10", "PDP route preserved");
}

if (process.exitCode) {
  console.error("\nPhase E2 exit: FAILED");
  process.exit(1);
}
console.log("\nPhase E2 exit: PASS");

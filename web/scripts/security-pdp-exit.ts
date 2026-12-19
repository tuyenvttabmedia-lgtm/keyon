/**
 * Security PDP template exit — category gate, checkout contract, no invented proof.
 * Run: npx tsx scripts/security-pdp-exit.ts
 */
import fs from "node:fs";
import path from "node:path";
import {
  buildSecurityEditionCompare,
  limitSecurityOverview,
  securityOverviewTextLength,
  splitSecurityDescription,
  usesSecurityPdpTemplate,
} from "../src/storefront/lib/security-pdp";

const root = path.join(__dirname, "..");
const fail = (id: string, msg: string) => {
  console.error(`FAIL ${id}: ${msg}`);
  process.exitCode = 1;
};
const pass = (id: string, msg: string) => console.log(`PASS ${id}: ${msg}`);

function read(rel: string) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

if (usesSecurityPdpTemplate("security")) pass("1", "security category uses security template");
else fail("1", "security category gate");

for (const cat of ["windows", "office", "adobe", "cloud", "backup", "other"]) {
  if (usesSecurityPdpTemplate(cat)) fail("2", `${cat} must keep current PDP`);
}
if (!process.exitCode) pass("2", "non-security categories stay on current PDP");

const page = read("src/app/(storefront)/products/[slug]/page.tsx");
if (
  page.includes("usesSecurityPdpTemplate(categoryId)") &&
  page.includes("<SecurityPdpView data={data} />") &&
  page.includes("<PdpView data={data} />")
) {
  pass("3", "product page branches security template without removing PdpView");
} else {
  fail("3", "product page branch missing");
}

if (page.includes("buildProductJsonLd") && page.includes("buildBreadcrumbJsonLd") && page.includes("buildFaqPageJsonLd")) {
  pass("4", "existing Product, Breadcrumb, FAQ JSON-LD stay on the product page");
} else {
  fail("4", "SEO JSON-LD wiring missing");
}

const view = read("src/storefront/components/pdp/security/SecurityPdpView.tsx");
const h1 = view.match(/<h1[\s>]/g) ?? [];
if (h1.length === 1) pass("5", "security template has one H1");
else fail("5", `H1 count ${h1.length}`);

if (view.includes('fetch("/api/checkout"') && view.includes("variantId: variant.id") && view.includes("quantity: qty")) {
  pass("6", "CTA posts the current checkout payload");
} else {
  fail("6", "checkout payload drifted");
}

if (/Norton|4\.8\/5|120 đánh giá|Kaspersky Premium/.test(view)) {
  fail("7", "template hardcodes mockup product, rating, or review claims");
} else {
  pass("7", "template does not hardcode mockup claims");
}

if (/giỏ hàng|shopping cart|wallet/i.test(view)) fail("8", "cart or wallet copy present");
else pass("8", "no cart or wallet");

if (view.includes("data.rating") || view.includes("reviewCount")) {
  fail("9", "security template renders rating fields");
} else {
  pass("9", "no rating row");
}

const compare = buildSecurityEditionCompare("kaspersky-premium", [
  {
    slug: "kaspersky-standard",
    name: "Kaspersky Standard",
    features: ["Antivirus"],
    specs: [
      { label: "Loại bản quyền", value: "Subscription" },
      { label: "Tài khoản yêu cầu", value: "My Kaspersky account" },
    ],
    priceFromVnd: 249000,
    termLabel: "1 năm",
    seatsLabel: "1 thiết bị",
    platformsLabel: "Windows",
  },
  {
    slug: "kaspersky-premium",
    name: "Kaspersky Premium",
    features: ["Antivirus", "VPN"],
    specs: [
      { label: "Loại bản quyền", value: "Subscription" },
      { label: "Tài khoản yêu cầu", value: "My Kaspersky" },
      { label: "VPN", value: "Unlimited" },
    ],
    priceFromVnd: 499000,
    termLabel: "1 năm",
    seatsLabel: "1 thiết bị",
    platformsLabel: "Windows",
  },
]);
if (
  compare &&
  compare.columns[0]?.slug === "kaspersky-premium" &&
  !compare.rows.some((row) => row.label === "Loại bản quyền") &&
  !compare.rows.some((row) => row.label === "VPN") &&
  !compare.rows.some((row) => row.label === "Tài khoản yêu cầu") &&
  compare.columns[0]?.features.includes("VPN") &&
  compare.rows.some((row) => row.label === "Giá từ") &&
  !compare.rows.some((row) => row.values.includes(true) || row.values.includes(false))
) {
  pass("10", "comparison keeps differing catalog facts and hides identical rows");
} else {
  fail("10", "comparison mapping");
}

if (
  buildSecurityEditionCompare("solo", [
    {
      slug: "solo",
      name: "Solo",
      features: [],
      specs: [],
      priceFromVnd: 1,
      termLabel: null,
      seatsLabel: null,
      platformsLabel: null,
    },
  ]) === null
) {
  pass("11", "comparison hidden when only one edition exists");
} else {
  fail("11", "single edition should not render comparison");
}

if (
  view.includes("Các lớp bảo vệ được nêu trên trang này") ||
  view.includes("Tổng quan {data.name}") ||
  view.includes("Tính năng sản phẩm") ||
  view.includes("lg:grid-cols-[minmax(0,280px)_1fr]")
) {
  fail("13", "duplicate overview headings or unbalanced FAQ layout remain");
} else {
  pass("13", "overview and feature headings are not repeated");
}

if (
  view.includes("aspect-square") &&
  !view.includes("items-stretch") &&
  !view.includes("lg:flex-1") &&
  view.includes("data.faqs.slice(0, 10)") &&
  view.includes("securityOverviewTextLength(systemFromCms) <= 800") &&
  view.includes("grid items-start gap-4 ${pairSpecColumns ? \"lg:grid-cols-2\"") &&
  view.includes("faqItems.slice(0, Math.ceil(faqItems.length / 2))") &&
  view.includes("faqItems.slice(Math.ceil(faqItems.length / 2))") &&
  view.includes("limitSecurityOverview") &&
  view.includes("lg:grid-cols-2") &&
  !view.includes("640px") &&
  view.includes("xl:flex-row xl:items-center") &&
  view.includes("PDP_PRICE_CLASS") &&
  view.includes("mt-0.5 ${COMPARE_PRICE_CLASS}") &&
  view.includes("flex flex-wrap gap-2") &&
  !view.includes("whitespace-nowrap rounded-full") &&
  !view.includes("border-accent bg-accent-soft px-3 py-3") &&
  view.includes("Tiết kiệm {choice.discountPercent}%")
) {
  pass("15", "hero image stays square, price sits beside feature chips, FAQ shows 10 items");
} else {
  fail("15", "hero, overview, price, or FAQ layout drifted");
}

const longOverview = limitSecurityOverview(
  `<p>${"A".repeat(272)}</p><p>${"B".repeat(519)}</p><p>${"C".repeat(271)}</p>`,
);
if (
  securityOverviewTextLength(longOverview.previewHtml) <= 800 &&
  securityOverviewTextLength(longOverview.previewHtml) >= 700 &&
  longOverview.restHtml.includes("C".repeat(20)) &&
  !longOverview.previewHtml.includes("C".repeat(20))
) {
  pass("16", "overview preview stays within 800 characters and keeps the overflow");
} else {
  fail("16", `overview limit ${securityOverviewTextLength(longOverview.previewHtml)}`);
}

const split = splitSecurityDescription(
  "<h2>Mở đầu</h2><p>Lead</p><h2>Hướng dẫn kích hoạt Kaspersky</h2><p>Bước</p><h2>Kết luận</h2><p>Done</p>",
);
if (split.leadHtml.includes("Lead") && split.detailHtml.includes("Kết luận") && !split.detailHtml.includes("Hướng dẫn kích hoạt")) {
  pass("14", "description lead stays short and drops the repeated activation guide");
} else {
  fail("14", "description split");
}

const pdp = read("src/storefront/components/pdp/PdpView.tsx");
if (pdp.includes("export function PdpView")) pass("12", "existing PdpView remains");
else fail("12", "PdpView missing");

if (
  page.includes("related = mapProductsToShopCards(securityRelated).slice(0, 4)") &&
  !page.includes("securityCards")
) {
  pass("17", "related products stay inside Bảo mật máy tính");
} else {
  fail("17", "security related products can include another category");
}

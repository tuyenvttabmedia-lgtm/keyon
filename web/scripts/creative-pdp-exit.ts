/**
 * Adobe Creative and Autodesk PDP template exit — category gate, sales motion, catalog facts.
 * Run: npx tsx scripts/creative-pdp-exit.ts
 */
import fs from "node:fs";
import path from "node:path";
import { usesSecurityPdpTemplate } from "../src/storefront/lib/security-pdp";
import { usesWindowsPdpTemplate } from "../src/storefront/lib/windows-pdp";
import { usesOfficePdpTemplate } from "../src/storefront/lib/office-pdp";
import {
  buildCreativeEditionCompare,
  creativeAccountLabel,
  creativeDetailHtml,
  creativeFallbackGuideHtml,
  creativeLicenseForm,
  creativeSeatLabel,
  isCreativeSystemSpecLabel,
  usesCreativePdpTemplate,
} from "../src/storefront/lib/creative-pdp";

const root = path.join(__dirname, "..");
const fail = (id: string, msg: string) => {
  console.error(`FAIL ${id}: ${msg}`);
  process.exitCode = 1;
};
const pass = (id: string, msg: string) => console.log(`PASS ${id}: ${msg}`);

function read(rel: string) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

if (usesCreativePdpTemplate("adobe") && usesCreativePdpTemplate("autodesk")) {
  pass("1", "Adobe Creative and Autodesk use the creative template");
} else {
  fail("1", "creative category gate");
}

for (const cat of ["security", "windows", "office", "cloud", "backup", "other"]) {
  if (usesCreativePdpTemplate(cat)) fail("2", `${cat} must not use the creative template`);
}
if (
  !usesSecurityPdpTemplate("adobe") &&
  !usesWindowsPdpTemplate("adobe") &&
  !usesOfficePdpTemplate("adobe") &&
  !usesSecurityPdpTemplate("autodesk") &&
  !usesWindowsPdpTemplate("autodesk") &&
  !usesOfficePdpTemplate("autodesk")
) {
  pass("2", "Adobe and Autodesk stay off the security, Windows, and Office templates");
} else {
  fail("2", "creative categories must not use the other templates");
}

const page = read("src/app/(storefront)/products/[slug]/page.tsx");
if (
  page.includes("usesCreativePdpTemplate(categoryId)") &&
  page.includes("<CreativePdpView data={data} />") &&
  page.includes("<OfficePdpView data={data} />") &&
  page.includes("<WindowsPdpView data={data} />") &&
  page.includes("<SecurityPdpView data={data} />") &&
  page.includes("<PdpView data={data} />")
) {
  pass("3", "product page branches the creative template without removing the other PDPs");
} else {
  fail("3", "product page branch missing");
}

if (page.includes("buildProductJsonLd") && page.includes("buildBreadcrumbJsonLd") && page.includes("buildFaqPageJsonLd")) {
  pass("4", "existing Product, Breadcrumb, FAQ JSON-LD stay on the product page");
} else {
  fail("4", "SEO JSON-LD wiring missing");
}

const view = read("src/storefront/components/pdp/creative/CreativePdpView.tsx");
const h1 = view.match(/<h1[\s>]/g) ?? [];
if (h1.length === 1) pass("5", "creative template has one H1");
else fail("5", `H1 count ${h1.length}`);

if (view.includes('fetch("/api/checkout"') && view.includes("variantId: variant.id") && view.includes("quantity: qty")) {
  pass("6", "creative checkout still posts the current payload");
} else {
  fail("6", "checkout payload drifted");
}

if (
  view.includes("cta.primaryKind === \"BUY\"") &&
  view.includes("cta.showSubscriptionsLink") &&
  view.includes("BUSINESS_SUBSCRIPTIONS_HREF") &&
  view.includes("Liên hệ tư vấn") &&
  view.includes("không tạo đơn thanh toán tự phục vụ")
) {
  pass("7", "managed creative variants stay on consult and renewal guidance");
} else {
  fail("7", "managed CTA missing");
}

if (/4\.8\/5|128 đánh giá|1\.990\.000|7\.250|Xem video|Photoshop 20|AutoCAD full/i.test(view)) {
  fail("8", "template hardcodes mockup claims or invented SKUs");
} else {
  pass("8", "template does not hardcode mockup claims or invented SKUs");
}

if (/giỏ hàng|shopping cart|wallet/i.test(view)) fail("9", "cart or wallet copy present");
else pass("9", "no cart or wallet");

if (view.includes("data.rating") || view.includes("reviewCount")) {
  fail("10", "creative template renders rating fields");
} else {
  pass("10", "no rating row");
}

if (
  creativeLicenseForm("1 năm") === "Thuê bao" &&
  creativeLicenseForm("Vĩnh viễn (Perpetual)") === "Mua một lần" &&
  creativeSeatLabel("Individual") === "Phạm vi sử dụng" &&
  creativeSeatLabel("1 người dùng") === "Phạm vi sử dụng" &&
  creativeAccountLabel("adobe") === "Adobe Account" &&
  creativeAccountLabel("autodesk") === "Autodesk Account" &&
  isCreativeSystemSpecLabel("Ổ đĩa") &&
  isCreativeSystemSpecLabel("GPU")
) {
  pass("11", "subscription form, seat label, account, and system rows stay catalog-based");
} else {
  fail("11", "license form, seat label, account, or system matcher");
}

const compare = buildCreativeEditionCompare("adobe-illustrator", [
  {
    slug: "adobe-illustrator",
    name: "Adobe Illustrator",
    features: ["Thiết kế vector"],
    specs: [{ label: "Phiên bản", value: "Illustrator" }],
    priceFromVnd: 6490000,
    termLabel: "1 năm",
    seatsLabel: "Individual",
    platformsLabel: "Windows / macOS / iPad / Web",
  },
  {
    slug: "adobe-sample-peer",
    name: "Adobe Sample Peer",
    features: ["Chỉnh sửa ảnh"],
    specs: [{ label: "Phiên bản", value: "Sample" }],
    priceFromVnd: 1990000,
    termLabel: "1 tháng",
    seatsLabel: "1 người dùng",
    platformsLabel: "Windows",
  },
]);
if (
  compare &&
  compare.columns[0]?.slug === "adobe-illustrator" &&
  compare.columns.length === 2 &&
  compare.rows.some((row) => row.label === "Hình thức" && row.values.every((value) => value === "Thuê bao")) &&
  compare.rows.some((row) => row.label === "Thời hạn" && row.values[0] === "1 năm" && row.values[1] === "1 tháng") &&
  compare.rows.some((row) => row.label === "Phiên bản" && row.values[0] === "Illustrator") &&
  !compare.columns.some((column) => /photoshop|autocad/i.test(column.slug))
) {
  pass("12", "comparison uses catalog facts from the same category, not invented SKUs");
} else {
  fail("12", "comparison mapping");
}

if (
  buildCreativeEditionCompare("adobe-illustrator", [
    {
      slug: "adobe-illustrator",
      name: "Adobe Illustrator",
      features: [],
      specs: [],
      priceFromVnd: 6490000,
      termLabel: "1 năm",
      seatsLabel: "Individual",
      platformsLabel: "Windows",
    },
  ]) === null &&
  buildCreativeEditionCompare("autodesk-autocad-lt-2027", [
    {
      slug: "autodesk-autocad-lt-2027",
      name: "AutoCAD LT 2027",
      features: [],
      specs: [],
      priceFromVnd: 14310000,
      termLabel: "1 năm",
      seatsLabel: "1 người dùng",
      platformsLabel: "Windows",
    },
  ]) === null
) {
  pass("13", "comparison hidden when the category has only one product");
} else {
  fail("13", "single creative product should not render a comparison");
}

const managedGuide = creativeFallbackGuideHtml("Adobe Illustrator", "Adobe Account", true);
const buyGuide = creativeFallbackGuideHtml("AutoCAD LT 2027", "Autodesk Account", false);
const managedDetail = creativeDetailHtml({
  name: "Adobe Illustrator",
  formLabel: "Thuê bao",
  channelLabel: "Subscription",
  termLabel: "1 năm",
  seats: "Individual",
  activationLabel: null,
  receiveLabel: "KEYON xử lý",
  accountLabel: "Adobe Account",
  managed: true,
});
if (
  managedGuide.includes("không tạo đơn thanh toán tự phục vụ") &&
  !/thanh toán trên KEYON/i.test(managedGuide) &&
  buyGuide.includes("Autodesk Account") &&
  managedDetail.includes("không tự động trừ tiền") &&
  managedDetail.includes("Adobe Account")
) {
  pass("14", "managed guide does not claim self-serve payment");
} else {
  fail("14", "guide or detail copy");
}

if (
  view.includes("aspect-square") &&
  view.includes("lg:grid-cols-2") &&
  view.includes("const faqItems = data.faqs") &&
  view.includes("faqItems.slice(0, Math.ceil(faqItems.length / 2))") &&
  view.includes("limitSecurityOverview") &&
  view.includes("PDP_PRICE_CLASS") &&
  view.includes("Thanh toán ngay") &&
  view.includes("items-stretch") &&
  view.includes("items-center gap-3") &&
  view.includes('id="yeu-cau"') &&
  view.includes("data-pdp-template={data.categoryId}") &&
  view.includes("/categories/${data.categoryId}") &&
  view.includes("isCreativeSystemSpecLabel(item.label)") &&
  view.includes("license.platformLabels.join") &&
  view.includes("systemFromCms ?") &&
  view.includes("data.creativeCompare") &&
  !view.includes("data.faqs.slice(0, 10)") &&
  !/officeCompare|Microsoft 365|\/categories\/office/.test(view)
) {
  pass("15", "hero stays square, overview columns stretch, and catalog FAQs stay visible");
} else {
  fail("15", "creative layout drifted");
}

if (
  page.includes("data.creativeCompare = buildCreativeEditionCompare") &&
  page.includes("return cat === categoryId") &&
  !page.includes("autocad-full") &&
  !page.includes("photoshop")
) {
  pass("16", "related products and comparison stay inside the current creative category");
} else {
  fail("16", "creative related or compare wiring");
}

const pdp = read("src/storefront/components/pdp/PdpView.tsx");
const security = read("src/storefront/components/pdp/security/SecurityPdpView.tsx");
const windows = read("src/storefront/components/pdp/windows/WindowsPdpView.tsx");
const office = read("src/storefront/components/pdp/office/OfficePdpView.tsx");
if (
  pdp.includes("export function PdpView") &&
  security.includes("export function SecurityPdpView") &&
  windows.includes("export function WindowsPdpView") &&
  office.includes("export function OfficePdpView")
) {
  pass("17", "existing PdpView, security, Windows, and Office templates remain");
} else {
  fail("17", "existing PDP views missing");
}

if (
  !view.includes("OVERLINE_CLASS") &&
  !view.includes("Email nhận license") &&
  view.includes("receiveEmailLabel(variant.receiveKind)") &&
  !view.includes("Nhận license")
) {
  pass("18", "creative email and handoff copy follow account activation");
} else {
  fail("18", "creative receive copy");
}

/**
 * Office / Microsoft 365 PDP template exit — category gate, sales motion, catalog facts.
 * Run: npx tsx scripts/office-pdp-exit.ts
 */
import fs from "node:fs";
import path from "node:path";
import { usesSecurityPdpTemplate } from "../src/storefront/lib/security-pdp";
import { usesWindowsPdpTemplate } from "../src/storefront/lib/windows-pdp";
import {
  buildOfficeEditionCompare,
  officeDetailHtml,
  officeFallbackGuideHtml,
  officeLicenseForm,
  officeSeatLabel,
  usesOfficePdpTemplate,
} from "../src/storefront/lib/office-pdp";

const root = path.join(__dirname, "..");
const fail = (id: string, msg: string) => {
  console.error(`FAIL ${id}: ${msg}`);
  process.exitCode = 1;
};
const pass = (id: string, msg: string) => console.log(`PASS ${id}: ${msg}`);

function read(rel: string) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

if (usesOfficePdpTemplate("office")) pass("1", "office category uses the Office template");
else fail("1", "office category gate");

for (const cat of ["security", "windows", "adobe", "cloud", "backup", "other"]) {
  if (usesOfficePdpTemplate(cat)) fail("2", `${cat} must not use the Office template`);
}
if (!usesSecurityPdpTemplate("office") && !usesWindowsPdpTemplate("office")) {
  pass("2", "office stays off the security and Windows templates");
} else {
  fail("2", "office must not use security or Windows templates");
}

const page = read("src/app/(storefront)/products/[slug]/page.tsx");
if (
  page.includes("usesOfficePdpTemplate(categoryId)") &&
  page.includes("<OfficePdpView data={data} />") &&
  page.includes("<WindowsPdpView data={data} />") &&
  page.includes("<SecurityPdpView data={data} />") &&
  page.includes("<PdpView data={data} />")
) {
  pass("3", "product page branches the Office template without removing the other PDPs");
} else {
  fail("3", "product page branch missing");
}

if (page.includes("buildProductJsonLd") && page.includes("buildBreadcrumbJsonLd") && page.includes("buildFaqPageJsonLd")) {
  pass("4", "existing Product, Breadcrumb, FAQ JSON-LD stay on the product page");
} else {
  fail("4", "SEO JSON-LD wiring missing");
}

const view = read("src/storefront/components/pdp/office/OfficePdpView.tsx");
const h1 = view.match(/<h1[\s>]/g) ?? [];
if (h1.length === 1) pass("5", "Office template has one H1");
else fail("5", `H1 count ${h1.length}`);

if (view.includes('fetch("/api/checkout"') && view.includes("variantId: variant.id") && view.includes("quantity: qty")) {
  pass("6", "Office Home checkout still posts the current payload");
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
  pass("7", "managed Microsoft 365 stays on consult and renewal guidance");
} else {
  fail("7", "managed CTA missing");
}

if (/4\.8\/5|128 đánh giá|1\.990\.000|7\.250|Xem video/.test(view)) {
  fail("8", "template hardcodes mockup rating, price, or video claims");
} else {
  pass("8", "template does not hardcode mockup claims");
}

if (/giỏ hàng|shopping cart|wallet/i.test(view)) fail("9", "cart or wallet copy present");
else pass("9", "no cart or wallet");

if (view.includes("data.rating") || view.includes("reviewCount")) {
  fail("10", "Office template renders rating fields");
} else {
  pass("10", "no rating row");
}

if (
  officeLicenseForm("Microsoft 365 Personal", "1 năm") === "Thuê bao" &&
  officeLicenseForm("Office 2024 Home", "Vĩnh viễn (Perpetual)") === "Mua một lần" &&
  officeSeatLabel("1 người dùng") === "Phạm vi sử dụng" &&
  officeSeatLabel("1 PC hoặc 1 Mac") === "Số thiết bị"
) {
  pass("11", "subscription and one-time Office forms stay distinct");
} else {
  fail("11", "license form or seat label");
}

const compare = buildOfficeEditionCompare("microsoft-365-personal", [
  {
    slug: "microsoft-365-personal",
    name: "Microsoft 365 Personal",
    features: ["Word, Excel, PowerPoint, Outlook và OneNote", "1 TB dung lượng lưu trữ OneDrive"],
    specs: [{ label: "Ứng dụng", value: "Word, Excel, PowerPoint, Outlook, OneNote" }],
    priceFromVnd: 2099000,
    termLabel: "1 năm",
    seatsLabel: "1 người dùng",
    platformsLabel: "Windows, macOS, Android, iOS, Web",
  },
  {
    slug: "office-2024-home",
    name: "Office 2024 Home",
    features: ["Microsoft Word 2024", "Microsoft Excel 2024", "Microsoft PowerPoint 2024", "Microsoft OneNote 2024"],
    specs: [{ label: "Ứng dụng", value: "Word, Excel, PowerPoint, OneNote" }],
    priceFromVnd: 3399000,
    termLabel: "Vĩnh viễn (Perpetual)",
    seatsLabel: "1 PC hoặc 1 Mac",
    platformsLabel: "Windows",
  },
]);
if (
  compare &&
  compare.columns[0]?.slug === "microsoft-365-personal" &&
  compare.columns.length === 2 &&
  compare.rows.some((row) => row.label === "Hình thức" && row.values[0] === "Thuê bao" && row.values[1] === "Mua một lần") &&
  compare.rows.some((row) => row.label === "Outlook" && row.values[0] === "Có" && row.values[1] === "Không") &&
  compare.rows.some((row) => row.label === "OneDrive" && row.values[0] === "Có" && row.values[1] === "Không") &&
  compare.rows.some((row) => row.label === "Word" && row.values.every((value) => value === "Có"))
) {
  pass("12", "comparison uses catalog apps and license form, not invented SKUs");
} else {
  fail("12", "comparison mapping");
}

if (
  buildOfficeEditionCompare("microsoft-365-personal", [
    {
      slug: "microsoft-365-personal",
      name: "Microsoft 365 Personal",
      features: [],
      specs: [],
      priceFromVnd: 2099000,
      termLabel: "1 năm",
      seatsLabel: "1 người dùng",
      platformsLabel: "Windows",
    },
  ]) === null
) {
  pass("13", "comparison hidden when the office category has only one product");
} else {
  fail("13", "single office product should not render a comparison");
}

const managedGuide = officeFallbackGuideHtml("Microsoft 365 Personal", true);
const buyGuide = officeFallbackGuideHtml("Office 2024 Home", false);
const managedDetail = officeDetailHtml({
  name: "Microsoft 365 Personal",
  formLabel: "Thuê bao",
  channelLabel: "Retail",
  termLabel: "1 năm",
  seats: "1 người dùng",
  activationLabel: null,
  receiveLabel: "KEYON xử lý",
  apps: "Word, Excel, PowerPoint, Outlook, OneNote",
  managed: true,
});
if (
  managedGuide.includes("không tạo đơn thanh toán tự phục vụ") &&
  !/thanh toán trên KEYON/i.test(managedGuide) &&
  buyGuide.includes("Product Key") &&
  managedDetail.includes("không tự động trừ tiền")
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
  view.includes('data-pdp-template="office"') &&
  view.includes("/categories/office") &&
  view.includes("isOfficeSystemSpecLabel(item.label)") &&
  view.includes("license.platformLabels.join") &&
  view.includes("systemFromCms ?") &&
  !view.includes("data.faqs.slice(0, 10)")
) {
  pass("15", "hero stays square, overview columns stretch, and catalog FAQs stay visible");
} else {
  fail("15", "Office layout drifted");
}

const pdp = read("src/storefront/components/pdp/PdpView.tsx");
const security = read("src/storefront/components/pdp/security/SecurityPdpView.tsx");
const windows = read("src/storefront/components/pdp/windows/WindowsPdpView.tsx");
if (
  pdp.includes("export function PdpView") &&
  security.includes("export function SecurityPdpView") &&
  windows.includes("export function WindowsPdpView")
) {
  pass("16", "existing PdpView, security template, and Windows template remain");
} else {
  fail("16", "existing PDP views missing");
}

if (
  !view.includes("OVERLINE_CLASS") &&
  view.includes("receiveEmailLabel(variant.receiveKind)") &&
  page.includes("customerReceiveForProduct")
) {
  pass("17", "office headings stay title-first and Microsoft 365 receive copy names the account");
} else {
  fail("17", "office receive label or section kicker");
}

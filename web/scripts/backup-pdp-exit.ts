/**
 * Backup & Storage PDP template exit — category gate, plan facts, sales motion.
 * Run: npx tsx scripts/backup-pdp-exit.ts
 */
import fs from "node:fs";
import path from "node:path";
import { usesSecurityPdpTemplate } from "../src/storefront/lib/security-pdp";
import { usesWindowsPdpTemplate } from "../src/storefront/lib/windows-pdp";
import { usesOfficePdpTemplate } from "../src/storefront/lib/office-pdp";
import { usesCreativePdpTemplate } from "../src/storefront/lib/creative-pdp";
import {
  backupAffirmativePlanFeatures,
  backupDetailHtml,
  backupDetailWithoutPulledSections,
  backupFallbackGuideHtml,
  backupStorefrontFaqs,
  backupPlanName,
  backupPriceCycle,
  backupStorage,
  backupTermLabel,
  backupWorkload,
  buildBackupEditionCompare,
  buildBackupPlanCompare,
  isBackupPurchaseGuideTitle,
  isBackupSystemSpecLabel,
  usesBackupPdpTemplate,
} from "../src/storefront/lib/backup-pdp";

const root = path.join(__dirname, "..");
const fail = (id: string, msg: string) => {
  console.error(`FAIL ${id}: ${msg}`);
  process.exitCode = 1;
};
const pass = (id: string, msg: string) => console.log(`PASS ${id}: ${msg}`);

function read(rel: string) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

if (usesBackupPdpTemplate("backup")) {
  pass("1", "Backup & Storage uses the backup template");
} else {
  fail("1", "backup category gate");
}

for (const cat of ["security", "windows", "office", "adobe", "autodesk", "cloud", "other"]) {
  if (usesBackupPdpTemplate(cat)) fail("2", `${cat} must not use the backup template`);
}
if (
  !usesSecurityPdpTemplate("backup") &&
  !usesWindowsPdpTemplate("backup") &&
  !usesOfficePdpTemplate("backup") &&
  !usesCreativePdpTemplate("backup")
) {
  pass("2", "Backup stays off the security, Windows, Office, and creative templates");
} else {
  fail("2", "backup category must not use the other templates");
}

const page = read("src/app/(storefront)/products/[slug]/page.tsx");
if (
  page.includes("usesBackupPdpTemplate(categoryId)") &&
  page.includes("<BackupPdpView data={data} />") &&
  page.includes("<CreativePdpView data={data} />") &&
  page.includes("<OfficePdpView data={data} />") &&
  page.includes("<WindowsPdpView data={data} />") &&
  page.includes("<SecurityPdpView data={data} />") &&
  page.includes("<PdpView data={data} />")
) {
  pass("3", "product page branches the backup template without removing the other PDPs");
} else {
  fail("3", "product page branch missing");
}

if (page.includes("buildProductJsonLd") && page.includes("buildBreadcrumbJsonLd") && page.includes("buildFaqPageJsonLd")) {
  pass("4", "existing Product, Breadcrumb, FAQ JSON-LD stay on the product page");
} else {
  fail("4", "SEO JSON-LD wiring missing");
}

const view = read("src/storefront/components/pdp/backup/BackupPdpView.tsx");
const h1 = view.match(/<h1[\s>]/g) ?? [];
if (h1.length === 1) pass("5", "backup template has one H1");
else fail("5", `H1 count ${h1.length}`);

if (view.includes('fetch("/api/checkout"') && view.includes("variantId: variant.id") && view.includes("quantity: qty")) {
  pass("6", "backup checkout still posts the current payload");
} else {
  fail("6", "checkout payload drifted");
}

if (
  view.includes("planLayout: true") &&
  view.includes("cta.primaryKind === \"BUY\"") &&
  view.includes("cta.primaryLabel") &&
  view.includes("cta.showSubscriptionsLink") &&
  view.includes("BUSINESS_SUBSCRIPTIONS_HREF") &&
  view.includes("Liên hệ tư vấn") &&
  view.includes("không tạo đơn thanh toán tự phục vụ")
) {
  pass("7", "buy wording comes from the plan CTA resolver, and managed variants stay on consult");
} else {
  fail("7", "CTA or managed path missing");
}

if (/4\.8\/5|128 đánh giá|Phổ biến|Veeam|1\.990\.000/i.test(view)) {
  fail("8", "template hardcodes mockup claims, popularity badges, or invented SKUs");
} else {
  pass("8", "template does not hardcode mockup claims, popularity badges, or invented SKUs");
}

if (/giỏ hàng|shopping cart|wallet/i.test(view)) fail("9", "cart or wallet copy present");
else pass("9", "no cart or wallet");

if (view.includes("data.rating") || view.includes("reviewCount")) {
  fail("10", "backup template renders rating fields");
} else {
  pass("10", "no rating row");
}

if (
  backupPlanName("Professional · 1 tháng") === "Professional" &&
  backupTermLabel("1_MONTH") === "1 tháng" &&
  backupPriceCycle("1_MONTH") === "/tháng" &&
  backupWorkload([{ label: "Workload", value: "1 Server / VM" }]) === "1 Server / VM" &&
  backupStorage([{ label: "Backup Storage", value: "500 GB" }]) === "500 GB" &&
  backupAffirmativePlanFeatures([
    { label: "Workload", value: "1 Server / VM" },
    { label: "Image Backup", value: "Có" },
    { label: "File & Folder Backup", value: "Không gồm" },
  ]).join(",") === "Image Backup" &&
  isBackupSystemSpecLabel("Hệ điều hành") &&
  isBackupPurchaseGuideTitle("Chọn gói")
) {
  pass("11", "plan name, workload, storage, and affirmative features stay catalog-based");
} else {
  fail("11", "plan fact helpers");
}

const planCompare = buildBackupPlanCompare(
  [
    {
      id: "starter",
      name: "Starter · 1 tháng",
      priceVnd: 199000,
      licenseTerm: "1_MONTH",
      planFit: "Máy tính văn phòng",
      planSpecs: [
        { label: "Workload", value: "1 Workstation" },
        { label: "Backup Storage", value: "100 GB" },
        { label: "Image Backup", value: "Có" },
      ],
    },
    {
      id: "professional",
      name: "Professional · 1 tháng",
      priceVnd: 699000,
      licenseTerm: "1_MONTH",
      planFit: "VPS và server",
      planSpecs: [
        { label: "Workload", value: "1 Server / VM" },
        { label: "Backup Storage", value: "500 GB" },
        { label: "Image Backup", value: "Có" },
        { label: "Bare-metal Recovery", value: "Có" },
      ],
    },
  ],
  "professional",
);
if (
  planCompare &&
  planCompare.columns[1]?.featured &&
  planCompare.rows.some((row) => row.label === "Workload" && row.values[0] === "1 Workstation" && row.values[1] === "1 Server / VM") &&
  planCompare.rows.some((row) => row.label === "Backup Storage" && row.values[1] === "500 GB") &&
  planCompare.rows.some((row) => row.label === "Bare-metal Recovery" && row.values[0] == null && row.values[1] === "Có") &&
  !planCompare.columns.some((column) => /veeam|windows/i.test(column.name))
) {
  pass("12", "plan comparison uses catalog plan specs, including missing features as empty");
} else {
  fail("12", "plan comparison mapping");
}

if (
  buildBackupPlanCompare(
    [
      {
        id: "only",
        name: "Starter · 1 tháng",
        priceVnd: 199000,
        licenseTerm: "1_MONTH",
        planSpecs: [{ label: "Workload", value: "1 Workstation" }],
      },
    ],
    "only",
  ) === null &&
  buildBackupEditionCompare("acronis-cyber-protect-cloud", [
    {
      slug: "acronis-cyber-protect-cloud",
      name: "Acronis Cyber Protect Cloud",
      features: ["Image Backup"],
      priceFromVnd: 199000,
      termLabel: "1 tháng",
      planFit: "Máy tính văn phòng",
      planSpecs: [{ label: "Workload", value: "1 Workstation" }],
    },
  ]) === null
) {
  pass("13", "plan and product comparison stay hidden when there is only one plan or one product");
} else {
  fail("13", "single backup plan or product should not render a comparison");
}

const editionCompare = buildBackupEditionCompare("backup-alpha", [
  {
    slug: "backup-alpha",
    name: "Backup Alpha",
    features: ["Image Backup"],
    priceFromVnd: 199000,
    termLabel: "1 tháng",
    planFit: "Máy văn phòng",
    planSpecs: [
      { label: "Workload", value: "1 Workstation" },
      { label: "Backup Storage", value: "100 GB" },
    ],
  },
  {
    slug: "backup-beta",
    name: "Backup Beta",
    features: ["Cloud Restore"],
    priceFromVnd: 349000,
    termLabel: "1 tháng",
    planFit: "Nhóm nhỏ",
    planSpecs: [
      { label: "Workload", value: "1 Workstation / VM" },
      { label: "Backup Storage", value: "250 GB" },
    ],
  },
]);
if (
  editionCompare &&
  editionCompare.columns[0]?.slug === "backup-alpha" &&
  editionCompare.columns.length === 2 &&
  editionCompare.rows.some((row) => row.label === "Workload" && row.values[1] === "1 Workstation / VM") &&
  editionCompare.rows.some((row) => row.label === "Backup storage" && row.values[0] === "100 GB")
) {
  pass("14", "product comparison uses same-category catalog facts");
} else {
  fail("14", "backup product comparison mapping");
}

const managedGuide = backupFallbackGuideHtml("Backup Cloud", true);
const buyGuide = backupFallbackGuideHtml("Backup Cloud", false);
const managedDetail = backupDetailHtml({
  name: "Backup Cloud",
  planName: "Professional",
  termLabel: "1 tháng",
  workload: "1 Server / VM",
  storage: "500 GB",
  planFit: "VPS và server",
  receiveLabel: "Thông tin subscription",
  deliveryLabel: "KEYON xử lý thủ công",
  managed: true,
});
if (
  managedGuide.includes("không tạo đơn thanh toán tự phục vụ") &&
  !/thanh toán trên KEYON/i.test(managedGuide) &&
  buyGuide.includes("Chọn gói") &&
  managedDetail.includes("không tự động trừ tiền") &&
  managedDetail.includes("1 Server / VM")
) {
  pass("15", "managed guide does not claim self-serve payment");
} else {
  fail("15", "guide or detail copy");
}

if (
  view.includes("aspect-square") &&
  view.includes("lg:grid-cols-2") &&
  view.includes("items-start gap-8 pb-8 lg:grid-cols-2") &&
  view.includes("fieldset className=\"mt-5 min-w-0\"") &&
  view.includes("grid grid-cols-1 gap-2 sm:grid-cols-2") &&
  view.includes("lg:sticky lg:top-24 lg:self-start") &&
  !view.includes("hidden rounded-2xl border border-border bg-surface p-4 lg:block") &&
  view.includes("lg:hidden") &&
  view.includes("overflow-x-auto overflow-y-hidden") &&
  view.includes("flex-nowrap") &&
  !view.includes("Sẵn sàng đăng ký") &&
  !view.includes("lg:col-span-2") &&
  view.includes("const faqItems = data.faqs") &&
  view.includes("faqItems.slice(0, Math.ceil(faqItems.length / 2))") &&
  view.includes("limitSecurityOverview") &&
  view.includes("PDP_PRICE_CLASS") &&
  view.includes("buyLabel") &&
  view.includes("items-stretch") &&
  view.includes("Email nhận tài khoản") &&
  view.includes('id="pham-vi"') &&
  view.includes('data-pdp-template="backup"') &&
  view.includes("/categories/${data.categoryId}") &&
  view.includes("buildBackupPlanCompare") &&
  view.includes("data.backupCompare") &&
  view.includes("BACKUP_SERVICE_HREF") &&
  view.includes("qty >= 5") &&
  !view.includes("data.faqs.slice(0, 10)") &&
  !/Thanh toán ngay|officeCompare|creativeCompare|\/categories\/windows/.test(view)
) {
  pass("16", "hero stays square, plan scope stays visible, and catalog FAQs stay complete");
} else {
  fail("16", "backup layout drifted");
}

if (
  page.includes("data.backupCompare = buildBackupEditionCompare") &&
  page.includes('return cat === "backup"') &&
  page.includes("related = mapProductsToShopCards(backupRelated)")
) {
  pass("17", "related products and comparison stay inside Backup & Storage");
} else {
  fail("17", "backup related or compare wiring");
}

const pdp = read("src/storefront/components/pdp/PdpView.tsx");
const security = read("src/storefront/components/pdp/security/SecurityPdpView.tsx");
const windows = read("src/storefront/components/pdp/windows/WindowsPdpView.tsx");
const office = read("src/storefront/components/pdp/office/OfficePdpView.tsx");
const creative = read("src/storefront/components/pdp/creative/CreativePdpView.tsx");
if (
  pdp.includes("export function PdpView") &&
  security.includes("export function SecurityPdpView") &&
  windows.includes("export function WindowsPdpView") &&
  office.includes("export function OfficePdpView") &&
  creative.includes("export function CreativePdpView")
) {
  pass("18", "existing PdpView, security, Windows, Office, and creative templates remain");
} else {
  fail("18", "existing PDP views missing");
}

const strippedScope = backupDetailWithoutPulledSections(
  "<h3>Phạm vi gói đang chọn</h3><p>Bỏ.</p><h3>Điều kiện</h3><p>Giữ lại.</p>",
);
if (
  !view.includes("OVERLINE_CLASS") &&
  !view.includes("backupDetailHtml") &&
  page.includes("backupStorefrontFaqs") &&
  !strippedScope.includes("Phạm vi gói đang chọn") &&
  strippedScope.includes("Giữ lại.") &&
  backupStorefrontFaqs([{ question: "Giá trên trang là giá vốn nhà cung cấp?" }, { question: "Sau khi thanh toán thì nhận gì?" }]).length === 1
) {
  pass("19", "backup description drops repeated scope and internal cost FAQ stays off the storefront");
} else {
  fail("19", "backup scope or FAQ filter");
}

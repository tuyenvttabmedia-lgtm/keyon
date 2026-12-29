/**
 * VPS & Máy chủ PDP template exit — category gate, plan facts, sales motion.
 * Run: npx tsx scripts/cloud-pdp-exit.ts
 */
import fs from "node:fs";
import path from "node:path";
import { usesSecurityPdpTemplate } from "../src/storefront/lib/security-pdp";
import { usesWindowsPdpTemplate } from "../src/storefront/lib/windows-pdp";
import { usesOfficePdpTemplate } from "../src/storefront/lib/office-pdp";
import { usesCreativePdpTemplate } from "../src/storefront/lib/creative-pdp";
import { usesBackupPdpTemplate } from "../src/storefront/lib/backup-pdp";
import {
  buildCloudEditionCompare,
  buildCloudPlanCompare,
  cloudBandwidth,
  cloudCpu,
  cloudDetailHtml,
  cloudDetailWithoutPulledSections,
  cloudFallbackGuideHtml,
  cloudMonthlyEquivalentVnd,
  cloudPlanName,
  cloudPlanScope,
  cloudPriceCycle,
  cloudRam,
  cloudStorage,
  cloudTermLabel,
  cloudTermSavingVnd,
  localizeCloudSpecRow,
  isCloudPurchaseGuideTitle,
  parseCloudGuideSteps,
  usesCloudPdpTemplate,
} from "../src/storefront/lib/cloud-pdp";
import { orderThumbMark } from "../src/storefront/lib/order-thumb";
import { buildHostingLocations, initialHostingLocation } from "../src/storefront/lib/hosting-buy";
import { storefrontProductHref } from "../src/lib/cloud-product-pages";

const root = path.join(__dirname, "..");
const fail = (id: string, msg: string) => {
  console.error(`FAIL ${id}: ${msg}`);
  process.exitCode = 1;
};
const pass = (id: string, msg: string) => console.log(`PASS ${id}: ${msg}`);

function read(rel: string) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

if (usesCloudPdpTemplate("cloud") && usesCloudPdpTemplate("hosting")) {
  pass("1", "VPS and Hosting use the plan template");
} else {
  fail("1", "cloud and hosting category gate");
}

for (const cat of ["security", "windows", "office", "adobe", "autodesk", "backup", "other"]) {
  if (usesCloudPdpTemplate(cat)) fail("2", `${cat} must not use the cloud template`);
}
if (
  !usesSecurityPdpTemplate("cloud") &&
  !usesWindowsPdpTemplate("cloud") &&
  !usesOfficePdpTemplate("cloud") &&
  !usesCreativePdpTemplate("cloud") &&
  !usesBackupPdpTemplate("cloud")
) {
  pass("2", "Cloud stays off the security, Windows, Office, creative, and backup templates");
} else {
  fail("2", "cloud category must not use the other templates");
}

const page = read("src/app/(storefront)/products/[slug]/page.tsx");
if (
  page.includes("usesCloudPdpTemplate(categoryId)") &&
  page.includes("<CloudPdpView data={data} />") &&
  page.includes("<BackupPdpView data={data} />") &&
  page.includes("<CreativePdpView data={data} />") &&
  page.includes("<OfficePdpView data={data} />") &&
  page.includes("<WindowsPdpView data={data} />") &&
  page.includes("<SecurityPdpView data={data} />") &&
  page.includes("<PdpView data={data} />")
) {
  pass("3", "product page branches the cloud template without removing the other PDPs");
} else {
  fail("3", "product page branch missing");
}

if (page.includes("buildProductJsonLd") && page.includes("buildBreadcrumbJsonLd") && page.includes("buildFaqPageJsonLd")) {
  pass("4", "existing Product, Breadcrumb, FAQ JSON-LD stay on the product page");
} else {
  fail("4", "SEO JSON-LD wiring missing");
}

const view = read("src/storefront/components/pdp/cloud/CloudPdpView.tsx");
const h1 = view.match(/<h1[\s>]/g) ?? [];
if (h1.length === 1) pass("5", "cloud template has one H1");
else fail("5", `H1 count ${h1.length}`);

const configureView = read("src/storefront/components/pdp/cloud/CloudConfigureView.tsx");
if (
  configureView.includes('fetch("/api/checkout"') &&
  configureView.includes("variantId: variant.id") &&
  configureView.includes("quantity: 1")
) {
  pass("6", "cloud checkout still posts the current payload");
} else {
  fail("6", "checkout payload drifted");
}

if (
  configureView.includes("planLayout: true") &&
  configureView.includes("cta.primaryKind === \"BUY\"") &&
  configureView.includes("cta.primaryLabel") &&
  view.includes("cta.showSubscriptionsLink") &&
  view.includes("BUSINESS_SUBSCRIPTIONS_HREF") &&
  view.includes("Liên hệ tư vấn") &&
  view.includes("không tạo đơn thanh toán tự phục vụ")
) {
  pass("7", "buy wording comes from the plan CTA resolver, and managed variants stay on consult");
} else {
  fail("7", "CTA or managed path missing");
}

if (/4\.8\/5|128 đánh giá|Phổ biến|1\.990\.000/i.test(view)) {
  fail("8", "template hardcodes mockup claims, popularity badges, or invented prices");
} else {
  pass("8", "template does not hardcode mockup claims, popularity badges, or invented prices");
}

if (/giỏ hàng|shopping cart|wallet/i.test(view)) fail("9", "cart or wallet copy present");
else pass("9", "no cart or wallet");

if (view.includes("data.rating") || view.includes("reviewCount")) {
  fail("10", "cloud template renders rating fields");
} else {
  pass("10", "no rating row");
}

const linuxSpecs = [
  { label: "vCPU", value: "2 vCPU" },
  { label: "RAM", value: "4 GB" },
  { label: "Storage", value: "80 GB" },
  { label: "Băng thông", value: "3 TB/tháng" },
];
const dedicatedSpecs = [
  { label: "CPU", value: "4 cores / 8 threads" },
  { label: "RAM", value: "16 GB" },
  { label: "Storage", value: "2 x 480 GB" },
  { label: "Băng thông", value: "Theo chính sách nhà cung cấp" },
];
if (
  cloudPlanName("VPS Linux Business · 1 tháng") === "Business" &&
  cloudPlanName("Dedicated Server Pro · 12 tháng") === "Pro" &&
  cloudTermLabel("1_MONTH") === "1 tháng" &&
  cloudPriceCycle("1_MONTH") === "/tháng" &&
  cloudCpu(linuxSpecs) === "2 vCPU" &&
  cloudCpu(dedicatedSpecs) === "4 cores / 8 threads" &&
  cloudRam(linuxSpecs) === "4 GB" &&
  cloudStorage(dedicatedSpecs) === "2 x 480 GB" &&
  cloudBandwidth(linuxSpecs) === "3 TB/tháng" &&
  cloudPlanScope(linuxSpecs) === "2 vCPU · 4 GB · 80 GB" &&
  isCloudPurchaseGuideTitle("Chọn gói") &&
  localizeCloudSpecRow({ label: "Storage", value: "40 GB" }).label === "Ổ cứng" &&
  localizeCloudSpecRow({ label: "Quản trị", value: "Self-managed" }).value === "Khách tự quản trị" &&
  localizeCloudSpecRow({ label: "Loại máy chủ", value: "Virtual Machine" }).value === "Máy ảo" &&
  localizeCloudSpecRow({ label: "Provisioning", value: "Sau khi thanh toán" }).label === "Khởi tạo" &&
  cloudMonthlyEquivalentVnd(2_583_000, "6_MONTHS") === 430_500 &&
  cloudTermSavingVnd(2_583_000, "6_MONTHS", 454_000) === 141_000
) {
  pass("11", "plan name, CPU, RAM, storage, and bandwidth stay catalog-based");
} else {
  fail("11", "plan fact helpers");
}

const planCompare = buildCloudPlanCompare(
  [
    {
      id: "basic",
      name: "VPS Linux Basic · 1 tháng",
      priceVnd: 149000,
      licenseTerm: "1_MONTH",
      planFit: "Website nhỏ",
      planSpecs: [
        { label: "vCPU", value: "1 vCPU" },
        { label: "RAM", value: "1 GB" },
        { label: "Storage", value: "25 GB" },
      ],
    },
    {
      id: "standard",
      name: "VPS Linux Standard · 1 tháng",
      priceVnd: 299000,
      licenseTerm: "1_MONTH",
      planFit: "Website doanh nghiệp",
      planSpecs: [
        { label: "vCPU", value: "2 vCPU" },
        { label: "RAM", value: "2 GB" },
        { label: "Storage", value: "50 GB" },
      ],
    },
  ],
  "standard",
);
if (
  planCompare &&
  planCompare.columns[1]?.featured &&
  planCompare.rows.some((row) => row.label === "vCPU" && row.values[0] === "1 vCPU" && row.values[1] === "2 vCPU") &&
  planCompare.rows.some((row) => row.label === "RAM" && row.values[1] === "2 GB") &&
  !planCompare.columns.some((column) => /windows|backup/i.test(column.name))
) {
  pass("12", "plan comparison uses catalog plan specs");
} else {
  fail("12", "plan comparison mapping");
}

if (
  buildCloudPlanCompare(
    [
      {
        id: "only",
        name: "VPS Linux Basic · 1 tháng",
        priceVnd: 149000,
        licenseTerm: "1_MONTH",
        planSpecs: [{ label: "vCPU", value: "1 vCPU" }],
      },
    ],
    "only",
  ) === null &&
  buildCloudEditionCompare("cloud-server", [
    {
      slug: "cloud-server",
      name: "VPS Linux",
      features: ["Ảo hóa KVM"],
      priceFromVnd: 149000,
      termLabel: "1 tháng",
      planFit: "Website nhỏ",
      planSpecs: linuxSpecs,
    },
  ]) === null
) {
  pass("13", "plan and product comparison stay hidden when there is only one plan or one product");
} else {
  fail("13", "single cloud plan or product should not render a comparison");
}

const editionCompare = buildCloudEditionCompare("cloud-server", [
  {
    slug: "cloud-server",
    name: "VPS Linux",
    features: ["Ảo hóa KVM"],
    priceFromVnd: 149000,
    termLabel: "1 tháng",
    planFit: "Website nhỏ",
    planSpecs: [
      { label: "vCPU", value: "1 vCPU" },
      { label: "RAM", value: "1 GB" },
      { label: "Storage", value: "25 GB" },
      { label: "Hệ điều hành", value: "Linux" },
    ],
  },
  {
    slug: "dedicated-server",
    name: "Dedicated Server",
    features: ["Máy chủ vật lý riêng"],
    priceFromVnd: 3490000,
    termLabel: "1 tháng",
    planFit: "Máy riêng",
    planSpecs: [
      { label: "CPU", value: "4 cores / 8 threads" },
      { label: "RAM", value: "16 GB" },
      { label: "Storage", value: "2 x 480 GB" },
      { label: "Hệ điều hành", value: "Linux" },
    ],
  },
]);
if (
  editionCompare &&
  editionCompare.columns[0]?.slug === "cloud-server" &&
  editionCompare.columns.length === 2 &&
  editionCompare.rows.some((row) => row.label === "CPU" && row.values[0] === "1 vCPU" && row.values[1] === "4 cores / 8 threads") &&
  editionCompare.rows.some((row) => row.label === "RAM" && row.values[1] === "16 GB")
) {
  pass("14", "product comparison uses same-category catalog facts, including dedicated CPU");
} else {
  fail("14", "cloud product comparison mapping");
}

const managedGuide = cloudFallbackGuideHtml("VPS Linux", true);
const buyGuide = cloudFallbackGuideHtml("VPS Linux", false);
const h2Guide = parseCloudGuideSteps(
  "<h2>Chọn cấu hình</h2><p>Chọn gói.</p><h2>Chọn thời hạn</h2><p>Chọn thời hạn.</p><h2>Thanh toán</h2><p>Thanh toán đơn.</p>",
);
const strippedGuide = cloudDetailWithoutPulledSections(
  "<h3>Điều kiện và lưu ý</h3><p>Giữ lại.</p><h3>Phạm vi gói đang chọn</h3><p>Bỏ.</p><h3>Quy trình triển khai</h3><p>Bỏ.</p>",
);
if (
  h2Guide[0]?.title === "Chọn cấu hình" &&
  h2Guide.length === 3 &&
  strippedGuide.includes("Điều kiện và lưu ý") &&
  !strippedGuide.includes("Phạm vi gói đang chọn") &&
  !strippedGuide.includes("Quy trình triển khai")
) {
  pass("15b", "cloud guide keeps the first CMS step and description drops repeated sections");
} else {
  fail("15b", "cloud guide or description still repeats another section");
}
const managedDetail = cloudDetailHtml({
  name: "VPS Linux",
  planName: "Standard",
  termLabel: "1 tháng",
  cpu: "2 vCPU",
  ram: "2 GB",
  storage: "50 GB",
  bandwidth: "2 TB/tháng",
  planFit: "Website doanh nghiệp",
  receiveLabel: "Thông tin truy cập",
  deliveryLabel: "KEYON xử lý thủ công",
  managed: true,
});
if (
  managedGuide.includes("không tạo đơn thanh toán tự phục vụ") &&
  !/thanh toán trên KEYON/i.test(managedGuide) &&
  buyGuide.includes("Chọn gói") &&
  managedDetail.includes("không tự động trừ tiền") &&
  managedDetail.includes("2 vCPU")
) {
  pass("15", "managed guide does not claim self-serve payment");
} else {
  fail("15", "guide or detail copy");
}

const configure = read("src/storefront/components/pdp/cloud/CloudConfigureView.tsx");
const regions = read("src/lib/cloudops-regions.ts");
const category = read("src/app/(storefront)/categories/[slug]/page.tsx");
const catalog = read("src/storefront/lib/shop-catalog.ts");
if (
  view.includes('href="#goi"') &&
  view.includes("/configure?plan=") &&
  !view.includes('id="cau-hinh"') &&
  !view.includes("lg:grid-cols-[minmax(0,0.78fr)_minmax(0,1.22fr)]") &&
  view.includes("cloudPlanScope") &&
  !view.includes("OVERLINE_CLASS") &&
  !view.includes('id="workload"') &&
  !view.includes("Phù hợp với nhiều nhu cầu triển khai") &&
  !view.includes("lg:grid-cols-[1.15fr_0.85fr]") &&
  !view.includes("cloudDetailHtml") &&
  !view.includes("hasHtmlContent(guideHtml)") &&
  view.includes("parseCloudGuideSteps") &&
  view.includes("Các gói {data.name}") &&
  view.indexOf('id="goi"') < view.indexOf('id="so-sanh"') &&
  view.indexOf('id="so-sanh"') < view.indexOf('id="pham-vi"') &&
  view.indexOf('id="pham-vi"') < view.indexOf('id="dong-san-pham"') &&
  view.indexOf('id="dong-san-pham"') < view.indexOf('id="ha-tang"') &&
  view.indexOf('id="ha-tang"') < view.indexOf('id="mo-ta"') &&
  view.indexOf('id="mo-ta"') < view.indexOf('id="kich-hoat"') &&
  view.indexOf('id="kich-hoat"') < view.indexOf('id="faq"') &&
  !view.includes("minmax(220px,0.82fr)") &&
  view.includes("HERO_TITLE_CLASS") &&
  view.includes("const faqItems = data.faqs") &&
  view.includes("lg:grid-cols-2 lg:gap-5") &&
  view.includes("faqItems.slice(0, Math.ceil(faqItems.length / 2))") &&
  view.includes("faqItems.slice(Math.ceil(faqItems.length / 2))") &&
  view.includes("limitSecurityOverview") &&
  view.includes('id="pham-vi"') &&
  view.includes('data-pdp-template="cloud"') &&
  view.includes("/categories/${data.categoryId}") &&
  view.includes("buildCloudPlanCompare") &&
  view.includes("data.cloudCompare") &&
  view.includes("CLOUD_SERVICE_HREF") &&
  !view.includes("data.faqs.slice(0, 10)") &&
  !/99\.9|Tier III|24\/7|2–5 phút|Phổ biến|199\.000|Tiết kiệm 5%|testimonial/i.test(view) &&
  !/Thanh toán ngay|backup storage|officeCompare|creativeCompare|\/categories\/windows/.test(view)
) {
  pass("16", "cloud product page lists plans in the main layout");
} else {
  fail("16", "cloud layout drifted");
}

if (
  configure.includes("Thời hạn") &&
  configure.includes("Chọn vị trí") &&
  configure.includes("Hệ điều hành") &&
  configure.includes("CLOUDOPS_REGION_CONTINENTS") &&
  configure.includes('aria-label="Châu lục khu vực"') &&
  configure.includes('aria-label="Họ hệ điều hành"') &&
  regions.includes('label: "Europe"') &&
  regions.includes('label: "North America"') &&
  regions.includes('label: "Asia/Oceania"') &&
  configure.includes("Tiếp tục thanh toán") &&
  configure.includes('fetch("/api/checkout"') &&
  configure.includes("PDP_PRICE_CLASS") &&
  configure.includes("Tương đương") &&
  configure.includes("Tiết kiệm") &&
  configure.includes("lg:hidden") &&
  configure.includes("Z_STICKY") &&
  view.includes("provisioning|khởi tạo") &&
  view.includes("localizeCloudSpecRow") &&
  view.includes("localizeCloudFeatureText") &&
  category.includes("CloudCategoryView") &&
  category.includes("loadCloudBuyCatalog") &&
  category.includes("HostingCategoryView") &&
  !catalog.includes("isCloudOpsPilotSku") &&
  buyGuide.includes("Cấu hình") &&
  !read("src/storefront/components/shop/CloudCategoryView.tsx").includes("CloudNest") &&
  !read("src/storefront/components/shop/CloudCategoryView.tsx").includes("OVHcloud") &&
  read("src/storefront/lib/cloud-buy-catalog.ts").includes("Việt Nam") &&
  read("src/storefront/components/shop/CloudPlanPicker.tsx").includes("Chọn ngay cấu hình phù hợp")
) {
  pass("16b", "cloud purchase continues on a configure step before checkout");
} else {
  fail("16b", "configure step or cloud catalog listing missing");
}

if (
  page.includes("data.cloudCompare = buildCloudEditionCompare") &&
  page.includes("return cat === categoryId && item.categoryKey === categoryId") &&
  page.includes("related = mapProductsToShopCards(cloudRelated)")
) {
  pass("17", "related products and comparison stay inside the product shelf");
} else {
  fail("17", "cloud related or compare wiring");
}

const pdp = read("src/storefront/components/pdp/PdpView.tsx");
const security = read("src/storefront/components/pdp/security/SecurityPdpView.tsx");
const windows = read("src/storefront/components/pdp/windows/WindowsPdpView.tsx");
const office = read("src/storefront/components/pdp/office/OfficePdpView.tsx");
const creative = read("src/storefront/components/pdp/creative/CreativePdpView.tsx");
const backup = read("src/storefront/components/pdp/backup/BackupPdpView.tsx");
if (
  pdp.includes("export function PdpView") &&
  security.includes("export function SecurityPdpView") &&
  windows.includes("export function WindowsPdpView") &&
  office.includes("export function OfficePdpView") &&
  creative.includes("export function CreativePdpView") &&
  backup.includes("export function BackupPdpView")
) {
  pass("18", "existing PdpView, security, Windows, Office, creative, and backup templates remain");
} else {
  fail("18", "existing PDP views missing");
}

if (
  orderThumbMark("KEYON", "Web Hosting") === "WEB" &&
  orderThumbMark("KEYON", "VPS Linux") === "VPS" &&
  orderThumbMark("KEYON", "VPS Windows") === "VPS" &&
  orderThumbMark("KEYON", "Dedicated Server") === "DS" &&
  orderThumbMark("Autodesk", "Autodesk AutoCAD LT 2027") === "Aut" &&
  orderThumbMark("KEYON", "Web Hosting") !== "KEY"
) {
  pass("19", "cloud order thumbnail uses the service mark instead of KEY");
} else {
  fail("19", "cloud order thumbnail still falls back to the brand mark");
}

const checkoutThumb = [
  read("src/storefront/components/checkout/CheckoutView.tsx"),
  read("src/storefront/components/checkout/CheckoutConfirmView.tsx"),
  read("src/storefront/components/checkout/CheckoutSuccessView.tsx"),
  read("src/storefront/components/account/OrdersView.tsx"),
  read("src/storefront/components/account/OrderDetailView.tsx"),
].join("\n");
if (
  checkoutThumb.includes("orderThumbMark(") &&
  !checkoutThumb.includes("brandName.slice(0, 3)") &&
  !checkoutThumb.includes(">\n                KEY\n")
) {
  pass("19b", "checkout and order thumbnails no longer hardcode KEY");
} else {
  fail("19b", "checkout or order thumbnail still shows the brand initials");
}

const retiredPages = read("src/lib/cloud-product-pages.ts");
const shopCatalog = read("src/storefront/lib/shop-catalog.ts");
const sitemap = read("src/app/sitemap.ts");
if (
  page.includes("isRetiredCloudProductSlug(slug)) notFound()") &&
  !page.includes("redirect(\"/categories/cloud") &&
  retiredPages.includes("cloud-server") &&
  retiredPages.includes("vps-windows") &&
  retiredPages.includes("dedicated-server") &&
  retiredPages.includes("CLOUDOPS_VN_PRODUCT_SLUGS") &&
  retiredPages.includes('"web-hosting"') &&
  shopCatalog.includes("isHiddenVietnamCloudSlug(p.slug)") &&
  shopCatalog.includes("storefrontProductHref(p.slug)") &&
  sitemap.includes("isRetiredCloudProductSlug(p.slug)")
) {
  pass("20", "retired cloud and hosting product pages return not found, shop links to category, sitemap skips them");
} else {
  fail("20", "retired cloud product pages are still public or redirected");
}

const hostingProduct = (slug: string) => ({
  slug,
  name: "Web Hosting",
  plans: [
    {
      key: `${slug}:Starter`,
      name: "Starter",
      summary: "",
      fit: "",
      specs: [{ label: "Website", value: "1 website" }],
      variants: [{ id: "v1", sku: "SKU", term: "1_YEAR", termLabel: "12 tháng", priceVnd: 1000, renewPriceVnd: 1600, compareAtPriceVnd: null }],
    },
  ],
});
const intlOnly = buildHostingLocations([hostingProduct("web-hosting")]);
const bothHosting = buildHostingLocations([hostingProduct("web-hosting"), hostingProduct("web-hosting-viet-nam")]);
const hostingView = read("src/storefront/components/shop/HostingCategoryView.tsx");
const hostingPicker = read("src/storefront/components/shop/HostingPlanPicker.tsx");
if (
  intlOnly.map((item) => item.id).join() === "vn,intl" &&
  intlOnly[0]!.plans.length === 0 &&
  initialHostingLocation(intlOnly) === "intl" &&
  initialHostingLocation(intlOnly, "vn") === "vn" &&
  initialHostingLocation(bothHosting) === "vn" &&
  bothHosting[0]!.plans[0]!.href === "/products/web-hosting-viet-nam/configure?plan=Starter&variant=v1" &&
  storefrontProductHref("web-hosting") === "/categories/hosting?vi-tri=intl#goi-hosting" &&
  hostingPicker.includes(`id="goi-hosting"`) &&
  hostingPicker.includes("Gia hạn") &&
  hostingPicker.includes("12 tháng đầu") &&
  category.includes(`initialLocation={sp["vi-tri"]}`) &&
  !/OVH|CloudNest/i.test(hostingView + hostingPicker)
) {
  pass("21", "hosting category splits Vietnam and international plans");
} else {
  fail("21", "hosting category locations are wrong");
}

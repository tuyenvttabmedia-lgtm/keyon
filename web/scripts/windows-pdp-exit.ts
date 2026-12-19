/**
 * Windows / OS PDP template exit — category gate, checkout contract, no invented proof.
 * Run: npx tsx scripts/windows-pdp-exit.ts
 */
import fs from "node:fs";
import path from "node:path";
import { usesSecurityPdpTemplate } from "../src/storefront/lib/security-pdp";
import {
  buildWindowsEditionCompare,
  fillWindowsSystemRows,
  isWindowsSystemSpecLabel,
  usesWindowsPdpTemplate,
  windowsEditionFamily,
  windowsFeatureFitsChannel,
} from "../src/storefront/lib/windows-pdp";

const root = path.join(__dirname, "..");
const fail = (id: string, msg: string) => {
  console.error(`FAIL ${id}: ${msg}`);
  process.exitCode = 1;
};
const pass = (id: string, msg: string) => console.log(`PASS ${id}: ${msg}`);

function read(rel: string) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

if (usesWindowsPdpTemplate("windows")) pass("1", "windows category uses the OS template");
else fail("1", "windows category gate");

for (const cat of ["security", "office", "adobe", "cloud", "backup", "other"]) {
  if (usesWindowsPdpTemplate(cat)) fail("2", `${cat} must not use the OS template`);
}
if (!usesSecurityPdpTemplate("windows")) pass("2", "other categories stay off the OS template");
else fail("2", "windows must not use the security template");

const page = read("src/app/(storefront)/products/[slug]/page.tsx");
if (
  page.includes("usesWindowsPdpTemplate(categoryId)") &&
  page.includes("<WindowsPdpView data={data} />") &&
  page.includes("<SecurityPdpView data={data} />") &&
  page.includes("<PdpView data={data} />")
) {
  pass("3", "product page branches the OS template without removing the other PDPs");
} else {
  fail("3", "product page branch missing");
}

if (page.includes("buildProductJsonLd") && page.includes("buildBreadcrumbJsonLd") && page.includes("buildFaqPageJsonLd")) {
  pass("4", "existing Product, Breadcrumb, FAQ JSON-LD stay on the product page");
} else {
  fail("4", "SEO JSON-LD wiring missing");
}

const view = read("src/storefront/components/pdp/windows/WindowsPdpView.tsx");
const h1 = view.match(/<h1[\s>]/g) ?? [];
if (h1.length === 1) pass("5", "OS template has one H1");
else fail("5", `H1 count ${h1.length}`);

if (view.includes('fetch("/api/checkout"') && view.includes("variantId: variant.id") && view.includes("quantity: qty")) {
  pass("6", "CTA posts the current checkout payload");
} else {
  fail("6", "checkout payload drifted");
}

if (/4\.8\/5|128 đánh giá|1\.990\.000|7\.250|Xem video/.test(view)) {
  fail("7", "template hardcodes mockup rating, price, or video claims");
} else {
  pass("7", "template does not hardcode mockup claims");
}

if (/giỏ hàng|shopping cart|wallet/i.test(view)) fail("8", "cart or wallet copy present");
else pass("8", "no cart or wallet");

if (view.includes("data.rating") || view.includes("reviewCount")) {
  fail("9", "OS template renders rating fields");
} else {
  pass("9", "no rating row");
}

if (windowsEditionFamily("Windows 11 Home") === "desktop" && windowsEditionFamily("Windows Server 2025 Standard") === "server") {
  pass("10", "desktop and Server editions stay in separate comparison families");
} else {
  fail("10", "edition family");
}

const compare = buildWindowsEditionCompare("windows-11-home", [
  {
    slug: "windows-11-home",
    name: "Windows 11 Home",
    features: ["Snap Layouts"],
    specs: [
      { label: "Loại bản quyền", value: "OEM" },
      { label: "Khu vực", value: "Toàn cầu" },
    ],
    priceFromVnd: 2490000,
    termLabel: "Vĩnh viễn (Perpetual)",
    seatsLabel: "1 thiết bị",
    platformsLabel: "Windows",
  },
  {
    slug: "windows-11-pro",
    name: "Windows 11 Pro",
    features: ["BitLocker"],
    specs: [
      { label: "Loại bản quyền", value: "Retail" },
      { label: "Khu vực", value: "Việt Nam" },
    ],
    priceFromVnd: 4790000,
    termLabel: "Vĩnh viễn (Perpetual)",
    seatsLabel: "1 thiết bị",
    platformsLabel: "Windows",
  },
  {
    slug: "windows-server-2025-standard",
    name: "Windows Server 2025 Standard",
    features: ["Hyper-V"],
    specs: [{ label: "Khu vực", value: "Toàn cầu" }],
    priceFromVnd: 24500000,
    termLabel: "Vĩnh viễn (Perpetual)",
    seatsLabel: "1 Server",
    platformsLabel: "Windows",
  },
]);
if (
  compare &&
  compare.columns[0]?.slug === "windows-11-home" &&
  compare.columns.length === 2 &&
  !compare.columns.some((column) => column.slug === "windows-server-2025-standard") &&
  compare.rows.some((row) => row.label === "Giá từ") &&
  compare.rows.some((row) => row.label === "Khu vực") &&
  compare.rows.some((row) => row.label === "Số thiết bị") &&
  compare.rows.some((row) => row.label === "BitLocker" && row.values[0] === "Không" && row.values[1] === "Có") &&
  compare.rows.some((row) => row.label === "Hyper-V") &&
  !compare.rows.some((row) => row.label === "Loại bản quyền")
) {
  pass("11", "comparison keeps catalog facts, edition capabilities, and excludes Server from desktop");
} else {
  fail("11", "comparison mapping");
}

if (
  buildWindowsEditionCompare("windows-server-2025-standard", [
    {
      slug: "windows-server-2025-standard",
      name: "Windows Server 2025 Standard",
      features: [],
      specs: [],
      priceFromVnd: 24500000,
      termLabel: "Vĩnh viễn (Perpetual)",
      seatsLabel: "1 Server",
      platformsLabel: "Windows",
    },
    {
      slug: "windows-11-pro",
      name: "Windows 11 Pro",
      features: [],
      specs: [],
      priceFromVnd: 4790000,
      termLabel: "Vĩnh viễn (Perpetual)",
      seatsLabel: "1 thiết bị",
      platformsLabel: "Windows",
    },
  ]) === null
) {
  pass("12", "comparison hidden when the family has only one edition");
} else {
  fail("12", "single Server edition should not compare with desktop");
}

if (
  view.includes("aspect-square") &&
  view.includes("lg:grid-cols-2") &&
  view.includes("data.faqs.slice(0, 10)") &&
  view.includes("faqItems.slice(0, Math.ceil(faqItems.length / 2))") &&
  view.includes("limitSecurityOverview") &&
  view.includes("PDP_PRICE_CLASS") &&
  view.includes("Thanh toán ngay") &&
  view.includes("Tư vấn sản phẩm") &&
  view.includes('id="yeu-cau"')
) {
  pass("13", "hero stays square, FAQ splits, system requirements have their own section");
} else {
  fail("13", "OS layout drifted");
}

const pdp = read("src/storefront/components/pdp/PdpView.tsx");
const security = read("src/storefront/components/pdp/security/SecurityPdpView.tsx");
if (pdp.includes("export function PdpView") && security.includes("export function SecurityPdpView")) {
  pass("14", "existing PdpView and security template remain");
} else {
  fail("14", "existing PDP views missing");
}

if (
  isWindowsSystemSpecLabel("CPU tối thiểu") &&
  isWindowsSystemSpecLabel("TPM") &&
  !isWindowsSystemSpecLabel("Khu vực") &&
  view.includes("license.channelLabel, license.termLabel, license.seats") &&
  !windowsFeatureFitsChannel("License Retail – thời hạn vĩnh viễn", "OEM") &&
  windowsFeatureFitsChannel("License Retail – thời hạn vĩnh viễn", "Retail") &&
  view.includes("Thông tin sản phẩm") === false &&
  view.includes("Gói đang chọn") &&
  !view.includes("overviewImage") &&
  view.includes("items-center gap-3") &&
  view.includes("items-stretch") &&
  view.includes("overviewLabels") &&
  !view.includes("...detailRows")
) {
  pass("15", "system requirement rows stay out of the license table and buy-box chips follow the selected license");
} else {
  fail("15", "system spec split or license chips");
}

const filled = fillWindowsSystemRows("Windows 11 Pro", [{ label: "TPM", value: "TPM 2.0" }]);
if (
  filled.some((row) => row.label === "CPU tối thiểu") &&
  filled.some((row) => row.label === "RAM tối thiểu") &&
  filled.filter((row) => row.label === "TPM").length === 1 &&
  fillWindowsSystemRows("Windows Server 2025 Standard", [{ label: "RAM tối thiểu", value: "2 GB" }]).length === 1 &&
  view.includes("windowsEditionDetailHtml") &&
  view.includes("windowsFallbackGuideHtml")
) {
  pass("16", "missing Windows 11 requirements and thin guides are filled without changing Server rows");
} else {
  fail("16", "system or description fill");
}

if (!view.includes("OVERLINE_CLASS")) {
  pass("17", "Windows section headings stay title-first");
} else {
  fail("17", "Windows section kicker remains");
}

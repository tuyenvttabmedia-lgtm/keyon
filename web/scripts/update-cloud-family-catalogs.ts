/**
 * Align VPS Windows, Dedicated Server, and Web Hosting to live OVHcloud WE offers.
 * Sell price = OVH USD × 1.05 × 1.10 × markup × 26,150, rounded up to 1,000 VND.
 * Markup is 1.50, except hosting year 1 uses 1.30. Hosting renewal uses 1.50 on the renewal USD.
 * Cost = OVH USD × 1.05 × 26,150.
 *
 * npx tsx --env-file=.env scripts/update-cloud-family-catalogs.ts
 */
import { prisma } from "../src/lib/db";
import {
  HOSTING_RENEW_SPEC,
  hostingCostVnd,
  hostingRenewSellVnd,
  hostingYear1SellVnd,
} from "../src/lib/hosting-price";
import {
  CLOUDOPS_DEDICATED_OS,
  CLOUDOPS_DEDICATED_SKUS,
  CLOUDOPS_HOSTING_SKUS,
  CLOUDOPS_WINDOWS_OS,
  CLOUDOPS_WINDOWS_SKUS,
  cloudOpsOrderPlanCode,
} from "../src/lib/cloudops-order";

const FX = 26_150;

function sellVnd(usd: number) {
  return Math.ceil((usd * 1.05 * 1.1 * 1.5 * FX) / 1000) * 1000;
}

function costVnd(usd: number) {
  return Math.round(usd * 1.05 * FX);
}

const WINDOWS_PLANS = [
  {
    key: "VPS-2",
    cpu: "4 vCPU",
    ram: "8 GB",
    storage: "75 GB",
    bandwidth: "1 Gbps",
    fit: "ứng dụng Windows, IIS và máy chủ cần 4 vCPU cùng 8 GB RAM",
    terms: [
      { sku: "KYN-VPSW-VPS2-1M", licenseTerm: "1_MONTH", label: "1 tháng", months: 1, usd: 19.6 },
      { sku: "KYN-VPSW-VPS2-6M", licenseTerm: "6_MONTHS", label: "6 tháng", months: 6, usd: 114.6 },
      { sku: "KYN-VPSW-VPS2-1Y", licenseTerm: "1_YEAR", label: "12 tháng", months: 12, usd: 217.2 },
    ],
  },
  {
    key: "VPS-3",
    cpu: "6 vCPU",
    ram: "12 GB",
    storage: "100 GB",
    bandwidth: "2 Gbps",
    fit: "ứng dụng Windows và máy chủ cần 6 vCPU cùng 12 GB RAM",
    terms: [
      { sku: "KYN-VPSW-VPS3-1M", licenseTerm: "1_MONTH", label: "1 tháng", months: 1, usd: 34.8 },
      { sku: "KYN-VPSW-VPS3-6M", licenseTerm: "6_MONTHS", label: "6 tháng", months: 6, usd: 204.42 },
      { sku: "KYN-VPSW-VPS3-1Y", licenseTerm: "1_YEAR", label: "12 tháng", months: 12, usd: 391.44 },
    ],
  },
  {
    key: "VPS-4",
    cpu: "8 vCPU",
    ram: "24 GB",
    storage: "200 GB",
    bandwidth: "3 Gbps",
    fit: "ứng dụng Windows và máy chủ cần 8 vCPU cùng 24 GB RAM",
    terms: [
      { sku: "KYN-VPSW-VPS4-1M", licenseTerm: "1_MONTH", label: "1 tháng", months: 1, usd: 60.9 },
      { sku: "KYN-VPSW-VPS4-6M", licenseTerm: "6_MONTHS", label: "6 tháng", months: 6, usd: 357.12 },
      { sku: "KYN-VPSW-VPS4-1Y", licenseTerm: "1_YEAR", label: "12 tháng", months: 12, usd: 681.24 },
    ],
  },
] as const;

const DEDICATED_PLANS = [
  {
    key: "ADVANCE-1",
    cpu: "AMD EPYC 4244P, 6 cores",
    ram: "32 GB",
    storage: "2 × 960 GB NVMe",
    bandwidth: "1 Gbps, 25 TB",
    fit: "website, ứng dụng và máy chủ riêng cần 6 cores cùng 32 GB RAM",
    terms: [
      { sku: "KYN-DS-ADV1-1M", licenseTerm: "1_MONTH", label: "1 tháng", months: 1, usd: 236 },
      { sku: "KYN-DS-ADV1-1Y", licenseTerm: "1_YEAR", label: "12 tháng", months: 12, usd: 1345.2 },
    ],
  },
  {
    key: "ADVANCE-2",
    cpu: "AMD EPYC 4344P, 8 cores",
    ram: "64 GB",
    storage: "2 × 960 GB NVMe",
    bandwidth: "1 Gbps, 25 TB",
    fit: "ứng dụng, database và máy chủ riêng cần 8 cores cùng 64 GB RAM",
    terms: [
      { sku: "KYN-DS-ADV2-1M", licenseTerm: "1_MONTH", label: "1 tháng", months: 1, usd: 320 },
      { sku: "KYN-DS-ADV2-1Y", licenseTerm: "1_YEAR", label: "12 tháng", months: 12, usd: 1824 },
    ],
  },
  {
    key: "ADVANCE-3",
    cpu: "AMD EPYC 4464P, 12 cores",
    ram: "64 GB",
    storage: "2 × 960 GB NVMe",
    bandwidth: "1 Gbps, 25 TB",
    fit: "database và máy chủ riêng cần 12 cores cùng 64 GB RAM",
    terms: [
      { sku: "KYN-DS-ADV3-1M", licenseTerm: "1_MONTH", label: "1 tháng", months: 1, usd: 436 },
      { sku: "KYN-DS-ADV3-1Y", licenseTerm: "1_YEAR", label: "12 tháng", months: 12, usd: 2485.2 },
    ],
  },
  {
    key: "ADVANCE-4",
    cpu: "AMD EPYC 4584PX, 16 cores",
    ram: "64 GB",
    storage: "2 × 960 GB NVMe",
    bandwidth: "1 Gbps, 25 TB",
    fit: "máy chủ riêng cần 16 cores cùng 64 GB RAM",
    terms: [
      { sku: "KYN-DS-ADV4-1M", licenseTerm: "1_MONTH", label: "1 tháng", months: 1, usd: 520 },
      { sku: "KYN-DS-ADV4-1Y", licenseTerm: "1_YEAR", label: "12 tháng", months: 12, usd: 2964 },
    ],
  },
] as const;

const HOSTING_PLANS = [
  {
    key: "Starter",
    sku: "KYN-HOST-STARTER-1Y",
    usd: 22.68,
    renewUsd: 37.08,
    sites: "1 website",
    email: "2 hộp thư",
    disk: "1 GB SSD",
    databases: "1 × 250 MB",
    cpu: "",
    ram: "",
    cms: "WordPress",
    ssh: "Không gồm",
    cdn: "Tùy chọn",
    cloudDb: "Không gồm",
    visitors: "",
    mailQuota: "20 thư/giờ",
    continuity: "Không gồm",
    fit: "website đầu tiên cần hosting và WordPress",
  },
  {
    key: "Perso",
    sku: "KYN-HOST-PERSO-1Y",
    usd: 43.08,
    renewUsd: 85.08,
    sites: "15 website",
    email: "10 hộp thư",
    disk: "100 GB SSD",
    databases: "5 × 1 GB",
    cpu: "",
    ram: "",
    cms: "WordPress, Joomla, Drupal",
    ssh: "Không gồm",
    cdn: "Tùy chọn",
    cloudDb: "Không gồm",
    visitors: "75",
    mailQuota: "100 thư/giờ",
    continuity: "Không gồm",
    fit: "nhiều website nhỏ trên cùng một gói hosting",
  },
  {
    key: "Startup",
    sku: "KYN-HOST-STARTUP-1Y",
    usd: 43.08,
    renewUsd: 85.08,
    sites: "15 website",
    email: "10 hộp thư",
    disk: "100 GB SSD",
    databases: "5 × 1 GB",
    cpu: "Tối đa 1 vCore",
    ram: "Tối đa 1 GB",
    cms: "WordPress, Joomla",
    ssh: "Không gồm",
    cdn: "Tùy chọn",
    cloudDb: "Tùy chọn",
    visitors: "75",
    mailQuota: "100 thư/giờ",
    continuity: "Không gồm",
    fit: "website doanh nghiệp cần hosting nhiều site",
  },
  {
    key: "Pro",
    sku: "KYN-HOST-PRO-1Y",
    usd: 28.68,
    renewUsd: 141.48,
    sites: "100 website",
    email: "100 hộp thư",
    disk: "250 GB SSD",
    databases: "10 × 2 GB",
    cpu: "1 vCore",
    ram: "2 GB",
    cms: "WordPress, Joomla, Drupal, PrestaShop",
    ssh: "Có",
    cdn: "Tùy chọn",
    cloudDb: "Có",
    visitors: "125",
    mailQuota: "200 thư/giờ",
    continuity: "Không gồm",
    fit: "nhiều website và hộp thư trên một gói hosting",
  },
  {
    key: "Performance 1",
    sku: "KYN-HOST-PERF1-1Y",
    usd: 99.48,
    renewUsd: 283.08,
    sites: "150 website",
    email: "1.000 hộp thư",
    disk: "500 GB SSD",
    databases: "20 × 2 GB",
    cpu: "2 vCore",
    ram: "4 GB",
    cms: "WordPress, Joomla, Drupal, PrestaShop",
    ssh: "Có",
    cdn: "Có",
    cloudDb: "Có",
    visitors: "125",
    mailQuota: "2.000 thư/giờ",
    continuity: "Có",
    fit: "website cần tài nguyên hosting cao hơn gói Pro",
  },
] as const;

function hostingSpecs(plan: (typeof HOSTING_PLANS)[number]) {
  return [
    { label: "Website", value: plan.sites },
    { label: "Email", value: plan.email },
    { label: "Dung lượng", value: plan.disk },
    { label: "Cơ sở dữ liệu", value: plan.databases },
    ...(plan.cpu ? [{ label: "CPU", value: plan.cpu }] : []),
    ...(plan.ram ? [{ label: "RAM", value: plan.ram }] : []),
    { label: "SSL", value: "Không giới hạn" },
    { label: "Sao lưu", value: "Tự động" },
    { label: "Traffic", value: "Không giới hạn" },
    { label: "FTP", value: "Có" },
    { label: "SSH", value: plan.ssh },
    { label: "CDN", value: plan.cdn },
    { label: "Web Cloud Database", value: plan.cloudDb },
    { label: "CMS", value: plan.cms },
    { label: "Git", value: "Có" },
    ...(plan.visitors ? [{ label: "Khách đồng thời", value: plan.visitors }] : []),
    { label: "Gửi mail PHP", value: plan.mailQuota },
    { label: "Liên tục dịch vụ", value: plan.continuity },
    { label: "Tên miền", value: "Nhập khi đặt hàng" },
    { label: HOSTING_RENEW_SPEC, value: String(hostingRenewSellVnd(plan.renewUsd)) },
  ];
}

function machineSpecs(plan: { cpu: string; ram: string; storage: string; bandwidth: string }, os: string, kind: string) {
  return [
    { label: "CPU", value: plan.cpu },
    { label: "RAM", value: plan.ram },
    { label: "Storage", value: plan.storage },
    { label: "Băng thông", value: plan.bandwidth },
    { label: "Datacenter", value: "Chọn khi đặt hàng" },
    { label: "Loại dịch vụ", value: kind },
    { label: "Hệ điều hành", value: os },
    { label: "Quản trị", value: "Self-managed" },
    { label: "Provisioning", value: "Sau khi thanh toán và xác nhận đơn hàng" },
  ];
}

async function upsertVariants(input: {
  productId: string;
  template: {
    licenseModel: "PERPETUAL" | "SUBSCRIPTION" | "MAINTENANCE";
    supplierId: string | null;
  };
  productName: string;
  rows: Array<{
    sku: string;
    name: string;
    licenseTerm: string;
    months: number;
    usd: number;
    priceVnd?: number;
    costVnd?: number;
    planSpecs: Array<{ label: string; value: string }>;
    planSummary: string;
    planFit: string;
    family: "VPS" | "DEDICATED" | "HOSTING";
    datacenter: string;
    osImages: string[];
  }>;
}) {
  for (const row of input.rows) {
    const planCode = cloudOpsOrderPlanCode(row.sku);
    if (!planCode) throw new Error(`Missing plan code for ${row.sku}`);
    const data = {
      name: row.name,
      licenseModel: input.template.licenseModel,
      fulfillmentStrategy: "MANUAL" as const,
      deliverableType: "ACCOUNT" as const,
      salesMotion: "SELF_SERVE" as const,
      priceVnd: row.priceVnd ?? sellVnd(row.usd),
      costVnd: row.costVnd ?? costVnd(row.usd),
      compareAtPriceVnd: null,
      licenseTerm: row.licenseTerm,
      planSpecs: row.planSpecs,
      planSummary: row.planSummary,
      planFit: row.planFit,
      upstreamProductRef: planCode,
      supplierId: input.template.supplierId,
      slaPromise: null,
      regionCode: null,
      licenseChannel: null,
      activationMethod: null,
      active: true,
    };
    await prisma.productVariant.upsert({
      where: { sku: row.sku },
      create: { productId: input.productId, sku: row.sku, ...data },
      update: data,
    });
    await prisma.cloudPlanMapping.upsert({
      where: { sku: row.sku },
      create: {
        sku: row.sku,
        family: row.family,
        enabled: true,
        planCode,
        datacenter: row.datacenter,
        durationMonths: row.months,
        osImages: row.osImages,
      },
      update: {
        family: row.family,
        enabled: true,
        planCode,
        datacenter: row.datacenter,
        durationMonths: row.months,
        osImages: row.osImages,
      },
    });
  }
}

async function main() {
  const linux = await prisma.product.findUnique({
    where: { slug: "cloud-server" },
    include: { variants: true },
  });
  if (!linux) throw new Error("Missing product cloud-server");
  const template = linux.variants.find((variant) => variant.sku === "KYN-CS-VPS2-1M") ?? linux.variants[0];
  if (!template) throw new Error("No source variant");

  const windows = await prisma.product.findUnique({ where: { slug: "vps-windows" } });
  if (!windows) throw new Error("Missing product vps-windows");
  await prisma.product.update({
    where: { id: windows.id },
    data: {
      name: "VPS Windows",
      shortDescription: "VPS Windows từ VPS-2 đến VPS-4. Chọn khu vực, Windows Server và thời hạn 1, 6 hoặc 12 tháng.",
      description:
        "<p>VPS Windows là máy ảo Windows Server. Khách tự quản trị hệ điều hành và ứng dụng. KEYON bán VPS-2, VPS-3 và VPS-4 vì catalog hiện tại có license Windows cho các gói này. VPS-1 không có Windows. Giá đã gồm license Windows Server và VAT. Mỗi đơn một máy.</p>",
      seoTitle: "VPS Windows",
      seoDescription: "VPS Windows VPS-2, VPS-3 và VPS-4. Chọn khu vực, Windows Server và thời hạn.",
      active: true,
    },
  });
  await upsertVariants({
    productId: windows.id,
    template,
    productName: "VPS Windows",
    rows: WINDOWS_PLANS.flatMap((plan) =>
      plan.terms.map((term) => ({
        sku: term.sku,
        name: `VPS Windows ${plan.key} · ${term.label}`,
        licenseTerm: term.licenseTerm,
        months: term.months,
        usd: term.usd,
        planSpecs: machineSpecs(plan, "Windows Server", "VPS Windows"),
        planSummary: `VPS Windows ${plan.cpu}, ${plan.ram} RAM và ${plan.storage}. Khách chọn khu vực và Windows Server khi đặt hàng.`,
        planFit: plan.fit,
        family: "VPS" as const,
        datacenter: "YNM",
        osImages: [...CLOUDOPS_WINDOWS_OS],
      })),
    ),
  });
  const windowsRetired = await prisma.productVariant.updateMany({
    where: { productId: windows.id, sku: { notIn: [...CLOUDOPS_WINDOWS_SKUS] }, active: true },
    data: { active: false },
  });

  const dedicated = await prisma.product.findUnique({ where: { slug: "dedicated-server" } });
  if (!dedicated) throw new Error("Missing product dedicated-server");
  await prisma.product.update({
    where: { id: dedicated.id },
    data: {
      name: "Dedicated Server",
      shortDescription: "Máy chủ riêng ADVANCE-1 đến ADVANCE-4. Chọn khu vực và thời hạn 1 hoặc 12 tháng.",
      description:
        "<p>Dedicated Server là máy chủ vật lý riêng. Gói bàn giao chưa cài hệ điều hành; khách tự cài và quản trị. Giá 1 tháng gồm phí khởi tạo và tháng đầu. Giá 12 tháng là tổng kỳ hạn. Giá đã gồm VAT. Mỗi đơn một máy.</p>",
      seoTitle: "Dedicated Server",
      seoDescription: "Dedicated Server ADVANCE-1 đến ADVANCE-4. Chọn khu vực và thời hạn 1 hoặc 12 tháng.",
      active: true,
    },
  });
  await upsertVariants({
    productId: dedicated.id,
    template,
    productName: "Dedicated Server",
    rows: DEDICATED_PLANS.flatMap((plan) =>
      plan.terms.map((term) => ({
        sku: term.sku,
        name: `Dedicated Server ${plan.key} · ${term.label}`,
        licenseTerm: term.licenseTerm,
        months: term.months,
        usd: term.usd,
        planSpecs: machineSpecs(plan, CLOUDOPS_DEDICATED_OS, "Dedicated Server"),
        planSummary: `${plan.key} ${plan.cpu}, ${plan.ram} RAM và ${plan.storage}. Máy bàn giao chưa cài hệ điều hành.`,
        planFit: plan.fit,
        family: "DEDICATED" as const,
        datacenter: "YNM",
        osImages: [CLOUDOPS_DEDICATED_OS],
      })),
    ),
  });
  const dedicatedRetired = await prisma.productVariant.updateMany({
    where: { productId: dedicated.id, sku: { notIn: [...CLOUDOPS_DEDICATED_SKUS] }, active: true },
    data: { active: false },
  });

  const hostingData = {
    name: "Web Hosting",
    brandId: linux.brandId,
    categoryKey: "hosting",
    offeringProfile: "INFRASTRUCTURE",
    shortDescription: "Hosting website theo gói Starter, Perso, Startup, Pro và Performance 1. Mỗi gói ghi website, email, dung lượng và cơ sở dữ liệu. Thời hạn 12 tháng đầu.",
    description:
      "<p>Web Hosting dùng để chạy website và hộp thư theo gói đã chọn. Khách nhập tên miền khi đặt hàng. Giá là 12 tháng đầu của dịch vụ mới, đã gồm VAT. Từ năm thứ 2, gia hạn theo giá gia hạn ghi trên từng gói. Mỗi đơn một gói.</p>",
    features: [
      "Hosting website|Chạy website theo gói đã chọn",
      "WordPress|Catalog gói hỗ trợ WordPress",
      "Tên miền|Khách nhập tên miền khi đặt hàng",
      "Khởi tạo sau xác nhận đơn|KEYON xử lý sau khi thanh toán được xác nhận",
    ],
    specs: [
      { label: "Loại dịch vụ", value: "Web Hosting" },
      { label: "Thời hạn", value: "12 tháng đầu" },
    ],
    seoTitle: "Web Hosting",
    seoDescription: "Web Hosting Starter, Perso, Startup, Pro và Performance 1. Giá 12 tháng đầu, gia hạn theo giá từng gói.",
    focusKeyword: "Web Hosting",
    active: true,
  };
  const hosting = await prisma.product.upsert({
    where: { slug: "web-hosting" },
    create: { slug: "web-hosting", ...hostingData },
    update: hostingData,
  });
  await upsertVariants({
    productId: hosting.id,
    template,
    productName: "Web Hosting",
    rows: HOSTING_PLANS.map((plan) => ({
      sku: plan.sku,
      name: `Web Hosting ${plan.key} · 12 tháng`,
      licenseTerm: "1_YEAR",
      months: 12,
      usd: plan.usd,
      priceVnd: hostingYear1SellVnd(plan.usd),
      costVnd: hostingCostVnd(plan.usd),
      planSpecs: hostingSpecs(plan),
      planSummary: `Hosting ${plan.key}: ${plan.sites}, ${plan.email}, ${plan.disk}, ${plan.databases}. Giá cho 12 tháng đầu. Gia hạn 12 tháng tiếp theo theo giá gia hạn của gói.`,
      planFit: plan.fit,
      family: "HOSTING" as const,
      datacenter: "HOSTING",
      osImages: [],
    })),
  });

  // Linux mappings must stay enabled. The broad retire above is not used for Linux.
  await prisma.cloudPlanMapping.updateMany({
    where: { sku: { startsWith: "KYN-CS-VPS" } },
    data: { enabled: true },
  });

  console.log(
    JSON.stringify({
      windows: CLOUDOPS_WINDOWS_SKUS.length,
      dedicated: CLOUDOPS_DEDICATED_SKUS.length,
      hosting: CLOUDOPS_HOSTING_SKUS.length,
      windowsRetired: windowsRetired.count,
      dedicatedRetired: dedicatedRetired.count,
      hostingProductId: hosting.id,
    }),
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

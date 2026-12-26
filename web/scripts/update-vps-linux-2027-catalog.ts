/**
 * Sell the four OVHcloud VPS Linux 2027 plans on KEYON.
 * VPS-2 sell prices stay at the 2026-12-24 figures.
 * VPS-1, VPS-3, and VPS-4 use the same formula from the WE catalog read on 2026-12-26.
 * Old Basic / Standard / Business / Pro variants stay inactive.
 *
 * npx tsx --env-file=.env.local --env-file=.env scripts/update-vps-linux-2027-catalog.ts
 */
import { prisma } from "../src/lib/db";
import {
  CLOUDOPS_PILOT_DATACENTER,
  CLOUDOPS_PILOT_OS,
  CLOUDOPS_PILOT_SKUS,
  cloudOpsPlanCodeForSku,
} from "../src/lib/cloudops-pilot";

const SLUG = "cloud-server";

const PLANS = [
  {
    key: "VPS-1",
    cpu: "2 vCPU",
    ram: "4 GB",
    storage: "40 GB",
    bandwidth: "500 Mbps",
    fit: "website nhỏ, máy chủ thử nghiệm và ứng dụng cần 2 vCPU cùng 4 GB RAM",
    terms: [
      { sku: "KYN-CS-VPS1-1M", licenseTerm: "1_MONTH", label: "1 tháng", months: 1, priceVnd: 243_000, costVnd: 146_898 },
      { sku: "KYN-CS-VPS1-6M", licenseTerm: "6_MONTHS", label: "6 tháng", months: 6, priceVnd: 1_381_000, costVnd: 836_905 },
      { sku: "KYN-CS-VPS1-1Y", licenseTerm: "1_YEAR", label: "12 tháng", months: 12, priceVnd: 2_469_000, costVnd: 1_495_885 },
    ],
  },
  {
    key: "VPS-2",
    cpu: "4 vCPU",
    ram: "8 GB",
    storage: "75 GB",
    bandwidth: "1 Gbps",
    fit: "website, API, ứng dụng và máy chủ cần 4 vCPU cùng 8 GB RAM",
    terms: [
      { sku: "KYN-CS-VPS2-1M", licenseTerm: "1_MONTH", label: "1 tháng", months: 1, priceVnd: 454_000, costVnd: 274_575 },
      { sku: "KYN-CS-VPS2-6M", licenseTerm: "6_MONTHS", label: "6 tháng", months: 6, priceVnd: 2_583_000, costVnd: 1_565_483 },
      { sku: "KYN-CS-VPS2-1Y", licenseTerm: "1_YEAR", label: "12 tháng", months: 12, priceVnd: 4_622_000, costVnd: 2_800_665 },
    ],
  },
  {
    key: "VPS-3",
    cpu: "6 vCPU",
    ram: "12 GB",
    storage: "100 GB",
    bandwidth: "2 Gbps",
    fit: "ứng dụng, API và máy chủ cần 6 vCPU cùng 12 GB RAM",
    terms: [
      { sku: "KYN-CS-VPS3-1M", licenseTerm: "1_MONTH", label: "1 tháng", months: 1, priceVnd: 657_000, costVnd: 398_134 },
      { sku: "KYN-CS-VPS3-6M", licenseTerm: "6_MONTHS", label: "6 tháng", months: 6, priceVnd: 3_744_000, costVnd: 2_268_539 },
      { sku: "KYN-CS-VPS3-1Y", licenseTerm: "1_YEAR", label: "12 tháng", months: 12, priceVnd: 6_698_000, costVnd: 4_059_317 },
    ],
  },
  {
    key: "VPS-4",
    cpu: "8 vCPU",
    ram: "24 GB",
    storage: "200 GB",
    bandwidth: "3 Gbps",
    fit: "ứng dụng và máy chủ cần 8 vCPU cùng 24 GB RAM",
    terms: [
      { sku: "KYN-CS-VPS4-1M", licenseTerm: "1_MONTH", label: "1 tháng", months: 1, priceVnd: 1_246_000, costVnd: 755_081 },
      { sku: "KYN-CS-VPS4-6M", licenseTerm: "6_MONTHS", label: "6 tháng", months: 6, priceVnd: 7_101_000, costVnd: 4_303_139 },
      { sku: "KYN-CS-VPS4-1Y", licenseTerm: "1_YEAR", label: "12 tháng", months: 12, priceVnd: 12_706_000, costVnd: 7_700_181 },
    ],
  },
] as const;

function planSpecs(plan: (typeof PLANS)[number]) {
  return [
    { label: "vCPU", value: plan.cpu },
    { label: "RAM", value: plan.ram },
    { label: "Storage", value: plan.storage },
    { label: "Băng thông", value: plan.bandwidth },
    { label: "Datacenter", value: "Chọn khi đặt hàng" },
    { label: "Loại dịch vụ", value: "VPS Linux" },
    { label: "Loại máy chủ", value: "Virtual Machine" },
    { label: "Virtualization", value: "KVM" },
    { label: "Hệ điều hành", value: "Linux" },
    { label: "Quản trị", value: "Self-managed" },
    { label: "Loại lưu trữ", value: "NVMe" },
    {
      label: "Provisioning",
      value: "Sau khi thanh toán và xác nhận đơn hàng",
    },
  ];
}

const DESCRIPTION = `
<p>VPS Linux là máy ảo Linux, ảo hóa KVM. Khách tự quản trị hệ điều hành, package, web server, database, ứng dụng, firewall và cấu hình máy. Gói này không phải Managed VPS và không gồm quản trị hệ thống chuyên sâu.</p>
<p>KEYON bán bốn gói VPS Linux: VPS-1 với 2 vCPU, 4 GB RAM, 40 GB NVMe và băng thông 500 Mbps; VPS-2 với 4 vCPU, 8 GB RAM, 75 GB NVMe và băng thông 1 Gbps; VPS-3 với 6 vCPU, 12 GB RAM, 100 GB NVMe và băng thông 2 Gbps; VPS-4 với 8 vCPU, 24 GB RAM, 200 GB NVMe và băng thông 3 Gbps. Khách chọn khu vực còn hàng, hệ điều hành và thời hạn 1 tháng, 6 tháng hoặc 12 tháng. Giá trên trang là tổng tiền của thời hạn đó, đã bao gồm VAT. Mỗi đơn một máy.</p>
<h2>Điều kiện và lưu ý</h2>
<ul>
<li>Khách tự quản trị máy sau khi nhận thông tin truy cập.</li>
<li>Lưu lượng tốc độ cao theo chính sách datacenter đã chọn. Khi vượt mức, băng thông có thể bị giới hạn.</li>
<li>KEYON khởi tạo máy sau khi thanh toán được xác nhận. Thông tin truy cập chỉ giao khi máy đã sẵn sàng.</li>
</ul>
<p>Xem <a href="/products">sản phẩm</a>, <a href="/solutions">giải pháp</a> hoặc <a href="/contact/quote">gửi yêu cầu tư vấn cấu hình</a>.</p>
`.trim();

const USAGE_GUIDE = `
<h2>Đặt hàng</h2>
<p>Chọn gói, khu vực, thời hạn và hệ điều hành cho VPS Linux.</p>
<h2>Thanh toán</h2>
<p>Thanh toán đơn trên KEYON.</p>
<h2>KEYON khởi tạo máy</h2>
<p>KEYON tiếp nhận đơn sau khi thanh toán được xác nhận.</p>
<h2>Nhận thông tin VPS</h2>
<p>Thông tin truy cập được giao khi máy đã được xác minh sẵn sàng.</p>
<h2>Đăng nhập và bắt đầu sử dụng</h2>
<p>Khách tự quản trị hệ điều hành, ứng dụng và cấu hình trên máy.</p>
`.trim();

const FAQS = [
  {
    id: "vps-linux-la-gi",
    question: "VPS Linux là gì?",
    answer:
      "VPS Linux là máy ảo Linux, ảo hóa KVM. Khách tự quản trị hệ điều hành, package, web server, database, ứng dụng, firewall và cấu hình máy. Đây không phải Managed VPS.",
  },
  {
    id: "chon-goi-vps",
    question: "Tôi chọn gói VPS nào?",
    answer:
      "VPS-1 có 2 vCPU, 4 GB RAM và 40 GB NVMe. VPS-2 có 4 vCPU, 8 GB RAM và 75 GB NVMe. VPS-3 có 6 vCPU, 12 GB RAM và 100 GB NVMe. VPS-4 có 8 vCPU, 24 GB RAM và 200 GB NVMe.",
  },
  {
    id: "chon-he-dieu-hanh",
    question: "Tôi chọn hệ điều hành lúc nào?",
    answer:
      "Chọn hệ điều hành trên trang cấu hình trước khi đặt hàng. KEYON cài đúng hệ điều hành đã chọn khi khởi tạo máy.",
  },
  {
    id: "mot-may-moi-don",
    question: "Một đơn mua được bao nhiêu máy?",
    answer: "Mỗi đơn VPS Linux mua một máy.",
  },
];

async function main() {
  const product = await prisma.product.findUnique({
    where: { slug: SLUG },
    include: { variants: true },
  });
  if (!product) throw new Error(`Missing product ${SLUG}`);

  const template =
    product.variants.find((variant) => variant.sku === "KYN-CS-VPS2-1M") ??
    product.variants.find((variant) => variant.sku === "KYN-CS-STANDARD-1M") ??
    product.variants[0];
  if (!template) throw new Error("No source variant to copy fulfillment fields");

  await prisma.product.update({
    where: { id: product.id },
    data: {
      name: "VPS Linux",
      shortDescription:
        "VPS Linux từ VPS-1 đến VPS-4. Chọn CPU, RAM, khu vực, hệ điều hành và thời hạn 1, 6 hoặc 12 tháng.",
      description: DESCRIPTION,
      features: [
        "Bốn gói VPS Linux|VPS-1, VPS-2, VPS-3 và VPS-4 theo CPU, RAM và storage",
        "Ảo hóa KVM|Máy ảo Linux, khách tự quản trị",
        "Chọn hệ điều hành|Ubuntu, Debian, AlmaLinux, Rocky Linux và các bản Linux khác",
        "Khởi tạo sau xác nhận đơn|KEYON xử lý sau khi thanh toán được xác nhận",
        "Hỗ trợ kỹ thuật từ KEYON|Trong phạm vi gói, không gồm quản trị hệ thống",
      ],
      specs: [
        { label: "Loại dịch vụ", value: "VPS Linux" },
        { label: "Loại máy chủ", value: "Virtual Machine" },
        { label: "Virtualization", value: "KVM" },
        { label: "Hệ điều hành", value: "Linux" },
        { label: "Datacenter", value: "Chọn khi đặt hàng" },
        { label: "Quản trị", value: "Self-managed" },
      ],
      faqs: FAQS,
      usageGuideHtml: USAGE_GUIDE,
      seoTitle: "VPS Linux",
      seoDescription:
        "VPS Linux KVM, tự quản trị. Chọn VPS-1, VPS-2, VPS-3 hoặc VPS-4, khu vực và hệ điều hành, thuê 1, 6 hoặc 12 tháng.",
      focusKeyword: "VPS Linux",
      seoKeywords: [
        "VPS Linux",
        "thuê VPS Linux",
        "VPS-1",
        "VPS-2",
        "VPS-3",
        "VPS-4",
        "VPS chọn khu vực",
        "VPS Linux NVMe",
      ],
      ogTitle: "VPS Linux",
      ogDescription:
        "VPS Linux từ 2 vCPU, 4 GB RAM đến 8 vCPU, 24 GB RAM. Chọn khu vực, hệ điều hành và thời hạn.",
    },
  });

  for (const plan of PLANS) {
    for (const term of plan.terms) {
      const planCode = cloudOpsPlanCodeForSku(term.sku);
      if (!planCode) throw new Error(`Missing plan code for ${term.sku}`);
      const data = {
        name: `VPS Linux ${plan.key} · ${term.label}`,
        licenseModel: template.licenseModel,
        fulfillmentStrategy: "MANUAL" as const,
        deliverableType: "ACCOUNT" as const,
        salesMotion: "SELF_SERVE" as const,
        priceVnd: term.priceVnd,
        costVnd: term.costVnd,
        compareAtPriceVnd: null,
        licenseTerm: term.licenseTerm,
        planSpecs: planSpecs(plan),
        planSummary: `VPS Linux ${plan.cpu}, ${plan.ram} RAM và ${plan.storage} NVMe. Khách chọn khu vực và hệ điều hành khi đặt hàng.`,
        planFit: plan.fit,
        upstreamProductRef: planCode,
        supplierId: template.supplierId,
        slaPromise: null,
        regionCode: null,
        licenseChannel: null,
        activationMethod: null,
        active: true,
      };
      await prisma.productVariant.upsert({
        where: { sku: term.sku },
        create: { productId: product.id, sku: term.sku, ...data },
        update: data,
      });
      await prisma.cloudPlanMapping.upsert({
        where: { sku: term.sku },
        create: {
          sku: term.sku,
          family: "VPS",
          enabled: true,
          planCode,
          datacenter: CLOUDOPS_PILOT_DATACENTER,
          durationMonths: term.months,
          osImages: [...CLOUDOPS_PILOT_OS],
        },
        update: {
          family: "VPS",
          enabled: true,
          planCode,
          datacenter: CLOUDOPS_PILOT_DATACENTER,
          durationMonths: term.months,
          osImages: [...CLOUDOPS_PILOT_OS],
        },
      });
    }
  }

  const sellable = new Set<string>(CLOUDOPS_PILOT_SKUS);
  const retired = await prisma.productVariant.updateMany({
    where: {
      productId: product.id,
      sku: { notIn: [...sellable] },
      active: true,
    },
    data: { active: false },
  });

  console.log(
    JSON.stringify({
      slug: SLUG,
      productId: product.id,
      plans: PLANS.map((plan) => plan.key),
      skus: [...sellable],
      deactivated: retired.count,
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

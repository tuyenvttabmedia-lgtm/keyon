/**
 * Phase 1 pilot catalog for VPS Linux.
 * One OVHcloud plan: VPS-2 2027, datacenter Mumbai, terms 1 / 6 / 12 months.
 * Sell prices are fixed from the 2026-12-24 Vietcombank USD sell rate 26150.
 * Old Basic / Standard / Business / Pro variants are deactivated, not deleted.
 *
 * npx tsx scripts/update-vps-linux-pilot-catalog.ts
 */
import { prisma } from "../src/lib/db";
import {
  CLOUDOPS_PILOT_DATACENTER_LABEL,
  CLOUDOPS_PILOT_PLAN_CODE,
} from "../src/lib/cloudops-pilot";

const SLUG = "cloud-server";

const TERMS = [
  {
    sku: "KYN-CS-VPS2-1M",
    licenseTerm: "1_MONTH",
    label: "1 tháng",
    priceVnd: 454_000,
    costVnd: 274_575,
  },
  {
    sku: "KYN-CS-VPS2-6M",
    licenseTerm: "6_MONTHS",
    label: "6 tháng",
    priceVnd: 2_583_000,
    costVnd: 1_565_483,
  },
  {
    sku: "KYN-CS-VPS2-1Y",
    licenseTerm: "1_YEAR",
    label: "12 tháng",
    priceVnd: 4_622_000,
    costVnd: 2_800_665,
  },
] as const;

const PLAN_SPECS = [
  { label: "vCPU", value: "4 vCPU" },
  { label: "RAM", value: "8 GB" },
  { label: "Storage", value: "75 GB" },
  { label: "Băng thông", value: "1 Gbps" },
  { label: "Datacenter", value: CLOUDOPS_PILOT_DATACENTER_LABEL },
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

const DESCRIPTION = `
<p>VPS Linux là máy ảo Linux, ảo hóa KVM. Khách tự quản trị hệ điều hành, package, web server, database, ứng dụng, firewall và cấu hình máy. Gói này không phải Managed VPS và không gồm quản trị hệ thống chuyên sâu.</p>
<p>Gói đang bán là VPS-2: 4 vCPU, 8 GB RAM, 75 GB NVMe, băng thông 1 Gbps, đặt tại Mumbai. Khách chọn hệ điều hành và thời hạn 1 tháng, 6 tháng hoặc 12 tháng. Giá trên trang là tổng tiền của thời hạn đó, đã bao gồm VAT. Mỗi đơn một máy.</p>
<h2>Điều kiện và lưu ý</h2>
<ul>
<li>Khách tự quản trị máy sau khi nhận thông tin truy cập.</li>
<li>Tại Mumbai, lưu lượng tốc độ cao là 1 TB mỗi tháng. Vượt mức này, băng thông còn 10 Mbps.</li>
<li>KEYON khởi tạo máy sau khi thanh toán được xác nhận. Thông tin truy cập chỉ giao khi máy đã sẵn sàng.</li>
</ul>
<p>Xem <a href="/products">sản phẩm</a>, <a href="/solutions">giải pháp</a> hoặc <a href="/contact/quote">gửi yêu cầu tư vấn cấu hình</a>.</p>
`.trim();

const USAGE_GUIDE = `
<h2>Đặt hàng</h2>
<p>Chọn thời hạn và hệ điều hành cho VPS Linux.</p>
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
    id: "chon-he-dieu-hanh",
    question: "Tôi chọn hệ điều hành lúc nào?",
    answer:
      "Chọn hệ điều hành trên trang sản phẩm trước khi đặt hàng. KEYON cài đúng hệ điều hành đã chọn khi khởi tạo máy.",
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
    product.variants.find((variant) => variant.sku === "KYN-CS-STANDARD-1M") ??
    product.variants[0];
  if (!template) throw new Error("No source variant to copy fulfillment fields");

  await prisma.product.update({
    where: { id: product.id },
    data: {
      name: "VPS Linux",
      shortDescription:
        "VPS Linux 4 vCPU, 8 GB RAM, 75 GB NVMe tại Mumbai. Chọn hệ điều hành và thời hạn 1, 6 hoặc 12 tháng.",
      description: DESCRIPTION,
      features: [
        "VPS Linux VPS-2|4 vCPU, 8 GB RAM, 75 GB NVMe",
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
        { label: "Datacenter", value: CLOUDOPS_PILOT_DATACENTER_LABEL },
        { label: "Quản trị", value: "Self-managed" },
      ],
      faqs: FAQS,
      usageGuideHtml: USAGE_GUIDE,
      seoTitle: "VPS Linux",
      seoDescription:
        "VPS Linux KVM, tự quản trị. 4 vCPU, 8 GB RAM, 75 GB NVMe tại Mumbai. Chọn hệ điều hành, thuê 1, 6 hoặc 12 tháng.",
      focusKeyword: "VPS Linux",
      seoKeywords: [
        "VPS Linux",
        "thuê VPS Linux",
        "VPS Linux 8GB",
        "VPS Mumbai",
        "VPS Linux NVMe",
      ],
      ogTitle: "VPS Linux",
      ogDescription:
        "VPS Linux 4 vCPU, 8 GB RAM, 75 GB NVMe tại Mumbai. Chọn hệ điều hành và thời hạn.",
    },
  });

  for (const term of TERMS) {
    const data = {
      name: `VPS Linux VPS-2 · ${term.label}`,
      licenseModel: template.licenseModel,
      fulfillmentStrategy: "MANUAL" as const,
      deliverableType: "ACCOUNT" as const,
      salesMotion: "SELF_SERVE" as const,
      priceVnd: term.priceVnd,
      costVnd: term.costVnd,
      compareAtPriceVnd: null,
      licenseTerm: term.licenseTerm,
      planSpecs: PLAN_SPECS,
      planSummary:
        "VPS Linux 4 vCPU, 8 GB RAM và 75 GB NVMe tại Mumbai. Khách chọn hệ điều hành khi đặt hàng.",
      planFit: "website, API, ứng dụng và máy chủ cần 4 vCPU cùng 8 GB RAM",
      upstreamProductRef: CLOUDOPS_PILOT_PLAN_CODE,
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
  }

  const pilotSkus = new Set(TERMS.map((term) => term.sku));
  const retired = await prisma.productVariant.updateMany({
    where: {
      productId: product.id,
      sku: { notIn: [...pilotSkus] },
      active: true,
    },
    data: { active: false },
  });

  console.log(
    JSON.stringify({
      slug: SLUG,
      productId: product.id,
      pilot: TERMS.map((term) => term.sku),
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

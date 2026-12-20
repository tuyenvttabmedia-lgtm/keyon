/**
 * Create or update Kaspersky Next EDR Foundations and EDR Optimum (Base Plus, 1 year).
 * Volume-priced: one variant per quantity band, per-node price incl. VAT.
 * Quantity bands are enforced by src/lib/variant-quantity-rules.ts (keep SKUs in sync).
 * Does not create a brand or a supplier. No cost is stored (supplier cost unknown).
 *
 * From web/:
 *   KEYON_ENV_FILE=/opt/keyon/.env.production npx tsx scripts/create-kaspersky-next-edr.ts [--dry]
 */
import { config } from "dotenv";

if (process.env.KEYON_ENV_FILE) {
  config({ path: process.env.KEYON_ENV_FILE });
}

const DRY = process.argv.includes("--dry");

const SLA =
  "Sau khi thanh toán, KEYON xác nhận đơn với nhà phân phối và gửi thông tin license qua email đặt hàng.";

type GalleryItem = {
  /** Official Kaspersky asset URL. */
  url: string;
  name: string;
  alt: string;
  crop?: { left: number; top: number; width: number; height: number };
  maxWidth: number;
};

const KL = "https://content.kaspersky-labs.com/fm/site-editor";

const GALLERY: Record<string, GalleryItem[]> = {
  "kaspersky-next-edr-foundations": [
    {
      url: `${KL}/3b/3b7c9054985dbe34273497bb93c5eaf0/processed/masthead-1024x674-q93.png`,
      name: "kaspersky-next-edr-foundations-main.webp",
      alt: "Kaspersky Next EDR Foundations",
      maxWidth: 1024,
    },
    {
      url: `${KL}/6e/6e145ac8ddc75ca4faf777be788caea5/processed/next-edr-foundations-q93.png`,
      name: "kaspersky-next-edr-foundations-console-rca.webp",
      alt: "Kaspersky Next EDR Foundations – Root Cause Analysis và Cloud security trên bảng điều khiển",
      crop: { left: 0, top: 0, width: 1914, height: 1150 },
      maxWidth: 1400,
    },
    {
      url: `${KL}/6e/6e145ac8ddc75ca4faf777be788caea5/processed/next-edr-foundations-q93.png`,
      name: "kaspersky-next-edr-foundations-console-protection.webp",
      alt: "Kaspersky Next EDR Foundations – Trạng thái bảo vệ thiết bị và lỗ hổng",
      crop: { left: 0, top: 1450, width: 1914, height: 1450 },
      maxWidth: 1400,
    },
  ],
  "kaspersky-next-edr-optimum": [
    {
      url: `${KL}/9d/9d3e0b723d1d26ec5c53c2100f407314/processed/kv-optimum-q93-r1920.png`,
      name: "kaspersky-next-edr-optimum-main.webp",
      alt: "Kaspersky Next EDR Optimum",
      maxWidth: 1200,
    },
    {
      url: `${KL}/b5/b593bda564381809918c785fe4c831b0/processed/next-edr-optimum-q93.png`,
      name: "kaspersky-next-edr-optimum-console-edr.webp",
      alt: "Kaspersky Next EDR Optimum – Endpoint Detection and Response trên bảng điều khiển",
      maxWidth: 1400,
    },
    {
      url: `${KL}/76/76f4956ce45421f0aba4022811ba6bbf/processed/imggps-tracking-alerts-q93-r1920.png`,
      name: "kaspersky-next-edr-optimum-alert-details.webp",
      alt: "Kaspersky Next EDR Optimum – Chi tiết cảnh báo và chuỗi hoạt động",
      maxWidth: 1400,
    },
  ],
};

type Band = { sku: string; min: number; max: number; priceVnd: number };

type ProductDef = {
  slug: string;
  name: string;
  tierLabel: string;
  shortDescription: string;
  lead: string;
  features: string[];
  bands: Band[];
  seoTitle: string;
  seoDescription: string;
  focusKeyword: string;
  keywords: string[];
};

const PRODUCTS: ProductDef[] = [
  {
    slug: "kaspersky-next-edr-foundations",
    name: "Kaspersky Next EDR Foundations",
    tierLabel: "Foundations",
    shortDescription:
      "Giải pháp bảo mật endpoint cho doanh nghiệp trong dòng Kaspersky Next. License Base Plus 1 năm, giá theo bậc số lượng, đặt từ 5 endpoint.",
    lead: "Kaspersky Next EDR Foundations là gói khởi đầu của dòng Kaspersky Next EDR dành cho doanh nghiệp, bảo vệ các endpoint (máy trạm, laptop, máy chủ) của tổ chức.",
    features: [
      "Dòng Kaspersky Next dành cho doanh nghiệp",
      "License Base Plus, thời hạn 1 năm",
      "Giá theo bậc số lượng, đặt từ 5 endpoint",
      "Giá đã bao gồm VAT",
      "KEYON tư vấn và gửi thông tin license qua email",
    ],
    bands: [
      { sku: "KNEDR-FND-BP-5-24-1Y", min: 5, max: 24, priceVnd: 1_550_000 },
      { sku: "KNEDR-FND-BP-25-49-1Y", min: 25, max: 49, priceVnd: 1_450_000 },
      { sku: "KNEDR-FND-BP-50-99-1Y", min: 50, max: 99, priceVnd: 1_300_000 },
      { sku: "KNEDR-FND-BP-100-199-1Y", min: 100, max: 199, priceVnd: 1_180_000 },
    ],
    seoTitle: "Kaspersky Next EDR Foundations – License Base Plus 1 Năm",
    seoDescription:
      "Kaspersky Next EDR Foundations Base Plus 1 năm cho doanh nghiệp. Giá theo bậc số lượng từ 5 endpoint, đã gồm VAT. KEYON gửi license qua email.",
    focusKeyword: "Kaspersky Next EDR Foundations",
    keywords: [
      "Kaspersky Next EDR Foundations",
      "Kaspersky EDR",
      "bảo mật endpoint doanh nghiệp",
      "Kaspersky Next",
      "license Kaspersky doanh nghiệp",
    ],
  },
  {
    slug: "kaspersky-next-edr-optimum",
    name: "Kaspersky Next EDR Optimum",
    tierLabel: "Optimum",
    shortDescription:
      "Gói bậc cao hơn Foundations trong dòng Kaspersky Next EDR cho doanh nghiệp. License Base Plus 1 năm, giá theo bậc số lượng, đặt từ 5 endpoint.",
    lead: "Kaspersky Next EDR Optimum là gói bậc cao hơn Foundations trong dòng Kaspersky Next EDR, dành cho doanh nghiệp cần mở rộng khả năng phát hiện và phản ứng trên endpoint.",
    features: [
      "Bậc cao hơn Foundations trong dòng Kaspersky Next EDR",
      "License Base Plus, thời hạn 1 năm",
      "Giá theo bậc số lượng, đặt từ 5 endpoint",
      "Giá đã bao gồm VAT",
      "KEYON tư vấn và gửi thông tin license qua email",
    ],
    bands: [
      { sku: "KNEDR-OPT-BP-5-24-1Y", min: 5, max: 24, priceVnd: 2_430_000 },
      { sku: "KNEDR-OPT-BP-25-49-1Y", min: 25, max: 49, priceVnd: 2_200_000 },
      { sku: "KNEDR-OPT-BP-50-99-1Y", min: 50, max: 99, priceVnd: 1_940_000 },
      { sku: "KNEDR-OPT-BP-100-199-1Y", min: 100, max: 199, priceVnd: 1_750_000 },
    ],
    seoTitle: "Kaspersky Next EDR Optimum – License Base Plus 1 Năm",
    seoDescription:
      "Kaspersky Next EDR Optimum Base Plus 1 năm cho doanh nghiệp. Giá theo bậc số lượng từ 5 endpoint, đã gồm VAT. KEYON gửi license qua email.",
    focusKeyword: "Kaspersky Next EDR Optimum",
    keywords: [
      "Kaspersky Next EDR Optimum",
      "Kaspersky EDR",
      "bảo mật endpoint doanh nghiệp",
      "Kaspersky Next",
      "license Kaspersky doanh nghiệp",
    ],
  },
];

const vnd = (n: number) => n.toLocaleString("vi-VN");

function descriptionHtml(p: ProductDef): string {
  const rows = p.bands
    .map(
      (b) =>
        `<tr><td>${b.min}–${b.max} endpoint</td><td>${vnd(b.priceVnd)} ₫</td></tr>`,
    )
    .join("");
  return [
    `<h2>${p.name} – Bảo mật endpoint cho doanh nghiệp</h2>`,
    `<p>${p.lead}</p>`,
    `<p>Danh sách tính năng chi tiết của từng gói theo tài liệu chính thức của Kaspersky. Cần đối chiếu với hệ thống đang dùng, hãy liên hệ KEYON để được tư vấn trước khi đặt hàng.</p>`,
    `<h2>Gói bán tại KEYON</h2>`,
    `<p>KEYON bán license Base Plus, thời hạn 1 năm, tính theo số lượng endpoint. Đơn giá giảm dần theo bậc số lượng và đã bao gồm VAT.</p>`,
    `<table><thead><tr><th>Số lượng</th><th>Đơn giá mỗi endpoint / năm</th></tr></thead><tbody>${rows}</tbody></table>`,
    `<h2>Điều kiện đặt hàng</h2>`,
    `<ul><li>Số lượng đặt online từ 5 đến 199 endpoint mỗi đơn.</li><li>Từ 200 endpoint trở lên, dự án cần được đăng ký với nhà phân phối trước khi bán. Vui lòng gửi yêu cầu báo giá để KEYON xử lý.</li></ul>`,
    `<h2>Nhận license sau khi đặt hàng</h2>`,
    `<p>Sau khi thanh toán, KEYON xác nhận đơn với nhà phân phối và gửi thông tin license qua email đặt hàng. KEYON không cam kết một mốc thời gian cố định cho bước xác nhận này; cần gấp, hãy liên hệ KEYON kèm mã đơn.</p>`,
    `<h2>Vì sao nên mua ${p.name} tại KEYON?</h2>`,
    `<p>Trang sản phẩm ghi rõ bậc giá, số lượng tối thiểu và cách nhận license. KEYON tư vấn theo số endpoint thực tế và hỗ trợ bước kích hoạt sau khi license được giao.</p>`,
  ].join("\n");
}

const GUIDE_HTML = [
  `<h3>Bước 1: Nhận thông tin license</h3>`,
  `<p>Sau khi thanh toán được xác nhận, KEYON gửi thông tin license qua email đặt hàng.</p>`,
  `<h3>Bước 2: Triển khai theo tài liệu của Kaspersky</h3>`,
  `<p>Dùng thông tin license để kích hoạt và triển khai trên các endpoint theo hướng dẫn chính thức của Kaspersky.</p>`,
  `<h3>Bước 3: Kiểm tra trạng thái license</h3>`,
  `<p>Đối chiếu sản phẩm, thời hạn và số lượng endpoint trên hệ thống quản trị của bạn.</p>`,
  `<h3>Bước 4: Liên hệ KEYON khi cần hỗ trợ</h3>`,
  `<p>Nếu bước kích hoạt gặp lỗi, gửi mã đơn cho KEYON để được đối chiếu thông tin đã giao.</p>`,
].join("\n");

function faqs(p: ProductDef) {
  return [
    {
      id: "faq-1",
      question: `Đặt ${p.name} tối thiểu bao nhiêu endpoint?`,
      answer: "Tối thiểu 5 endpoint mỗi đơn.",
    },
    {
      id: "faq-2",
      question: "Giá thay đổi theo số lượng như thế nào?",
      answer: `Đơn giá giảm theo bậc: ${p.bands
        .map((b) => `${b.min}–${b.max} endpoint: ${vnd(b.priceVnd)} ₫`)
        .join("; ")}. Giá là đơn giá mỗi endpoint cho 1 năm.`,
    },
    {
      id: "faq-3",
      question: "Giá đã bao gồm VAT chưa?",
      answer: "Giá hiển thị đã bao gồm VAT.",
    },
    {
      id: "faq-4",
      question: "Có đặt từ 200 endpoint trở lên được không?",
      answer:
        "Từ 200 endpoint, dự án cần được đăng ký với nhà phân phối trước khi bán. Hãy gửi yêu cầu báo giá để KEYON xử lý.",
    },
    {
      id: "faq-5",
      question: "Sau khi thanh toán tôi nhận license bằng cách nào?",
      answer:
        "KEYON xác nhận đơn với nhà phân phối rồi gửi thông tin license qua email đặt hàng. Trang này không nêu một mốc giờ cố định.",
    },
    {
      id: "faq-6",
      question: "Thời hạn license là bao lâu?",
      answer: "Thời hạn license là 1 năm.",
    },
  ];
}

function specs(p: ProductDef) {
  const last = p.bands[p.bands.length - 1]!;
  return [
    { group: "general", label: "Thương hiệu", value: "Kaspersky" },
    { group: "general", label: "Sản phẩm", value: p.name },
    { group: "general", label: "Loại license", value: "Base Plus" },
    { group: "general", label: "Loại bản quyền", value: "Subscription" },
    { group: "general", label: "Thời hạn", value: "1 năm" },
    { group: "general", label: "Đơn vị tính", value: "Endpoint" },
    { group: "general", label: "Số lượng đặt online", value: `${p.bands[0]!.min} – ${last.max} endpoint` },
    { group: "general", label: "Đối tượng", value: "Doanh nghiệp" },
    { group: "general", label: "Nhận license", value: "Gửi qua email đặt hàng" },
  ];
}

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is missing. Set KEYON_ENV_FILE on the server.");
  }
  const { prisma } = await import("../src/lib/db");
  const { sanitizeBlogHtml } = await import("../src/lib/sanitize-blog-html");
  const { quantityRuleForSku } = await import("../src/lib/variant-quantity-rules");

  const brand = await prisma.brand.findFirst({
    where: { OR: [{ slug: "kaspersky" }, { name: { equals: "Kaspersky", mode: "insensitive" } }] },
    select: { id: true },
  });
  if (!brand) throw new Error("Brand Kaspersky does not exist. Not creating one.");

  const report: unknown[] = [];

  const { uploadMedia } = await import("../src/server/media/service");
  const sharp = (await import("sharp")).default;

  async function ensureImage(item: GalleryItem): Promise<string> {
    const existing = await prisma.mediaAsset.findFirst({
      where: { originalName: item.name },
      orderBy: { createdAt: "desc" },
      select: { publicUrl: true },
    });
    if (existing?.publicUrl.startsWith("https://")) return existing.publicUrl;
    const res = await fetch(item.url, { headers: { "user-agent": "Mozilla/5.0" } });
    if (!res.ok) throw new Error(`Download failed ${res.status} ${item.url}`);
    let pipeline = sharp(Buffer.from(await res.arrayBuffer()));
    if (item.crop) pipeline = pipeline.extract(item.crop);
    const out = await pipeline
      .resize({ width: item.maxWidth, withoutEnlargement: true })
      .webp({ quality: 86 })
      .toBuffer();
    const uploaded = await uploadMedia({
      file: new File([new Uint8Array(out)], item.name, { type: "image/webp" }),
      purpose: "product",
      altText: item.alt,
      caption: item.alt,
    });
    if (!uploaded.publicUrl.startsWith("https://")) {
      throw new Error(`Media URL is not public: ${item.name}`);
    }
    return uploaded.publicUrl;
  }

  for (const p of PRODUCTS) {
    for (const b of p.bands) {
      const rule = quantityRuleForSku(b.sku);
      if (rule.min !== b.min || rule.max !== b.max) {
        throw new Error(`Quantity rule mismatch for ${b.sku}: ${JSON.stringify(rule)}`);
      }
    }
    const description = sanitizeBlogHtml(descriptionHtml(p));
    const usageGuideHtml = sanitizeBlogHtml(GUIDE_HTML);
    for (const banned of ["chính hãng", "đại lý", "100%", "provisioning", "fulfillment", "SKU"]) {
      if (description.toLowerCase().includes(banned.toLowerCase())) {
        throw new Error(`Copy contains banned term: ${banned}`);
      }
    }

    const galleryUrls: string[] = [];
    if (!DRY) {
      for (const item of GALLERY[p.slug] ?? []) galleryUrls.push(await ensureImage(item));
    }

    const productData = {
      brandId: brand.id,
      name: p.name,
      slug: p.slug,
      description,
      shortDescription: p.shortDescription,
      categoryKey: "security",
      offeringProfile: "SOFTWARE",
      badgeLabel: null,
      galleryUrls,
      features: p.features,
      specs: specs(p),
      faqs: faqs(p),
      usageGuideHtml,
      seoTitle: p.seoTitle,
      seoDescription: p.seoDescription,
      focusKeyword: p.focusKeyword,
      seoKeywords: p.keywords,
      canonicalUrl: `https://keyon.vn/products/${p.slug}`,
      ogTitle: p.seoTitle,
      ogDescription: p.seoDescription,
      platforms: [] as string[],
      language: "multilingual",
      licenseChannelDefault: "SUBSCRIPTION",
      licenseTermDefault: "1_YEAR",
      seatsDefault: "Theo số lượng endpoint",
      activationMethodDefault: "PRODUCT_KEY",
      accountRequired: null,
      active: true,
    };

    const existing = await prisma.product.findUnique({
      where: { slug: p.slug },
      select: { id: true },
    });
    const skuRows = await prisma.productVariant.findMany({
      where: { sku: { in: p.bands.map((b) => b.sku) } },
      select: { id: true, sku: true, productId: true },
    });
    for (const row of skuRows) {
      if (!existing || row.productId !== existing.id) {
        throw new Error(`SKU ${row.sku} belongs to another product`);
      }
    }

    if (DRY) {
      report.push({ dry: true, slug: p.slug, exists: Boolean(existing), variants: p.bands.length });
      continue;
    }

    const product = existing
      ? await prisma.product.update({ where: { id: existing.id }, data: productData, select: { id: true } })
      : await prisma.product.create({ data: productData, select: { id: true } });

    for (const b of p.bands) {
      const current = skuRows.find((row) => row.sku === b.sku);
      const data = {
        name: `Base Plus ${b.min}–${b.max} endpoint – 1 năm`,
        licenseModel: "SUBSCRIPTION" as const,
        fulfillmentStrategy: "MANUAL" as const,
        deliverableType: "KEY" as const,
        salesMotion: "SELF_SERVE" as const,
        slaPromise: SLA,
        priceVnd: b.priceVnd,
        compareAtPriceVnd: null,
        licenseChannel: "SUBSCRIPTION",
        licenseTerm: "1_YEAR",
        seatsLabel: `${b.min}–${b.max} endpoint`,
        activationMethod: "PRODUCT_KEY",
        active: true,
      };
      if (current) {
        await prisma.productVariant.update({ where: { id: current.id }, data });
      } else {
        await prisma.productVariant.create({ data: { ...data, sku: b.sku, productId: product.id } });
      }
    }

    const check = await prisma.product.findUnique({
      where: { id: product.id },
      select: {
        slug: true,
        active: true,
        variants: { select: { sku: true, priceVnd: true, active: true }, orderBy: { priceVnd: "desc" } },
      },
    });
    report.push({ action: existing ? "updated" : "created", ...check });
  }

  console.log(JSON.stringify(report, null, 2));
  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

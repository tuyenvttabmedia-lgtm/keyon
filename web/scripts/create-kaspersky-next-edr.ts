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

import { EDR_CONTENT } from "./kaspersky-next-edr-content";

const DRY = process.argv.includes("--dry");

const SLA =
  "Sau khi thanh toán, KEYON xác nhận đơn với nhà phân phối và gửi thông tin license qua email đặt hàng.";

type GalleryItem = {
  /** Official Kaspersky asset URL. */
  url: string;
  name: string;
  alt: string;
  crop?: { left: number; top: number; width: number; height: number };
  /** Background used to flatten transparency and pad non-square sources to 1:1. */
  background: string;
  /** Output edge length in px (all gallery images are 1:1). */
  size: number;
};

const KL = "https://content.kaspersky-labs.com/fm/site-editor";
const PANEL_BG = "#f4f8fa";

const GALLERY: Record<string, GalleryItem[]> = {
  "kaspersky-next-edr-foundations": [
    {
      // Official Foundations masthead, square crop around the product mark.
      url: `${KL}/3b/3b7c9054985dbe34273497bb93c5eaf0/source/masthead-1024x674.png`,
      name: "kaspersky-next-edr-foundations-main-1x1.webp",
      alt: "Kaspersky Next EDR Foundations",
      crop: { left: 350, top: 0, width: 674, height: 674 },
      background: "#0b1f1c",
      size: 1024,
    },
    {
      url: `${KL}/6e/6e145ac8ddc75ca4faf777be788caea5/source/next-edr-foundations.png`,
      name: "kaspersky-next-edr-foundations-console-overview-1x1.webp",
      alt: "Kaspersky Next EDR Foundations ? Root Cause Analysis, Cloud security v? tr?ng th?i b?o v? tr?n b?ng ?i?u khi?n",
      crop: { left: 0, top: 0, width: 1914, height: 1914 },
      background: "#ffffff",
      size: 1600,
    },
    {
      url: `${KL}/6e/6e145ac8ddc75ca4faf777be788caea5/source/next-edr-foundations.png`,
      name: "kaspersky-next-edr-foundations-console-threats-1x1.webp",
      alt: "Kaspersky Next EDR Foundations ? M?i ?e d?a, l? h?ng, ng??i d?ng v? thi?t b?",
      crop: { left: 0, top: 1428, width: 1914, height: 1914 },
      background: "#ffffff",
      size: 1600,
    },
  ],
  "kaspersky-next-edr-optimum": [
    {
      url: `${KL}/9d/9d3e0b723d1d26ec5c53c2100f407314/processed/kv-optimum-q93-r1920.png`,
      name: "kaspersky-next-edr-optimum-main-1x1.webp",
      alt: "Kaspersky Next EDR Optimum",
      background: "#0b1f1c",
      size: 1600,
    },
    {
      url: `${KL}/76/76f4956ce45421f0aba4022811ba6bbf/source/imggps-tracking-alerts.png`,
      name: "kaspersky-next-edr-optimum-alert-details-1x1.webp",
      alt: "Kaspersky Next EDR Optimum ? Chi ti?t c?nh b?o v? chu?i ho?t ??ng",
      background: PANEL_BG,
      size: 1400,
    },
    {
      url: `${KL}/22/227912b5e9ea7265532f2c5bfd7e3a98/source/imggps-tracking-alerts-2.png`,
      name: "kaspersky-next-edr-optimum-ioc-scan-1x1.webp",
      alt: "Kaspersky Next EDR Optimum ? Qu?t IOC v? h?nh ??ng ph?n h?i",
      background: PANEL_BG,
      size: 1400,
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
  const content = EDR_CONTENT[p.slug];
  if (!content) throw new Error(`Missing long-form content for ${p.slug}`);
  const rows = p.bands
    .map(
      (b) =>
        `<tr><td>${b.min}–${b.max} endpoint</td><td>${vnd(b.priceVnd)} ₫</td></tr>`,
    )
    .join("");
  return [
    content.intro,
    ...content.sections,
    `<h2>Gói bán tại KEYON</h2>`,
    `<p>KEYON bán license Base Plus, thời hạn 1 năm, tính theo số lượng endpoint. Đơn giá giảm dần theo bậc số lượng và đã bao gồm VAT.</p>`,
    `<table><thead><tr><th>Số lượng</th><th>Đơn giá mỗi endpoint / năm</th></tr></thead><tbody>${rows}</tbody></table>`,
    `<h2>Điều kiện đặt hàng</h2>`,
    `<ul><li>Số lượng đặt online từ 5 đến 199 endpoint mỗi đơn.</li><li>Từ 200 endpoint trở lên, dự án cần được đăng ký với nhà phân phối trước khi bán. Vui lòng gửi yêu cầu báo giá để KEYON xử lý.</li></ul>`,
    `<h2>Nhận license sau khi đặt hàng</h2>`,
    `<p>Sau khi thanh toán, KEYON xác nhận đơn với nhà phân phối và gửi thông tin license qua email đặt hàng. KEYON không cam kết một mốc thời gian cố định cho bước xác nhận này; cần gấp, hãy liên hệ KEYON kèm mã đơn.</p>`,
    `<h2>Vì sao nên mua ${p.name} tại KEYON?</h2>`,
    `<p>Trang sản phẩm ghi rõ bậc giá, số lượng tối thiểu và cách nhận license. KEYON tư vấn theo số endpoint thực tế, đối chiếu phạm vi tính năng với nhu cầu của bạn và hỗ trợ bước kích hoạt sau khi license được giao.</p>`,
    `<p>Phạm vi tính năng phụ thuộc phiên bản, hệ điều hành và điều kiện license của Kaspersky. Nếu cần xác nhận một tính năng cụ thể trước khi đặt hàng, hãy <a href="/contact">liên hệ KEYON</a> hoặc <a href="/contact/quote?product=${p.slug}">gửi yêu cầu báo giá</a>.</p>`,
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
  const product = (EDR_CONTENT[p.slug]?.faqs ?? []).map((f, i) => ({ id: `faq-p${i + 1}`, ...f }));
  return [
    ...product,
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
    ...(EDR_CONTENT[p.slug]?.extraSpecs ?? []).map((row) => ({ group: "general", ...row })),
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

  /** Kaspersky CDN sets a short-lived cookie via 302 before serving the file. */
  async function fetchAsset(url: string): Promise<Buffer> {
    const jar = new Map<string, string>();
    let target = url;
    for (let i = 0; i < 6; i++) {
      const res = await fetch(target, {
        redirect: "manual",
        headers: {
          "user-agent": "Mozilla/5.0",
          cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; "),
        },
      });
      for (const c of res.headers.getSetCookie()) {
        const [pair] = c.split(";");
        const eq = pair.indexOf("=");
        jar.set(pair.slice(0, eq).trim(), pair.slice(eq + 1).trim());
      }
      if (res.status >= 300 && res.status < 400) {
        target = new URL(res.headers.get("location") ?? target, target).toString();
        continue;
      }
      if (!res.ok) throw new Error(`Download failed ${res.status} ${url}`);
      return Buffer.from(await res.arrayBuffer());
    }
    throw new Error(`Too many redirects ${url}`);
  }

  async function ensureImage(item: GalleryItem): Promise<string> {
    const existing = await prisma.mediaAsset.findFirst({
      where: { originalName: item.name },
      orderBy: { createdAt: "desc" },
      select: { publicUrl: true },
    });
    if (existing?.publicUrl.startsWith("https://")) return existing.publicUrl;
    let img = sharp(await fetchAsset(item.url)).flatten({ background: item.background });
    if (item.crop) img = img.extract(item.crop);
    const cropped = await img.png().toBuffer();
    const meta = await sharp(cropped).metadata();
    const edge = Math.max(meta.width ?? 0, meta.height ?? 0);
    const padX = edge - (meta.width ?? 0);
    const padY = edge - (meta.height ?? 0);
    const square = await sharp(cropped)
      .extend({
        left: Math.floor(padX / 2),
        right: Math.ceil(padX / 2),
        top: Math.floor(padY / 2),
        bottom: Math.ceil(padY / 2),
        background: item.background,
      })
      .resize({ width: item.size, height: item.size, withoutEnlargement: false, kernel: "lanczos3" })
      .webp({ quality: 88 })
      .toBuffer();
    const uploaded = await uploadMedia({
      file: new File([new Uint8Array(square)], item.name, { type: "image/webp" }),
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
      features: EDR_CONTENT[p.slug]?.features ?? p.features,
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

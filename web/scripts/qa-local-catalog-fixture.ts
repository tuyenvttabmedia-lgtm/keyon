/**
 * Local-only synthetic catalog fixture for Final Completion QA.
 * Structure mirrors the C0 production catalog snapshot (slugs, modes, prices).
 * Does not copy customer data, license keys, or production secrets.
 *
 * Run from web/: npx tsx --env-file=.env scripts/qa-local-catalog-fixture.ts
 */
import {
  DeliverableType,
  FulfillmentStrategy,
  LicenseModel,
  PrismaClient,
  SalesMotion,
  SupplierType,
} from "@prisma/client";

const prisma = new PrismaClient();

function assertLocalOnly() {
  const url = process.env.DATABASE_URL ?? "";
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_PROD_SEED !== "1") {
    throw new Error("Refusing to write catalog fixture in production.");
  }
  if (!/localhost|127\.0\.0\.1/.test(url)) {
    throw new Error("Fixture writes are limited to a local DATABASE_URL.");
  }
}

type VariantSpec = {
  sku: string;
  name: string;
  priceVnd: number;
  licenseModel: LicenseModel;
  fulfillmentStrategy: FulfillmentStrategy;
  deliverableType: DeliverableType;
  salesMotion: SalesMotion;
  licenseChannel?: string | null;
  licenseTerm?: string | null;
  seatsLabel?: string | null;
};

type ProductSpec = {
  brandSlug: string;
  name: string;
  slug: string;
  categoryKey: string;
  offeringProfile?: string | null;
  canonicalUrl?: string | null;
  shortDescription: string;
  variants: VariantSpec[];
};

async function main() {
  assertLocalOnly();

  const supplier = await prisma.supplier.upsert({
    where: { name: "KEYON Local Fixture" },
    update: { active: true },
    create: {
      name: "KEYON Local Fixture",
      supplierType: SupplierType.INTERNAL,
      notes: "Local QA fixture supplier. Not production stock.",
    },
  });

  const microsoft = await prisma.brand.upsert({
    where: { slug: "microsoft" },
    update: { active: true, supplierId: supplier.id },
    create: {
      name: "Microsoft",
      slug: "microsoft",
      featured: true,
      supplierId: supplier.id,
    },
  });
  const keyon = await prisma.brand.upsert({
    where: { slug: "keyon" },
    update: { active: true, supplierId: supplier.id },
    create: {
      name: "KEYON",
      slug: "keyon",
      supplierId: supplier.id,
    },
  });

  const brands = { microsoft: microsoft.id, keyon: keyon.id };

  const products: ProductSpec[] = [
    {
      brandSlug: "microsoft",
      name: "Windows 11 Pro",
      slug: "windows-11-pro",
      categoryKey: "windows",
      shortDescription: "License Windows 11 Pro bản quyền, dùng cho 1 thiết bị.",
      variants: [
        {
          sku: "WIN11-PRO-RET",
          name: "License Retail - 1 PC",
          priceVnd: 4_790_000,
          licenseModel: LicenseModel.PERPETUAL,
          fulfillmentStrategy: FulfillmentStrategy.MANUAL,
          deliverableType: DeliverableType.KEY,
          salesMotion: SalesMotion.SELF_SERVE,
          licenseChannel: "RETAIL",
          licenseTerm: "PERPETUAL",
          seatsLabel: "1 thiết bị",
        },
      ],
    },
    {
      brandSlug: "microsoft",
      name: "Windows 11 Home",
      slug: "windows-11-home",
      categoryKey: "windows",
      shortDescription: "License Windows 11 Home với hai kênh OEM và Retail.",
      variants: [
        {
          sku: "MS-W11-HOME-OEM",
          name: "OEM - 1 thiết bị",
          priceVnd: 2_490_000,
          licenseModel: LicenseModel.PERPETUAL,
          fulfillmentStrategy: FulfillmentStrategy.MANUAL,
          deliverableType: DeliverableType.KEY,
          salesMotion: SalesMotion.SELF_SERVE,
          licenseChannel: "OEM",
          licenseTerm: "PERPETUAL",
          seatsLabel: "1 thiết bị",
        },
        {
          sku: "MS-W11-HOME-RTL",
          name: "License Retail - 1 PC",
          priceVnd: 3_890_000,
          licenseModel: LicenseModel.PERPETUAL,
          fulfillmentStrategy: FulfillmentStrategy.MANUAL,
          deliverableType: DeliverableType.KEY,
          salesMotion: SalesMotion.SELF_SERVE,
          licenseChannel: "RETAIL",
          licenseTerm: "PERPETUAL",
          seatsLabel: "1 thiết bị",
        },
      ],
    },
    {
      brandSlug: "microsoft",
      name: "Office 2024 Home",
      slug: "office-2024-home",
      categoryKey: "office",
      canonicalUrl: "https://keyon.vn/products/office-home-2024",
      shortDescription: "Office Home 2024 mua một lần cho 1 PC hoặc 1 Mac.",
      variants: [
        {
          sku: "OFF2024-HOME",
          name: "License Retail - 1 PC",
          priceVnd: 3_399_000,
          licenseModel: LicenseModel.PERPETUAL,
          fulfillmentStrategy: FulfillmentStrategy.MANUAL,
          deliverableType: DeliverableType.KEY,
          salesMotion: SalesMotion.SELF_SERVE,
          licenseChannel: "RETAIL",
          licenseTerm: "PERPETUAL",
          seatsLabel: "1 PC hoặc 1 Mac",
        },
      ],
    },
    {
      brandSlug: "microsoft",
      name: "Microsoft 365 Personal",
      slug: "microsoft-365-personal",
      categoryKey: "office",
      shortDescription: "Gói Microsoft 365 Personal theo năm cho 1 người dùng.",
      variants: [
        {
          sku: "MS365-PERSONAL-1Y",
          name: "Microsoft 365 Personal - 1 Năm",
          priceVnd: 2_099_000,
          licenseModel: LicenseModel.SUBSCRIPTION,
          fulfillmentStrategy: FulfillmentStrategy.MANAGED_SUBSCRIPTION,
          deliverableType: DeliverableType.KEY,
          salesMotion: SalesMotion.SELF_SERVE,
          licenseChannel: "RETAIL",
          licenseTerm: "1_YEAR",
          seatsLabel: "1 người dùng",
        },
      ],
    },
    {
      brandSlug: "keyon",
      name: "VPS Linux",
      slug: "cloud-server",
      categoryKey: "cloud",
      offeringProfile: "INFRASTRUCTURE",
      shortDescription: "Máy chủ ảo Linux với các gói theo tháng.",
      variants: [
        {
          sku: "KYN-CS-BASIC-1M",
          name: "VPS Linux Basic · 1 tháng",
          priceVnd: 149_000,
          licenseModel: LicenseModel.SUBSCRIPTION,
          fulfillmentStrategy: FulfillmentStrategy.MANUAL,
          deliverableType: DeliverableType.ACCOUNT,
          salesMotion: SalesMotion.SELF_SERVE,
          licenseTerm: "1_MONTH",
        },
        {
          sku: "KYN-CS-STANDARD-1M",
          name: "VPS Linux Standard · 1 tháng",
          priceVnd: 299_000,
          licenseModel: LicenseModel.SUBSCRIPTION,
          fulfillmentStrategy: FulfillmentStrategy.MANUAL,
          deliverableType: DeliverableType.ACCOUNT,
          salesMotion: SalesMotion.SELF_SERVE,
          licenseTerm: "1_MONTH",
        },
        {
          sku: "KYN-CS-BASIC-3M",
          name: "VPS Linux Basic · 3 tháng",
          priceVnd: 429_000,
          licenseModel: LicenseModel.SUBSCRIPTION,
          fulfillmentStrategy: FulfillmentStrategy.MANUAL,
          deliverableType: DeliverableType.ACCOUNT,
          salesMotion: SalesMotion.SELF_SERVE,
          licenseTerm: "3_MONTHS",
        },
      ],
    },
  ];

  for (const spec of products) {
    const product = await prisma.product.upsert({
      where: { slug: spec.slug },
      update: {
        name: spec.name,
        brandId: brands[spec.brandSlug as keyof typeof brands],
        categoryKey: spec.categoryKey,
        offeringProfile: spec.offeringProfile ?? null,
        canonicalUrl: spec.canonicalUrl ?? null,
        shortDescription: spec.shortDescription,
        description: spec.shortDescription,
        active: true,
      },
      create: {
        name: spec.name,
        slug: spec.slug,
        brandId: brands[spec.brandSlug as keyof typeof brands],
        categoryKey: spec.categoryKey,
        offeringProfile: spec.offeringProfile ?? null,
        canonicalUrl: spec.canonicalUrl ?? null,
        shortDescription: spec.shortDescription,
        description: spec.shortDescription,
        active: true,
      },
    });

    for (const variant of spec.variants) {
      await prisma.productVariant.upsert({
        where: { sku: variant.sku },
        update: {
          productId: product.id,
          name: variant.name,
          priceVnd: variant.priceVnd,
          licenseModel: variant.licenseModel,
          fulfillmentStrategy: variant.fulfillmentStrategy,
          deliverableType: variant.deliverableType,
          salesMotion: variant.salesMotion,
          licenseChannel: variant.licenseChannel ?? null,
          licenseTerm: variant.licenseTerm ?? null,
          seatsLabel: variant.seatsLabel ?? null,
          supplierId: supplier.id,
          active: true,
        },
        create: {
          productId: product.id,
          sku: variant.sku,
          name: variant.name,
          priceVnd: variant.priceVnd,
          licenseModel: variant.licenseModel,
          fulfillmentStrategy: variant.fulfillmentStrategy,
          deliverableType: variant.deliverableType,
          salesMotion: variant.salesMotion,
          licenseChannel: variant.licenseChannel ?? null,
          licenseTerm: variant.licenseTerm ?? null,
          seatsLabel: variant.seatsLabel ?? null,
          supplierId: supplier.id,
          active: true,
        },
      });
    }
  }

  const count = await prisma.product.count({ where: { active: true } });
  console.log(
    JSON.stringify({
      fixture: "synthetic-c0-structure",
      activeProducts: count,
      slugs: products.map((p) => p.slug),
    }),
  );
}

main()
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

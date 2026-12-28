import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { readSession } from "@/lib/auth";
import {
  customerReceiveForProduct,
  deliveryPromiseLabel,
} from "@/storefront/lib/customer-labels";
import { PdpView } from "@/storefront/components/pdp/PdpView";
import { SecurityPdpView } from "@/storefront/components/pdp/security/SecurityPdpView";
import { WindowsPdpView } from "@/storefront/components/pdp/windows/WindowsPdpView";
import { OfficePdpView } from "@/storefront/components/pdp/office/OfficePdpView";
import { CreativePdpView } from "@/storefront/components/pdp/creative/CreativePdpView";
import { BackupPdpView } from "@/storefront/components/pdp/backup/BackupPdpView";
import { CloudPdpView } from "@/storefront/components/pdp/cloud/CloudPdpView";
import type { PdpProductData, PdpVariantOption } from "@/storefront/components/pdp/types";
import {
  buildSecurityEditionCompare,
  usesSecurityPdpTemplate,
} from "@/storefront/lib/security-pdp";
import {
  buildWindowsEditionCompare,
  usesWindowsPdpTemplate,
  windowsEditionFamily,
} from "@/storefront/lib/windows-pdp";
import {
  buildOfficeEditionCompare,
  usesOfficePdpTemplate,
} from "@/storefront/lib/office-pdp";
import {
  buildCreativeEditionCompare,
  usesCreativePdpTemplate,
} from "@/storefront/lib/creative-pdp";
import {
  backupStorefrontFaqs,
  backupTermLabel,
  buildBackupEditionCompare,
  usesBackupPdpTemplate,
} from "@/storefront/lib/backup-pdp";
import {
  buildCloudEditionCompare,
  cloudTermLabel,
  localizeCloudSpecRow,
  usesCloudPdpTemplate,
} from "@/storefront/lib/cloud-pdp";
import { cloudOpsSkuSellable, readCloudOpsOffer } from "@/server/cloudops/sellable";
import { resolveLicensePresentation } from "@/storefront/lib/license-catalog";
import {
  computeSocialRating,
  computeSocialReviews,
  computeSocialSold,
} from "@/storefront/lib/social-proof";
import type { ShopCategoryId, ShopProduct } from "@/storefront/components/shop/types";
import {
  CATEGORY_LABELS,
  discountPercent,
  inferCategory,
  inferMark,
} from "@/storefront/components/shop/shop-utils";
import {
  parseFaqRows,
  parseSpecRows,
  parseStringList,
  splitSpecsByGroup,
  PRODUCT_CATEGORY_KEYS,
} from "@/storefront/lib/product-cms";
import { parseSeoKeywords } from "@/storefront/lib/license-catalog";
import { parseOfferingProfile } from "@/storefront/lib/offering-profile";
import { resolvePdpMode } from "@/storefront/lib/pdp-mode";
import {
  infraCrossSellRank,
  mapProductsToShopCards,
  softwareCrossSellRank,
} from "@/storefront/lib/related-products";
import { variantAllowsCheckout, variantShowsQuoteCta } from "@/lib/variant-checkout";
import { volumeTiers } from "@/lib/variant-quantity-rules";
import {
  resolveWithGlobalFallback,
  toNextMetadata,
} from "@/server/seo/metadata";
import { loadSiteSettings } from "@/server/seo/settings";
import { buildProductJsonLd } from "@/server/seo/product-json-ld";
import {
  resolvePdpAvailability,
  type InstantInventoryEvidence,
} from "@/server/seo/pdp-availability";
import {
  buildBreadcrumbJsonLd,
  buildFaqPageJsonLd,
} from "@/server/seo/structured-data";
import { absoluteUrl, getSiteOrigin } from "@/server/seo/site-url";
import { resolveProductCanonicalUrl } from "@/server/seo/product-canonical";
import { InventoryReadModel } from "@/server/inventory-read-model";
import { isHtmlBody, stripHtml } from "@/server/cms/blog-utils";

/** Strip internal demo prefixes from customer-facing blurb. */
function cleanStorefrontBlurb(raw: string | null | undefined): string | undefined {
  const t = raw?.trim();
  if (!t) return undefined;
  const cleaned = t
    .replace(/^demo\s*ops\s*[·•\-–—:]?\s*/i, "")
    .trim();
  return cleaned || undefined;
}

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const [product, settings] = await Promise.all([
    prisma.product.findUnique({
      where: { slug },
      select: {
        name: true,
        active: true,
        seoTitle: true,
        seoDescription: true,
        shortDescription: true,
        description: true,
        ogImageUrl: true,
        ogTitle: true,
        ogDescription: true,
        canonicalUrl: true,
        focusKeyword: true,
        seoKeywords: true,
        galleryUrls: true,
      },
    }),
    loadSiteSettings(),
  ]);
  if (!product || !product.active) {
    return { title: "Sản phẩm" };
  }
  const gallery = parseStringList(product.galleryUrls);
  const keywords = parseSeoKeywords(product.seoKeywords);
  const path = `/products/${slug}`;
  const seo = resolveWithGlobalFallback(settings, {
    path,
    title: product.seoTitle?.trim() || product.name,
    description:
      product.seoDescription?.trim() ||
      product.shortDescription?.trim() ||
      product.description?.trim()?.slice(0, 160) ||
      undefined,
    ogImageUrl: product.ogImageUrl || gallery[0] || null,
  });
  const meta = toNextMetadata(seo);
  const ogTitle =
    product.ogTitle?.trim() || seo.title;
  const ogDescription =
    product.ogDescription?.trim() || seo.description;
  const canonical = resolveProductCanonicalUrl({
    slug,
    storedCanonical: product.canonicalUrl,
    fallbackCanonical: seo.canonical,
    origin: getSiteOrigin(),
  });

  return {
    ...meta,
    alternates: { canonical },
    keywords: [
      ...(product.focusKeyword?.trim()
        ? [product.focusKeyword.trim()]
        : []),
      ...keywords,
    ].filter(Boolean),
    openGraph: {
      ...meta.openGraph,
      title: ogTitle,
      description: ogDescription,
      url: canonical,
    },
    twitter: {
      ...meta.twitter,
      title: ogTitle,
      description: ogDescription,
    },
  };
}

export default async function ProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ variant?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  if (slug === "cloud-vps-viet-nam") redirect("/categories/cloud?dich-vu=linux&vi-tri=vn#cau-hinh");
  if (slug === "cloud-vps-windows-viet-nam") redirect("/categories/cloud?dich-vu=windows&vi-tri=vn#cau-hinh");

  const product = await prisma.product.findUnique({
    where: { slug },
    include: {
      brand: true,
      variants: { where: { active: true }, orderBy: { priceVnd: "asc" } },
    },
  });
  if (!product || !product.active) notFound();

  const variantsRaw = product.variants;
  if (!variantsRaw.length) notFound();

  const initial =
    variantsRaw.find((v) => v.id === sp.variant) ??
    (product.offeringProfile === "INFRASTRUCTURE"
      ? variantsRaw.find(
          (v) => /standard/i.test(v.name) && v.licenseTerm === "1_MONTH",
        ) ??
        variantsRaw.find((v) => /standard/i.test(v.name)) ??
        variantsRaw.find(
          (v) => /\bprofessional\b/i.test(v.name) && v.licenseTerm === "1_MONTH",
        ) ??
        variantsRaw.find((v) => /\bprofessional\b/i.test(v.name))
      : undefined) ??
    variantsRaw[0]!;

  const session = await readSession();
  const inferredCat = inferCategory(product.brand.name, product.name);
  const categoryId: ShopCategoryId =
    product.categoryKey &&
    (PRODUCT_CATEGORY_KEYS as readonly string[]).includes(product.categoryKey)
      ? (product.categoryKey as ShopCategoryId)
      : inferredCat;
  const mark = inferMark(categoryId, product.name);
  const categoryLabel = CATEGORY_LABELS[categoryId];

  const cmsGallery = parseStringList(product.galleryUrls);
  const cmsFeatures = parseStringList(product.features);
  const cmsSpecsAll = parseSpecRows(product.specs);
  const { general: cmsSpecs, system: cmsSystemSpecs } =
    splitSpecsByGroup(cmsSpecsAll);
  const cmsFaqs = usesBackupPdpTemplate(categoryId)
    ? backupStorefrontFaqs(parseFaqRows(product.faqs))
    : parseFaqRows(product.faqs);
  const cmsUsageGuideHtml = product.usageGuideHtml?.trim() ?? "";

  const cloudCategory = usesCloudPdpTemplate(categoryId);
  const cloudSellable = new Map<string, boolean>();
  if (cloudCategory) {
    await Promise.all(
      variantsRaw.map(async (variant) => {
        cloudSellable.set(variant.id, await cloudOpsSkuSellable(variant.sku));
      }),
    );
  }

  const instantAvailableBySku = new Map<string, number>();
  await Promise.all(
    variantsRaw
      .filter((variant) => variant.fulfillmentStrategy === "INSTANT")
      .map(async (variant) => {
        try {
          const inv = await InventoryReadModel.getBySku(variant.sku);
          instantAvailableBySku.set(variant.sku, inv.available);
        } catch {
          // UNKNOWN — checkout still refuses when the Instant pool is empty.
        }
      }),
  );

  const variants: PdpVariantOption[] = variantsRaw.map((v) => {
    const receive = customerReceiveForProduct(v.deliverableType, product.name);
    const compareAtPriceVnd =
      v.compareAtPriceVnd && v.compareAtPriceVnd > v.priceVnd
        ? v.compareAtPriceVnd
        : undefined;
    const canBuy = variantAllowsCheckout(v) && (!cloudCategory || cloudSellable.get(v.id) === true);
    return {
      id: v.id,
      sku: v.sku,
      name: v.name,
      priceVnd: v.priceVnd,
      compareAtPriceVnd,
      discountPercent: discountPercent(v.priceVnd, compareAtPriceVnd),
      deliveryLabel: deliveryPromiseLabel(v.fulfillmentStrategy),
      receiveLabel: receive.label,
      receiveKind: receive.kind,
      slaPromise: v.slaPromise,
      canBuy,
      fulfillmentInstant: v.fulfillmentStrategy === "INSTANT",
      instantAvailable:
        v.fulfillmentStrategy === "INSTANT"
          ? (instantAvailableBySku.get(v.sku) ?? null)
          : null,
      fulfillmentStrategy: v.fulfillmentStrategy,
      salesMotion: v.salesMotion,
      quoteRequired: variantShowsQuoteCta(v),
      licenseChannel: v.licenseChannel,
      licenseTerm: v.licenseTerm,
      seatsLabel: v.seatsLabel,
      regionCode: v.regionCode,
      activationMethod: v.activationMethod,
      planSpecs: parseSpecRows(v.planSpecs).map((row) =>
        cloudCategory ? localizeCloudSpecRow(row) : { label: row.label, value: row.value },
      ),
      planSummary: v.planSummary,
      planFit: v.planFit,
    };
  });

  const activeVariant = variants.find((v) => v.id === initial.id) ?? variants[0]!;
  const receive = customerReceiveForProduct(
    variantsRaw.find((v) => v.id === activeVariant.id)!.deliverableType,
    product.name,
  );

  const soldCount = computeSocialSold(product.slug);
  const reviewCount =
    soldCount != null
      ? computeSocialReviews(product.slug, soldCount)
      : null;
  const rating = computeSocialRating(product.slug);

  const curatedIds = parseStringList(product.relatedProductIds).slice(0, 8);
  let related: ShopProduct[] = [];

  if (curatedIds.length) {
    const curatedDb = await prisma.product.findMany({
      where: {
        id: { in: curatedIds },
        active: true,
        NOT: { id: product.id },
      },
      include: {
        brand: true,
        variants: {
          where: { active: true },
          orderBy: { priceVnd: "asc" },
          take: 1,
        },
      },
    });
    const byId = new Map(curatedDb.map((p) => [p.id, p]));
    const ordered = curatedIds
      .map((id) => byId.get(id))
      .filter((p): p is NonNullable<typeof p> => Boolean(p));
    related = mapProductsToShopCards(ordered).slice(0, 4);
  }

  if (product.offeringProfile === "INFRASTRUCTURE") {
    if (related.length < 4) {
      const excludeIds = [product.id, ...related.map((x) => x.id)];
      const pool = await prisma.product.findMany({
        where: { active: true, id: { notIn: excludeIds } },
        include: {
          brand: true,
          variants: {
            where: { active: true },
            orderBy: { priceVnd: "asc" },
            take: 1,
          },
        },
      });
      const hideWindowsLicense = /^(vps windows|dedicated server)\b/i.test(product.name);
      const ranked = pool
        .map((item) => ({
          item,
          rank: infraCrossSellRank(item.name, item.categoryKey),
        }))
        .filter((entry) => entry.rank < 99)
        .filter(
          (entry) =>
            !(hideWindowsLicense && /windows server/i.test(entry.item.name)),
        )
        .sort(
          (a, b) =>
            a.rank - b.rank || a.item.name.localeCompare(b.item.name, "vi"),
        );
      related = [
        ...related,
        ...mapProductsToShopCards(
          ranked.map((entry) => entry.item),
          related.length,
        ),
      ].slice(0, 4);
    }
  } else if (related.length < 4) {
    const excludeIds = [product.id, ...related.map((x) => x.id)];
    const pool = await prisma.product.findMany({
      where: { active: true, id: { notIn: excludeIds } },
      include: {
        brand: true,
        variants: {
          where: { active: true },
          orderBy: { priceVnd: "asc" },
          take: 1,
        },
      },
    });
    const source = {
      name: product.name,
      categoryKey: product.categoryKey,
      brand: product.brand.name,
    };
    const ranked = pool
      .map((item) => ({
        item,
        rank: softwareCrossSellRank(source, {
          name: item.name,
          categoryKey: item.categoryKey,
          brand: item.brand.name,
        }),
      }))
      .filter((entry) => entry.rank < 99)
      .sort(
        (a, b) =>
          a.rank - b.rank || a.item.name.localeCompare(b.item.name, "vi"),
      );
    related = [
      ...related,
      ...mapProductsToShopCards(
        ranked.map((entry) => entry.item),
        related.length,
      ),
    ].slice(0, 4);
  }

  if (usesSecurityPdpTemplate(categoryId)) {
    const securityPool = await prisma.product.findMany({
      where: {
        active: true,
        id: { not: product.id },
        OR: [{ categoryKey: "security" }, { categoryKey: null }],
      },
      include: {
        brand: true,
        variants: {
          where: { active: true },
          orderBy: { priceVnd: "asc" },
          take: 1,
        },
      },
    });
    const securityRelated = securityPool
      .filter((item) => {
        const cat =
          item.categoryKey &&
          (PRODUCT_CATEGORY_KEYS as readonly string[]).includes(item.categoryKey)
            ? item.categoryKey
            : inferCategory(item.brand.name, item.name);
        return cat === "security";
      })
      .sort((a, b) => {
        const brandRank = Number(b.brandId === product.brandId) - Number(a.brandId === product.brandId);
        return brandRank || a.name.localeCompare(b.name, "vi");
      });
    related = mapProductsToShopCards(securityRelated).slice(0, 4);
  }

  if (usesWindowsPdpTemplate(categoryId)) {
    const windowsPool = await prisma.product.findMany({
      where: {
        active: true,
        id: { not: product.id },
        OR: [{ categoryKey: "windows" }, { categoryKey: null }],
      },
      include: {
        brand: true,
        variants: {
          where: { active: true },
          orderBy: { priceVnd: "asc" },
          take: 1,
        },
      },
    });
    const windowsRelated = windowsPool
      .filter((item) => {
        const cat =
          item.categoryKey &&
          (PRODUCT_CATEGORY_KEYS as readonly string[]).includes(item.categoryKey)
            ? item.categoryKey
            : inferCategory(item.brand.name, item.name);
        return cat === "windows";
      })
      .sort((a, b) => a.name.localeCompare(b.name, "vi"));
    const windowsCards = mapProductsToShopCards(windowsRelated);
    if (windowsCards.length) related = windowsCards.slice(0, 4);
  }

  if (usesOfficePdpTemplate(categoryId)) {
    const officePool = await prisma.product.findMany({
      where: {
        active: true,
        id: { not: product.id },
        OR: [{ categoryKey: "office" }, { categoryKey: null }],
      },
      include: {
        brand: true,
        variants: {
          where: { active: true },
          orderBy: { priceVnd: "asc" },
          take: 1,
        },
      },
    });
    const officeRelated = officePool
      .filter((item) => {
        const cat =
          item.categoryKey &&
          (PRODUCT_CATEGORY_KEYS as readonly string[]).includes(item.categoryKey)
            ? item.categoryKey
            : inferCategory(item.brand.name, item.name);
        return cat === "office";
      })
      .sort((a, b) => a.name.localeCompare(b.name, "vi"));
    related = mapProductsToShopCards(officeRelated).slice(0, 4);
  }

  if (usesCreativePdpTemplate(categoryId)) {
    const creativePool = await prisma.product.findMany({
      where: {
        active: true,
        id: { not: product.id },
        OR: [{ categoryKey: categoryId }, { categoryKey: null }],
      },
      include: {
        brand: true,
        variants: {
          where: { active: true },
          orderBy: { priceVnd: "asc" },
          take: 1,
        },
      },
    });
    const creativeRelated = creativePool
      .filter((item) => {
        const cat =
          item.categoryKey &&
          (PRODUCT_CATEGORY_KEYS as readonly string[]).includes(item.categoryKey)
            ? item.categoryKey
            : inferCategory(item.brand.name, item.name);
        return cat === categoryId;
      })
      .sort((a, b) => a.name.localeCompare(b.name, "vi"));
    related = mapProductsToShopCards(creativeRelated).slice(0, 4);
  }

  if (usesBackupPdpTemplate(categoryId)) {
    const backupPool = await prisma.product.findMany({
      where: {
        active: true,
        id: { not: product.id },
        OR: [{ categoryKey: "backup" }, { categoryKey: null }],
      },
      include: {
        brand: true,
        variants: {
          where: { active: true },
          orderBy: { priceVnd: "asc" },
          take: 1,
        },
      },
    });
    const backupRelated = backupPool
      .filter((item) => {
        const cat =
          item.categoryKey &&
          (PRODUCT_CATEGORY_KEYS as readonly string[]).includes(item.categoryKey)
            ? item.categoryKey
            : inferCategory(item.brand.name, item.name);
        return cat === "backup";
      })
      .sort((a, b) => a.name.localeCompare(b.name, "vi"));
    related = mapProductsToShopCards(backupRelated).slice(0, 4);
  }

  if (usesCloudPdpTemplate(categoryId)) {
    const cloudPool = await prisma.product.findMany({
      where: {
        active: true,
        id: { not: product.id },
        OR: [{ categoryKey: categoryId }, { categoryKey: null }],
      },
      include: {
        brand: true,
        variants: {
          where: { active: true },
          orderBy: { priceVnd: "asc" },
          take: 1,
        },
      },
    });
    const cloudRelated = cloudPool
      .filter((item) => {
        const cat =
          item.categoryKey &&
          (PRODUCT_CATEGORY_KEYS as readonly string[]).includes(item.categoryKey)
            ? item.categoryKey
            : inferCategory(item.brand.name, item.name);
        return cat === categoryId && item.categoryKey === categoryId;
      })
      .sort((a, b) => a.name.localeCompare(b.name, "vi"));
    related = mapProductsToShopCards(cloudRelated).slice(0, 4);
  }

  const offeringProfile = parseOfferingProfile(product.offeringProfile);
  const initialDbVariant = variantsRaw.find((v) => v.id === activeVariant.id)!;
  const pdpMode = resolvePdpMode({
    offeringProfile: product.offeringProfile,
    salesMotion: initialDbVariant.salesMotion,
    fulfillmentStrategy: initialDbVariant.fulfillmentStrategy,
  });

  const data: PdpProductData = {
    slug: product.slug,
    name: product.name,
    // E2: no invented description/feature placeholders — omit when CMS empty.
    description: product.description?.trim() || "",
    shortDescription: cleanStorefrontBlurb(product.shortDescription),
    brandName: product.brand.name,
    categoryId,
    categoryLabel,
    rating,
    reviewCount,
    soldCount,
    mark,
    galleryUrls: cmsGallery,
    imageUrl: cmsGallery[0] ?? null,
    variants,
    initialVariantId: activeVariant.id,
    features: cmsFeatures,
    // Specs: prefer CMS; otherwise only persisted identity facts (brand / variant / receive).
    specs: cmsSpecs.length
      ? cloudCategory
        ? cmsSpecs.map((row) => localizeCloudSpecRow(row))
        : cmsSpecs
      : [
          { label: "Thương hiệu", value: product.brand.name },
          { label: "Gói", value: activeVariant.name },
          {
            label: "Loại nhận",
            value: receive.label,
          },
        ],
    systemSpecs: cmsSystemSpecs,
    licenseDefaults: {
      licenseChannelDefault: product.licenseChannelDefault,
      licenseTermDefault: product.licenseTermDefault,
      seatsDefault: product.seatsDefault,
      activationMethodDefault: product.activationMethodDefault,
      platforms: product.platforms,
      language: product.language,
      transferPolicy: product.transferPolicy,
      upgradePolicy: product.upgradePolicy,
      accountRequired: product.accountRequired,
    },
    usageGuideHtml: cmsUsageGuideHtml,
    offeringProfile,
    pdpMode,
    faqs: cmsFaqs,
    related,
    defaultEmail: session?.email ?? "",
    loggedIn: Boolean(session),
  };

  // Volume-priced business products compare by quantity band, not by consumer edition.
  if (usesSecurityPdpTemplate(categoryId) && volumeTiers(variants).length === 0) {
    const editionPool = await prisma.product.findMany({
      where: {
        active: true,
        brandId: product.brandId,
        OR: [{ categoryKey: "security" }, { categoryKey: null }],
      },
      include: {
        brand: true,
        variants: {
          where: { active: true },
          orderBy: { priceVnd: "asc" },
          take: 1,
        },
      },
      orderBy: { name: "asc" },
    });
    const editions = editionPool
      .filter((item) => {
        const cat =
          item.categoryKey &&
          (PRODUCT_CATEGORY_KEYS as readonly string[]).includes(item.categoryKey)
            ? item.categoryKey
            : inferCategory(item.brand.name, item.name);
        return cat === "security" && item.variants[0];
      })
      .map((item) => {
        const cheapest = item.variants[0]!;
        const presented = resolveLicensePresentation({
          product: {
            licenseChannelDefault: item.licenseChannelDefault,
            licenseTermDefault: item.licenseTermDefault,
            seatsDefault: item.seatsDefault,
            activationMethodDefault: item.activationMethodDefault,
            platforms: item.platforms,
            language: item.language,
            transferPolicy: item.transferPolicy,
            upgradePolicy: item.upgradePolicy,
            accountRequired: item.accountRequired,
          },
          variant: {
            licenseChannel: cheapest.licenseChannel,
            licenseTerm: cheapest.licenseTerm,
            seatsLabel: cheapest.seatsLabel,
            regionCode: cheapest.regionCode,
            activationMethod: cheapest.activationMethod,
          },
        });
        const specs = splitSpecsByGroup(parseSpecRows(item.specs)).general.map((row) => ({
          label: row.label,
          value: row.value,
        }));
        return {
          slug: item.slug,
          name: item.name,
          features: parseStringList(item.features),
          specs,
          priceFromVnd: cheapest.priceVnd,
          termLabel: presented.termLabel,
          seatsLabel: presented.seats,
          platformsLabel: presented.platformLabels.length
            ? presented.platformLabels.join(", ")
            : null,
        };
      });
    data.securityCompare = buildSecurityEditionCompare(product.slug, editions);
  }

  if (usesWindowsPdpTemplate(categoryId)) {
    const editionPool = await prisma.product.findMany({
      where: {
        active: true,
        OR: [{ categoryKey: "windows" }, { categoryKey: null }],
      },
      include: {
        brand: true,
        variants: {
          where: { active: true },
          orderBy: { priceVnd: "asc" },
          take: 1,
        },
      },
      orderBy: { name: "asc" },
    });
    const family = windowsEditionFamily(product.name);
    const editions = editionPool
      .filter((item) => {
        const cat =
          item.categoryKey &&
          (PRODUCT_CATEGORY_KEYS as readonly string[]).includes(item.categoryKey)
            ? item.categoryKey
            : inferCategory(item.brand.name, item.name);
        return (
          cat === "windows" &&
          item.variants[0] &&
          windowsEditionFamily(item.name) === family
        );
      })
      .map((item) => {
        const cheapest = item.variants[0]!;
        const presented = resolveLicensePresentation({
          product: {
            licenseChannelDefault: item.licenseChannelDefault,
            licenseTermDefault: item.licenseTermDefault,
            seatsDefault: item.seatsDefault,
            activationMethodDefault: item.activationMethodDefault,
            platforms: item.platforms,
            language: item.language,
            transferPolicy: item.transferPolicy,
            upgradePolicy: item.upgradePolicy,
            accountRequired: item.accountRequired,
          },
          variant: {
            licenseChannel: cheapest.licenseChannel,
            licenseTerm: cheapest.licenseTerm,
            seatsLabel: cheapest.seatsLabel,
            regionCode: cheapest.regionCode,
            activationMethod: cheapest.activationMethod,
          },
        });
        const specs = splitSpecsByGroup(parseSpecRows(item.specs)).general.map((row) => ({
          label: row.label,
          value: row.value,
        }));
        return {
          slug: item.slug,
          name: item.name,
          features: parseStringList(item.features),
          specs,
          priceFromVnd: cheapest.priceVnd,
          termLabel: presented.termLabel,
          seatsLabel: presented.seats,
          platformsLabel: presented.platformLabels.length
            ? presented.platformLabels.join(", ")
            : null,
        };
      });
    data.windowsCompare = buildWindowsEditionCompare(product.slug, editions);
  }

  if (usesOfficePdpTemplate(categoryId)) {
    const editionPool = await prisma.product.findMany({
      where: {
        active: true,
        OR: [{ categoryKey: "office" }, { categoryKey: null }],
      },
      include: {
        brand: true,
        variants: {
          where: { active: true },
          orderBy: { priceVnd: "asc" },
          take: 1,
        },
      },
      orderBy: { name: "asc" },
    });
    const editions = editionPool
      .filter((item) => {
        const cat =
          item.categoryKey &&
          (PRODUCT_CATEGORY_KEYS as readonly string[]).includes(item.categoryKey)
            ? item.categoryKey
            : inferCategory(item.brand.name, item.name);
        return cat === "office" && item.variants[0];
      })
      .map((item) => {
        const cheapest = item.variants[0]!;
        const presented = resolveLicensePresentation({
          product: {
            licenseChannelDefault: item.licenseChannelDefault,
            licenseTermDefault: item.licenseTermDefault,
            seatsDefault: item.seatsDefault,
            activationMethodDefault: item.activationMethodDefault,
            platforms: item.platforms,
            language: item.language,
            transferPolicy: item.transferPolicy,
            upgradePolicy: item.upgradePolicy,
            accountRequired: item.accountRequired,
          },
          variant: {
            licenseChannel: cheapest.licenseChannel,
            licenseTerm: cheapest.licenseTerm,
            seatsLabel: cheapest.seatsLabel,
            regionCode: cheapest.regionCode,
            activationMethod: cheapest.activationMethod,
          },
        });
        const specs = splitSpecsByGroup(parseSpecRows(item.specs)).general.map((row) => ({
          label: row.label,
          value: row.value,
        }));
        const platformSpec = specs.find((row) => /^nền tảng$/i.test(row.label.trim()))?.value.trim();
        return {
          slug: item.slug,
          name: item.name,
          features: parseStringList(item.features),
          specs,
          priceFromVnd: cheapest.priceVnd,
          termLabel: presented.termLabel,
          seatsLabel: presented.seats,
          platformsLabel:
            platformSpec ||
            (presented.platformLabels.length ? presented.platformLabels.join(", ") : null),
        };
      });
    data.officeCompare = buildOfficeEditionCompare(product.slug, editions);
  }

  if (usesCreativePdpTemplate(categoryId)) {
    const editionPool = await prisma.product.findMany({
      where: {
        active: true,
        OR: [{ categoryKey: categoryId }, { categoryKey: null }],
      },
      include: {
        brand: true,
        variants: {
          where: { active: true },
          orderBy: { priceVnd: "asc" },
          take: 1,
        },
      },
      orderBy: { name: "asc" },
    });
    const editions = editionPool
      .filter((item) => {
        const cat =
          item.categoryKey &&
          (PRODUCT_CATEGORY_KEYS as readonly string[]).includes(item.categoryKey)
            ? item.categoryKey
            : inferCategory(item.brand.name, item.name);
        return cat === categoryId && item.variants[0];
      })
      .map((item) => {
        const cheapest = item.variants[0]!;
        const presented = resolveLicensePresentation({
          product: {
            licenseChannelDefault: item.licenseChannelDefault,
            licenseTermDefault: item.licenseTermDefault,
            seatsDefault: item.seatsDefault,
            activationMethodDefault: item.activationMethodDefault,
            platforms: item.platforms,
            language: item.language,
            transferPolicy: item.transferPolicy,
            upgradePolicy: item.upgradePolicy,
            accountRequired: item.accountRequired,
          },
          variant: {
            licenseChannel: cheapest.licenseChannel,
            licenseTerm: cheapest.licenseTerm,
            seatsLabel: cheapest.seatsLabel,
            regionCode: cheapest.regionCode,
            activationMethod: cheapest.activationMethod,
          },
        });
        const specs = splitSpecsByGroup(parseSpecRows(item.specs)).general.map((row) => ({
          label: row.label,
          value: row.value,
        }));
        const platformSpec = specs.find((row) => /^nền tảng$/i.test(row.label.trim()))?.value.trim();
        return {
          slug: item.slug,
          name: item.name,
          features: parseStringList(item.features),
          specs,
          priceFromVnd: cheapest.priceVnd,
          termLabel: presented.termLabel,
          seatsLabel: presented.seats,
          platformsLabel:
            platformSpec ||
            (presented.platformLabels.length ? presented.platformLabels.join(", ") : null),
        };
      });
    data.creativeCompare = buildCreativeEditionCompare(product.slug, editions);
  }

  if (usesBackupPdpTemplate(categoryId)) {
    const editionPool = await prisma.product.findMany({
      where: {
        active: true,
        OR: [{ categoryKey: "backup" }, { categoryKey: null }],
      },
      include: {
        brand: true,
        variants: {
          where: { active: true },
          orderBy: { priceVnd: "asc" },
          take: 1,
        },
      },
      orderBy: { name: "asc" },
    });
    const editions = editionPool
      .filter((item) => {
        const cat =
          item.categoryKey &&
          (PRODUCT_CATEGORY_KEYS as readonly string[]).includes(item.categoryKey)
            ? item.categoryKey
            : inferCategory(item.brand.name, item.name);
        return cat === "backup" && item.variants[0];
      })
      .map((item) => {
        const cheapest = item.variants[0]!;
        return {
          slug: item.slug,
          name: item.name,
          features: parseStringList(item.features),
          priceFromVnd: cheapest.priceVnd,
          termLabel: backupTermLabel(cheapest.licenseTerm),
          planFit: cheapest.planFit,
          planSpecs: parseSpecRows(cheapest.planSpecs).map((row) => ({
            label: row.label,
            value: row.value,
          })),
        };
      });
    data.backupCompare = buildBackupEditionCompare(product.slug, editions);
  }

  if (usesCloudPdpTemplate(categoryId)) {
    const editionPool = await prisma.product.findMany({
      where: {
        active: true,
        OR: [{ categoryKey: categoryId }, { categoryKey: null }],
      },
      include: {
        brand: true,
        variants: {
          where: { active: true },
          orderBy: { priceVnd: "asc" },
          take: 1,
        },
      },
      orderBy: { name: "asc" },
    });
    const editions = editionPool
      .filter((item) => {
        const cat =
          item.categoryKey &&
          (PRODUCT_CATEGORY_KEYS as readonly string[]).includes(item.categoryKey)
            ? item.categoryKey
            : inferCategory(item.brand.name, item.name);
        return cat === categoryId && item.categoryKey === categoryId && item.variants[0];
      })
      .map((item) => {
        const cheapest = item.variants[0]!;
        return {
          slug: item.slug,
          name: item.name,
          features: parseStringList(item.features),
          priceFromVnd: cheapest.priceVnd,
          termLabel: cloudTermLabel(cheapest.licenseTerm),
          planFit: cheapest.planFit,
          planSpecs: parseSpecRows(cheapest.planSpecs).map((row) => localizeCloudSpecRow(row)),
        };
      });
    data.cloudCompare = buildCloudEditionCompare(product.slug, editions);
    const offerSku = variantsRaw.find((variant) => variant.id === activeVariant.id)?.sku;
    const offer = await readCloudOpsOffer(offerSku);
    data.cloudOffer = offer
      ? {
          datacenter: offer.datacenter,
          datacenterLabel: offer.datacenterLabel,
          osImages: offer.osImages,
          regions: offer.regions,
          regionsLive: offer.regionsLive,
        }
      : null;
    if (offer?.regions.length) {
      data.cloudRegions = { regions: offer.regions, regionsLive: offer.regionsLive, consult: false };
    }
  }

  // E4 / OD9: availability from dedicated resolver — not canBuy alone.
  // Multi-variant: server Offer = initial/default selected variant only
  // (URL ?variant= or catalog default). Client plan switches do not rewrite JSON-LD.
  let instantInventory: InstantInventoryEvidence = "UNKNOWN";
  if (
    initialDbVariant.fulfillmentStrategy === "INSTANT" &&
    activeVariant.canBuy
  ) {
    try {
      const inv = await InventoryReadModel.getBySku(initialDbVariant.sku);
      instantInventory =
        inv.available <= 0 ? "VERIFIED_EMPTY" : "VERIFIED_IN_STOCK";
    } catch {
      instantInventory = "UNKNOWN";
    }
  }

  const availability = resolvePdpAvailability({
    productActive: product.active,
    canBuy: activeVariant.canBuy,
    quoteRequired: activeVariant.quoteRequired,
    fulfillmentStrategy: activeVariant.fulfillmentStrategy,
    priceVnd: activeVariant.priceVnd,
    instantInventory,
  });

  const jsonLd = buildProductJsonLd({
    name: product.name,
    description:
      product.seoDescription?.trim() ||
      product.shortDescription?.trim() ||
      (product.description?.trim()
        ? isHtmlBody(product.description)
          ? stripHtml(product.description).slice(0, 300)
          : product.description.trim().slice(0, 300)
        : undefined),
    brandName: product.brand.name,
    sku: initialDbVariant.sku,
    priceVnd: activeVariant.priceVnd,
    url: absoluteUrl(`/products/${product.slug}`),
    imageUrl: cmsGallery[0] ?? product.ogImageUrl ?? null,
    availability: availability.availability,
    emitOffer: availability.emitOffer,
  });

  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: "Trang chủ", path: "/" },
    { name: "Sản phẩm", path: "/products" },
    ...(categoryLabel
      ? [{ name: categoryLabel, path: `/categories/${categoryId}` }]
      : []),
    { name: product.name, path: `/products/${product.slug}` },
  ]);

  const faqLd = buildFaqPageJsonLd(
    cmsFaqs.map((f) => ({ question: f.question, answer: f.answer })),
  );

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
      />
      {faqLd ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }}
        />
      ) : null}
      {usesSecurityPdpTemplate(categoryId) ? (
        <SecurityPdpView data={data} />
      ) : usesWindowsPdpTemplate(categoryId) ? (
        <WindowsPdpView data={data} />
      ) : usesOfficePdpTemplate(categoryId) ? (
        <OfficePdpView data={data} />
      ) : usesCreativePdpTemplate(categoryId) ? (
        <CreativePdpView data={data} />
      ) : usesBackupPdpTemplate(categoryId) ? (
        <BackupPdpView data={data} />
      ) : usesCloudPdpTemplate(categoryId) ? (
        <CloudPdpView data={data} />
      ) : (
        <PdpView data={data} />
      )}
    </>
  );
}

import "server-only";

import { prisma } from "@/lib/db";
import {
  variantAllowsCheckout,
  variantShowsQuoteCta,
} from "@/lib/variant-checkout";
import {
  CATEGORY_LABELS,
  countByCategory,
  discountPercent,
  inferCategory,
  inferLicenseTypes,
  inferMark,
  shopPackageLabel,
} from "@/storefront/components/shop/shop-utils";
import type { ShopCategoryId, ShopProduct } from "@/storefront/components/shop/types";
import {
  customerReceiveForProduct,
  deliveryPromiseLabel,
} from "@/storefront/lib/customer-labels";
import {
  parseStringList,
  PRODUCT_CATEGORY_KEYS,
} from "@/storefront/lib/product-cms";
import { cloudOpsSkuSellable } from "@/server/cloudops/sellable";
import { isCloudOpsPilotSku } from "@/lib/cloudops-pilot";
import {
  buildShopSearchHaystack,
  resolveShopPlatforms,
} from "@/storefront/lib/shop-search";

/** Legacy query / path aliases → canonical category key. */
const LEGACY_CAT: Record<string, ShopCategoryId | "all"> = {
  all: "all",
  windows: "windows",
  office: "office",
  adobe: "adobe",
  design: "adobe",
  cloud: "cloud",
  security: "security",
  backup: "backup",
  autodesk: "autodesk",
  other: "other",
};

export function resolveCategorySlug(
  raw: string | undefined,
): ShopCategoryId | "all" {
  if (!raw) return "all";
  const key = raw.trim().toLowerCase();
  if (LEGACY_CAT[key]) return LEGACY_CAT[key]!;
  if ((PRODUCT_CATEGORY_KEYS as readonly string[]).includes(key)) {
    return key as ShopCategoryId;
  }
  return "all";
}

/** Canonical category URL (ADR-006 amended: `/categories/{slug}`). */
export function categoryHref(id: ShopCategoryId | "all"): string {
  if (id === "all") return "/products";
  return `/categories/${id}`;
}

export type ShopCatalogPayload = {
  products: ShopProduct[];
  categories: { id: ShopCategoryId; title: string; count: number }[];
};

export async function loadShopCatalog(): Promise<ShopCatalogPayload> {
  const products = await prisma.product.findMany({
    where: { active: true },
    include: {
      brand: true,
      variants: { where: { active: true }, orderBy: { priceVnd: "asc" } },
    },
    orderBy: { name: "asc" },
  });

  const items: ShopProduct[] = [];
  let index = 0;
  for (const p of products) {
    const variant = p.variants[0];
    if (!variant) continue;
    const receive = customerReceiveForProduct(variant.deliverableType, p.name);
    const action = deliveryPromiseLabel(variant.fulfillmentStrategy);
    const categoryId: ShopCategoryId =
      p.categoryKey &&
      (PRODUCT_CATEGORY_KEYS as readonly string[]).includes(p.categoryKey)
        ? (p.categoryKey as ShopCategoryId)
        : inferCategory(p.brand.name, p.name);
    const compareAtPriceVnd =
      variant.compareAtPriceVnd && variant.compareAtPriceVnd > variant.priceVnd
        ? variant.compareAtPriceVnd
        : undefined;
    const disc = discountPercent(variant.priceVnd, compareAtPriceVnd);
    const gallery = parseStringList(p.galleryUrls);
    const quoteOnly =
      p.variants.length > 0 &&
      p.variants.every((row) => variantShowsQuoteCta(row));
    let cloudBuyable = true;
    if (categoryId === "cloud") {
      const flags = await Promise.all(p.variants.map((row) => cloudOpsSkuSellable(row.sku)));
      cloudBuyable = flags.some(Boolean);
      if (!cloudBuyable && !p.variants.some((row) => isCloudOpsPilotSku(row.sku))) continue;
    }
    const ctaLabel =
      quoteOnly
        ? "Nhận báo giá"
        : categoryId === "cloud" && !cloudBuyable
          ? "Xem sản phẩm"
          : p.variants.length > 1 || !variantAllowsCheckout(variant)
            ? "Xem sản phẩm"
            : "Mua ngay";
    const packageName = shopPackageLabel({
      productName: p.name,
      variantName: variant.name,
      licenseChannel: variant.licenseChannel,
      licenseTerm: variant.licenseTerm,
      seatsLabel: variant.seatsLabel,
    });
    const skus = p.variants.map((row) => row.sku).filter(Boolean);
    // Phase C1: persisted platforms only — never invent when empty.
    const platforms = resolveShopPlatforms(p.platforms);
    items.push({
      id: p.id,
      brandName: p.brand.name,
      brandSlug: p.brand.slug,
      productName: p.name,
      packageName,
      slug: p.slug,
      skus,
      searchHaystack: buildShopSearchHaystack({
        productName: p.name,
        brandName: p.brand.name,
        packageName,
        slug: p.slug,
        skus,
      }),
      ctaLabel,
      priceVnd: variant.priceVnd,
      receiveLabel: receive.label,
      receiveKind: receive.kind,
      deliveryLabel: action,
      deliveryActionLabel: action,
      deliveryKind: variant.fulfillmentStrategy === "INSTANT" ? "instant" : "manual",
      href: `/products/${p.slug}`,
      rating: undefined,
      reviewCount: undefined,
      mark: inferMark(categoryId, p.name),
      categoryId,
      licenseTypes: inferLicenseTypes(variant.name, p.name),
      platforms,
      compareAtPriceVnd,
      discountPercent: disc,
      imageUrl: gallery[0],
      sortIndex: products.length - index,
    });
    index += 1;
  }

  const counts = countByCategory(items);
  const categories = (Object.keys(CATEGORY_LABELS) as ShopCategoryId[]).map(
    (id) => ({
      id,
      title: CATEGORY_LABELS[id],
      count: counts[id],
    }),
  );

  return { products: items, categories };
}

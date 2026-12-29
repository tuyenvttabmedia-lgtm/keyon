import "server-only";

import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { readSession } from "@/lib/auth";
import { variantAllowsCheckout, variantShowsQuoteCta } from "@/lib/variant-checkout";
import { cloudOpsOrderFamily, cloudOpsOrderPlanCode } from "@/lib/cloudops-order";
import { cloudOpsSkuSellable, readCloudOpsOffer } from "@/server/cloudops/sellable";
import {
  customerReceiveForProduct,
  deliveryPromiseLabel,
} from "@/storefront/lib/customer-labels";
import { parseSpecRows } from "@/storefront/lib/product-cms";
import { cloudPlanName, cloudTermMonths, localizeCloudSpecRow, usesCloudPdpTemplate } from "@/storefront/lib/cloud-pdp";
import { inferCategory } from "@/storefront/components/shop/shop-utils";
import { PRODUCT_CATEGORY_KEYS } from "@/storefront/lib/product-cms";
import type { ShopCategoryId } from "@/storefront/components/shop/types";
import type { PdpVariantOption } from "@/storefront/components/pdp/types";
import { cloudCategoryHrefForSlug, hostingCategoryHref, hostingLocationForSlug } from "@/lib/cloud-product-pages";

export type CloudConfigureData = {
  slug: string;
  name: string;
  categoryId: string;
  categoryLabel: string;
  planKey: string;
  planCode: string | null;
  variants: PdpVariantOption[];
  initialVariantId: string;
  defaultEmail: string;
  loggedIn: boolean;
  cloudOffer: {
    datacenter: string;
    datacenterLabel: string;
    osImages: string[];
    regions: Array<{ code: string; label: string; available: boolean }>;
    regionsLive: boolean;
  } | null;
  cloudRegions: {
    regions: Array<{ code: string; label: string; available: boolean }>;
    regionsLive: boolean;
  } | null;
  cloudFamily: "linux" | "windows" | "dedicated" | "hosting" | null;
  initialDomain: string;
  initialRegion: string;
};

export async function loadCloudConfigureData(
  slug: string,
  planRaw: string | undefined,
  variantRaw: string | undefined,
  domainRaw?: string,
  regionRaw?: string,
): Promise<CloudConfigureData> {
  const product = await prisma.product.findUnique({
    where: { slug },
    include: {
      brand: true,
      variants: { where: { active: true }, orderBy: { priceVnd: "asc" } },
    },
  });
  if (!product || !product.active || !product.variants.length) notFound();

  const inferred = inferCategory(product.brand.name, product.name);
  const categoryId: ShopCategoryId =
    product.categoryKey && (PRODUCT_CATEGORY_KEYS as readonly string[]).includes(product.categoryKey)
      ? (product.categoryKey as ShopCategoryId)
      : inferred;
  if (!usesCloudPdpTemplate(categoryId)) notFound();

  const planKey = (planRaw ?? "").trim();
  const planVariants = planKey
    ? product.variants.filter((row) => cloudPlanName(row.name).toLowerCase() === planKey.toLowerCase())
    : [];
  if (!planVariants.length) {
    redirect(categoryId === "hosting" ? hostingCategoryHref(hostingLocationForSlug(product.slug)) : cloudCategoryHrefForSlug(product.slug));
  }

  const cloudSellable = new Map<string, boolean>();
  await Promise.all(
    planVariants.map(async (variant) => {
      cloudSellable.set(variant.id, await cloudOpsSkuSellable(variant.sku));
    }),
  );

  const variants: PdpVariantOption[] = planVariants.map((variant) => {
    const receive = customerReceiveForProduct(variant.deliverableType, product.name);
    return {
      id: variant.id,
      sku: variant.sku,
      name: variant.name,
      priceVnd: variant.priceVnd,
      deliveryLabel: deliveryPromiseLabel(variant.fulfillmentStrategy),
      receiveLabel: receive.label,
      receiveKind: receive.kind,
      slaPromise: variant.slaPromise,
      canBuy: variantAllowsCheckout(variant) && cloudSellable.get(variant.id) === true,
      fulfillmentInstant: variant.fulfillmentStrategy === "INSTANT",
      fulfillmentStrategy: variant.fulfillmentStrategy,
      salesMotion: variant.salesMotion,
      quoteRequired: variantShowsQuoteCta(variant),
      licenseTerm: variant.licenseTerm,
      planSpecs: parseSpecRows(variant.planSpecs).map((row) => localizeCloudSpecRow(row)),
      planSummary: variant.planSummary,
      planFit: variant.planFit,
    };
  });

  const requested = variants.find((row) => row.id === variantRaw);
  const monthly = variants.find((row) => row.licenseTerm === "1_MONTH");
  const initial =
    requested ??
    monthly ??
    variants.slice().sort((a, b) => cloudTermMonths(a.licenseTerm) - cloudTermMonths(b.licenseTerm))[0]!;

  const session = await readSession();
  const offerSku = planVariants.find((row) => row.id === initial.id)?.sku;
  const cloudOffer = await readCloudOpsOffer(offerSku);
  const cloudFamily = cloudOpsOrderFamily(offerSku);

  return {
    slug: product.slug,
    name: product.name,
    categoryId,
    categoryLabel: categoryId === "hosting" ? "Hosting" : "VPS & Máy chủ",
    planKey: cloudPlanName(planVariants[0]!.name),
    planCode: cloudOpsOrderPlanCode(offerSku),
    variants,
    initialVariantId: initial.id,
    defaultEmail: session?.email ?? "",
    loggedIn: Boolean(session),
    cloudOffer: cloudOffer
      ? {
          datacenter: cloudOffer.datacenter,
          datacenterLabel: cloudOffer.datacenterLabel,
          osImages: cloudOffer.osImages,
          regions: cloudOffer.regions,
          regionsLive: cloudOffer.regionsLive,
        }
      : null,
    cloudRegions: null,
    cloudFamily,
    initialDomain: (domainRaw ?? "").trim(),
    initialRegion: (regionRaw ?? "").trim(),
  };
}

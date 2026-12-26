import "server-only";

import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { readSession } from "@/lib/auth";
import { variantAllowsCheckout, variantShowsQuoteCta } from "@/lib/variant-checkout";
import { cloudOpsPlanCodeForSku, isCloudOpsPilotSku } from "@/lib/cloudops-pilot";
import { cloudOpsSkuSellable, readCloudOpsPilotOffer } from "@/server/cloudops/sellable";
import { readDedicatedDatacenterRegions, readVpsDatacenterRegions } from "@/server/cloudops/regions";
import {
  customerReceiveForProduct,
  deliveryPromiseLabel,
} from "@/storefront/lib/customer-labels";
import { parseSpecRows } from "@/storefront/lib/product-cms";
import { cloudPlanName, cloudTermMonths, usesCloudPdpTemplate } from "@/storefront/lib/cloud-pdp";
import { inferCategory } from "@/storefront/components/shop/shop-utils";
import { PRODUCT_CATEGORY_KEYS } from "@/storefront/lib/product-cms";
import type { ShopCategoryId } from "@/storefront/components/shop/types";
import type { PdpVariantOption } from "@/storefront/components/pdp/types";

export type CloudConfigureData = {
  slug: string;
  name: string;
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
};

export async function loadCloudConfigureData(
  slug: string,
  planRaw: string | undefined,
  variantRaw: string | undefined,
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
  if (!planVariants.length) redirect(`/products/${product.slug}#goi`);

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
      planSpecs: parseSpecRows(variant.planSpecs).map((row) => ({
        label: row.label,
        value: row.value,
      })),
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
  const cloudOffer = isCloudOpsPilotSku(offerSku) ? await readCloudOpsPilotOffer(offerSku) : null;
  let cloudRegions: CloudConfigureData["cloudRegions"] = null;
  if (!cloudOffer) {
    const family = product.slug === "dedicated-server" ? "dedicated" : product.slug === "vps-windows" ? "windows" : "linux";
    const offer =
      family === "dedicated"
        ? await readDedicatedDatacenterRegions()
        : await readVpsDatacenterRegions({
            family: family === "windows" ? "windows" : "linux",
            osImage: family === "windows" ? undefined : "Ubuntu 24.04",
          });
    cloudRegions = { regions: offer.regions, regionsLive: offer.live };
  }

  return {
    slug: product.slug,
    name: product.name,
    categoryLabel: "VPS & Máy chủ",
    planKey: cloudPlanName(planVariants[0]!.name),
    planCode: cloudOpsPlanCodeForSku(offerSku),
    variants,
    initialVariantId: initial.id,
    defaultEmail: session?.email ?? "",
    loggedIn: Boolean(session),
    cloudOffer,
    cloudRegions,
  };
}

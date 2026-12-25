import { prisma } from "@/lib/db";
import { CLOUDOPS_PILOT_SKUS } from "@/lib/cloudops-pilot";
import { cloudTermLabel } from "@/storefront/lib/cloud-pdp";

export async function loadPortalBuyPlans() {
  const variants = await prisma.productVariant.findMany({
    where: { sku: { in: [...CLOUDOPS_PILOT_SKUS] }, active: true, product: { active: true } },
    orderBy: { priceVnd: "asc" },
    select: {
      sku: true,
      name: true,
      priceVnd: true,
      licenseTerm: true,
      planFit: true,
      product: { select: { slug: true, name: true } },
    },
  });
  return variants.map((variant) => ({
    sku: variant.sku,
    name: variant.product.name,
    termLabel: cloudTermLabel(variant.licenseTerm) || variant.licenseTerm || "Theo gói",
    priceVnd: variant.priceVnd,
    fit: variant.planFit?.trim() || "",
    hrefSlug: variant.product.slug,
  }));
}

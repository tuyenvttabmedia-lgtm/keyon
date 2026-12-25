import { prisma } from "@/lib/db";
import { CLOUDOPS_PILOT_SKUS } from "@/lib/cloudops-pilot";
import { cloudTermLabel } from "@/storefront/lib/cloud-pdp";
import { cloudServiceSpecs, portalPlanLabel } from "@/server/cloudops/portal-view";

export async function loadPortalBuyPlans() {
  const variants = await prisma.productVariant.findMany({
    where: { sku: { in: [...CLOUDOPS_PILOT_SKUS] }, active: true, product: { active: true } },
    orderBy: { priceVnd: "asc" },
    select: {
      id: true,
      sku: true,
      name: true,
      priceVnd: true,
      licenseTerm: true,
      planFit: true,
      planSpecs: true,
      product: { select: { slug: true, name: true } },
    },
  });
  return variants.map((variant) => {
    const specs = cloudServiceSpecs(variant.planSpecs);
    return {
      variantId: variant.id,
      sku: variant.sku,
      name: portalPlanLabel(variant.product.name, variant.name),
      termLabel: cloudTermLabel(variant.licenseTerm) || variant.licenseTerm || "Theo gói",
      priceVnd: variant.priceVnd,
      fit: variant.planFit?.trim() || "",
      hrefSlug: variant.product.slug,
      spec: [specs.cpu, specs.ram, specs.storage].filter(Boolean).join(" / "),
    };
  });
}

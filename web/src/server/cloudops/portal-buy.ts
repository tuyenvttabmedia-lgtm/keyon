import { prisma } from "@/lib/db";
import { cloudOpsLiveSkuIn } from "@/lib/cloudops-order";
import { cloudPlanName, cloudTermLabel } from "@/storefront/lib/cloud-pdp";
import { cloudServiceSpecs, portalPlanLabel } from "@/server/cloudops/portal-view";

export async function loadPortalBuyPlans() {
  const variants = await prisma.productVariant.findMany({
    where: { sku: cloudOpsLiveSkuIn(), active: true, product: { active: true } },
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
      planKey: cloudPlanName(variant.name),
      spec: [specs.cpu, specs.ram, specs.storage].filter(Boolean).join(" / "),
    };
  });
}

import { prisma } from "@/lib/db";
import { HOSTING_RENEW_SPEC, hostingRenewPriceFromSpecs } from "@/lib/hosting-price";
import { cloudPlanName, cloudTermLabel, hostingPlanRank } from "@/storefront/lib/cloud-pdp";
import { LICENSE_TERMS } from "@/storefront/lib/license-catalog";

export type HostingCatalogVariant = {
  id: string;
  sku: string;
  term: string;
  termLabel: string;
  priceVnd: number;
  renewPriceVnd: number | null;
  compareAtPriceVnd: number | null;
};

export type HostingCatalogPlan = {
  key: string;
  name: string;
  summary: string;
  fit: string;
  specs: { label: string; value: string }[];
  variants: HostingCatalogVariant[];
};

export type HostingCatalogProduct = {
  slug: string;
  name: string;
  plans: HostingCatalogPlan[];
};

function asSpecs(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const row = item as { label?: unknown; value?: unknown };
    if (typeof row.label !== "string" || typeof row.value !== "string") return [];
    const label = row.label.trim();
    const specValue = row.value.trim();
    if (!label || !specValue || label === HOSTING_RENEW_SPEC) return [];
    return [{ label, value: specValue }];
  });
}

function termRank(term: string) {
  const index = (LICENSE_TERMS as readonly string[]).indexOf(term);
  return index === -1 ? LICENSE_TERMS.length : index;
}

export async function loadHostingCatalog(): Promise<HostingCatalogProduct[]> {
  const products = await prisma.product.findMany({
    where: {
      active: true,
      OR: [
        { categoryKey: "hosting" },
        { slug: "web-hosting" },
      ],
      NOT: {
        OR: [
          { slug: { contains: "vps", mode: "insensitive" } },
          { name: { contains: "vps", mode: "insensitive" } },
        ],
      },
    },
    orderBy: { name: "asc" },
    select: {
      slug: true,
      name: true,
      variants: {
        where: { active: true, salesMotion: "SELF_SERVE" },
        orderBy: { priceVnd: "asc" },
        select: {
          id: true,
          sku: true,
          name: true,
          priceVnd: true,
          compareAtPriceVnd: true,
          licenseTerm: true,
          planSpecs: true,
          planSummary: true,
          planFit: true,
        },
      },
    },
  });

  return products
    .map((product) => {
      const grouped = new Map<string, HostingCatalogPlan>();
      for (const variant of product.variants) {
        const name = cloudPlanName(variant.name);
        const current = grouped.get(name) ?? {
          key: `${product.slug}:${name}`,
          name,
          summary: variant.planSummary?.trim() || "",
          fit: variant.planFit?.trim() || "",
          specs: asSpecs(variant.planSpecs),
          variants: [],
        };
        current.variants.push({
          id: variant.id,
          sku: variant.sku,
          term: variant.licenseTerm || "",
          termLabel: cloudTermLabel(variant.licenseTerm) || variant.licenseTerm || "Theo gói",
          priceVnd: variant.priceVnd,
          renewPriceVnd: hostingRenewPriceFromSpecs(variant.planSpecs),
          compareAtPriceVnd: variant.compareAtPriceVnd,
        });
        grouped.set(name, current);
      }
      return {
        slug: product.slug,
        name: product.name,
        plans: [...grouped.values()]
          .map((plan) => ({
            ...plan,
            variants: [...plan.variants].sort((left, right) => termRank(left.term) - termRank(right.term) || left.priceVnd - right.priceVnd),
          }))
          .sort((left, right) => hostingPlanRank(left.name) - hostingPlanRank(right.name) || left.name.localeCompare(right.name, "vi")),
      };
    })
    .filter((product) => product.plans.length > 0);
}

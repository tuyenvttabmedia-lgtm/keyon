import "server-only";

import { prisma } from "@/lib/db";
import { parseSpecRows, parseStringList } from "@/storefront/lib/product-cms";
import {
  cloudBandwidth,
  cloudCpu,
  cloudOs,
  cloudRam,
  cloudStorage,
  cloudTermLabel,
} from "@/storefront/lib/cloud-pdp";
import { cloudOpsSkuSellable } from "@/server/cloudops/sellable";

export type CloudFamilyCard = {
  slug: string;
  name: string;
  shortDescription: string;
  imageUrl: string | null;
  priceFromVnd: number;
  termLabel: string | null;
  planCount: number;
  buyable: boolean;
  cpu: string;
  ram: string;
  storage: string;
  bandwidth: string;
  os: string;
  href: string;
};

const FAMILY_ORDER = ["cloud-vps-viet-nam", "cloud-vps-windows-viet-nam", "cloud-server", "vps-windows", "dedicated-server"];

export async function loadCloudFamilies(): Promise<CloudFamilyCard[]> {
  const products = await prisma.product.findMany({
    where: { active: true, categoryKey: "cloud", slug: { not: "web-hosting" } },
    include: {
      variants: { where: { active: true }, orderBy: { priceVnd: "asc" } },
    },
  });

  const cards: CloudFamilyCard[] = [];
  for (const product of products) {
    const cheapest = product.variants[0];
    if (!cheapest) continue;
    const flags = await Promise.all(product.variants.map((row) => cloudOpsSkuSellable(row.sku)));
    const planNames = new Set(
      product.variants.map((row) => row.name.replace(/\s*·\s*.+$/u, "").trim() || row.name),
    );
    const specs = parseSpecRows(cheapest.planSpecs).map((row) => ({
      label: row.label,
      value: row.value,
    }));
    const gallery = parseStringList(product.galleryUrls);
    cards.push({
      slug: product.slug,
      name: product.name,
      shortDescription: product.shortDescription?.trim() || "",
      imageUrl: gallery[0] ?? product.ogImageUrl ?? null,
      priceFromVnd: cheapest.priceVnd,
      termLabel: cloudTermLabel(cheapest.licenseTerm),
      planCount: planNames.size,
      buyable: flags.some(Boolean),
      cpu: cloudCpu(specs),
      ram: cloudRam(specs),
      storage: cloudStorage(specs),
      bandwidth: cloudBandwidth(specs),
      os: cloudOs(specs),
      href: `/products/${product.slug}`,
    });
  }

  return cards.sort((a, b) => {
    const ai = FAMILY_ORDER.indexOf(a.slug);
    const bi = FAMILY_ORDER.indexOf(b.slug);
    return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
  });
}

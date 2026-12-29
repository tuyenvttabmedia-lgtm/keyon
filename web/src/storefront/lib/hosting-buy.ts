import { hostingLocationForSlug } from "@/lib/cloud-product-pages";
import type { HostingCatalogProduct } from "@/server/cloudops/hosting-catalog";
import { hostingCardSpecs, hostingFeatureSpecs } from "@/storefront/lib/cloud-pdp";

export type HostingLocationId = "vn" | "intl";

export type HostingBuyPlan = {
  key: string;
  name: string;
  specs: Array<{ label: string; value: string }>;
  features: Array<{ label: string; value: string }>;
  priceVnd: number;
  renewPriceVnd: number | null;
  termLabel: string;
  href: string;
};

export type HostingLocation = {
  id: HostingLocationId;
  label: string;
  plans: HostingBuyPlan[];
};

export function hostingLocationName(location: HostingLocation) {
  return location.id === "vn" ? location.label : location.label.toLowerCase();
}

export function buildHostingLocations(products: HostingCatalogProduct[]): HostingLocation[] {
  const locations: HostingLocation[] = [
    { id: "vn", label: "Việt Nam", plans: [] },
    { id: "intl", label: "Nước ngoài", plans: [] },
  ];
  for (const product of products) {
    const location = locations.find((item) => item.id === hostingLocationForSlug(product.slug))!;
    for (const plan of product.plans) {
      const price = plan.variants[0];
      if (!price) continue;
      location.plans.push({
        key: plan.key,
        name: plan.name,
        specs: hostingCardSpecs(plan.specs),
        features: hostingFeatureSpecs(plan.specs),
        priceVnd: price.priceVnd,
        renewPriceVnd: price.renewPriceVnd,
        termLabel: price.termLabel,
        href: `/products/${product.slug}/configure?plan=${encodeURIComponent(plan.name)}&variant=${price.id}`,
      });
    }
  }
  return locations;
}

export function initialHostingLocation(locations: HostingLocation[], requested?: string): HostingLocationId {
  const value = (requested ?? "").trim().toLowerCase();
  if (value === "vn" || value === "intl") return value;
  return locations.find((item) => item.plans.length)?.id ?? "intl";
}

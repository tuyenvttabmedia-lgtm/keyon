import { absoluteAssetUrl } from "@/storefront/lib/asset-url";
import { getSiteOrigin } from "@/server/seo/site-url";
import type { SchemaAvailability } from "@/server/seo/pdp-availability";

export type JsonLdProductInput = {
  name: string;
  description?: string;
  brandName: string;
  /** Persist only real SKUs; omit when empty. */
  sku?: string | null;
  priceVnd?: number | null;
  currency?: string;
  url: string;
  imageUrl?: string | null;
  /** When null / emitOffer false → Product without Offer. */
  availability?: SchemaAvailability | null;
  emitOffer?: boolean;
};

/** Product (+ optional Offer) JSON-LD — no fake AggregateRating / invented images. */
export function buildProductJsonLd(input: JsonLdProductInput): Record<string, unknown> {
  const origin = getSiteOrigin();
  const image = absoluteAssetUrl(input.imageUrl ?? null, origin) || undefined;
  const sku = input.sku?.trim() || undefined;
  const emitOffer =
    input.emitOffer !== false &&
    input.availability != null &&
    typeof input.priceVnd === "number" &&
    Number.isFinite(input.priceVnd) &&
    input.priceVnd > 0;

  const product: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: input.name,
    ...(input.description ? { description: input.description } : {}),
    brand: {
      "@type": "Brand",
      name: input.brandName,
    },
    ...(sku ? { sku } : {}),
    ...(image ? { image: [image] } : {}),
  };

  if (emitOffer && input.availability) {
    product.offers = {
      "@type": "Offer",
      url: input.url.startsWith("http") ? input.url : `${origin}${input.url}`,
      priceCurrency: input.currency ?? "VND",
      price: String(input.priceVnd),
      availability: `https://schema.org/${input.availability}`,
      itemCondition: "https://schema.org/NewCondition",
    };
  }

  return product;
}

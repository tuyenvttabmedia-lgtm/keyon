/**
 * Phase C1 — brands eligible for public sitemap.
 * Empty brands (zero active products) are omitted; records/URLs remain.
 */

export type BrandSitemapCandidate = {
  slug: string;
  active: boolean;
  /** Active products only, or include active flag per product. */
  products: { active: boolean }[];
};

export function brandsEligibleForSitemap(
  brands: BrandSitemapCandidate[],
): string[] {
  return brands
    .filter(
      (b) => b.active && b.products.some((p) => p.active),
    )
    .map((b) => b.slug)
    .sort((a, b) => a.localeCompare(b));
}

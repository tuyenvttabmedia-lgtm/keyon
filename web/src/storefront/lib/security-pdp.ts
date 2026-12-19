import type { ShopCategoryId } from "@/storefront/components/shop/types";
import type { SecurityEditionCompare } from "@/storefront/components/pdp/types";

/** Security PDP template applies only to the Bảo mật máy tính category. */
export function usesSecurityPdpTemplate(categoryId: ShopCategoryId | string): boolean {
  return categoryId === "security";
}

export type SecurityEditionSource = {
  slug: string;
  name: string;
  features: string[];
  specs: Array<{ label: string; value: string }>;
  priceFromVnd: number | null;
  termLabel: string | null;
  seatsLabel: string | null;
  platformsLabel: string | null;
};

const SKIP_SPEC_LABELS = new Set([
  "thương hiệu",
  "sản phẩm",
  "thời hạn",
  "số thiết bị",
]);

function norm(value: string): string {
  return value.trim().toLowerCase();
}

function formatFromPrice(value: number | null): string | null {
  if (value == null || !Number.isFinite(value)) return null;
  const digits = Math.round(value).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `Từ ${digits} ₫`;
}

function specValue(
  specs: Array<{ label: string; value: string }>,
  label: string,
): string | null {
  const key = norm(label);
  const hit = specs.find((row) => norm(row.label) === key);
  return hit?.value.trim() || null;
}

/**
 * Build a comparison from catalog facts only.
 * A spec row appears only when every compared edition stores the same label.
 * Free-text feature strings are not treated as a shared yes/no matrix.
 */
export function buildSecurityEditionCompare(
  currentSlug: string,
  editions: SecurityEditionSource[],
): SecurityEditionCompare | null {
  const columnsSrc = editions
    .filter((item) => item.slug && item.name)
    .slice(0, 4);
  if (columnsSrc.length < 2) return null;

  const ordered = [
    ...columnsSrc.filter((item) => item.slug === currentSlug),
    ...columnsSrc.filter((item) => item.slug !== currentSlug),
  ];

  const rows: SecurityEditionCompare["rows"] = [];

  const prices = ordered.map((item) => formatFromPrice(item.priceFromVnd));
  if (prices.some(Boolean)) {
    rows.push({ label: "Giá từ", values: prices });
  }

  const terms = ordered.map((item) => item.termLabel?.trim() || null);
  if (terms.some(Boolean)) {
    rows.push({ label: "Thời hạn gói từ", values: terms });
  }

  const seats = ordered.map((item) => item.seatsLabel?.trim() || null);
  if (seats.some(Boolean)) {
    rows.push({ label: "Số thiết bị gói từ", values: seats });
  }

  const platforms = ordered.map((item) => item.platformsLabel?.trim() || null);
  if (platforms.every(Boolean)) {
    rows.push({ label: "Nền tảng", values: platforms });
  }

  const current = ordered.find((item) => item.slug === currentSlug) ?? ordered[0]!;
  const seen = new Set<string>();
  for (const spec of current.specs) {
    const key = norm(spec.label);
    if (!key || seen.has(key) || SKIP_SPEC_LABELS.has(key)) continue;
    const values = ordered.map((edition) => specValue(edition.specs, spec.label));
    if (values.some((value) => !value)) continue;
    seen.add(key);
    rows.push({ label: spec.label.trim(), values });
    if (rows.length >= 12) break;
  }

  if (!rows.length) return null;

  return {
    columns: ordered.map((item) => ({
      slug: item.slug,
      name: item.name,
      featured: item.slug === currentSlug,
      href: `/products/${item.slug}`,
    })),
    rows,
  };
}

/** Keep one H1 on the page: CMS article headings sit under the section H2. */
export function demoteSecurityCmsHeadings(html: string): string {
  return html
    .replace(/<(\/?)h3\b/gi, "<$1h4")
    .replace(/<(\/?)h2\b/gi, "<$1h3")
    .replace(/<(\/?)h1\b/gi, "<$1h3");
}

export function securitySeatSortValue(seatsLabel: string | null | undefined, name: string): number {
  const source = `${seatsLabel ?? ""} ${name}`;
  const match = source.match(/(\d+)\s*(thiết bị|devices?|device)/i) ?? source.match(/\b(\d+)\b/);
  return match ? Number(match[1]) : Number.POSITIVE_INFINITY;
}

/**
 * Phase B / D1 / D1-FH: normalize Business handover footer labels.
 * CMS may still persist the legacy “Dịch vụ triển khai” string for
 * `/business/implementation` — storefront chrome + home content must agree.
 */

export const BUSINESS_IMPLEMENTATION_HREF = "/business/implementation" as const;
export const BUSINESS_IMPLEMENTATION_LABEL = "Hỗ trợ bàn giao license" as const;
export const LEGACY_BUSINESS_IMPLEMENTATION_LABEL = "Dịch vụ triển khai" as const;

/** Path without query/hash for comparison. */
export function footerLinkPath(href: string): string {
  const raw = (href || "").trim();
  if (!raw) return "";
  const noHash = raw.split("#")[0] ?? raw;
  const noQuery = noHash.split("?")[0] ?? noHash;
  return noQuery;
}

/**
 * Normalize a single footer link label. Only remaps the known legacy label
 * when the href targets `/business/implementation`. Other labels are preserved.
 */
export function normalizeBusinessImplementationFooterLabel(
  href: string,
  label: string,
): string {
  const path = footerLinkPath(href);
  const trimmed = (label || "").trim();
  if (path !== BUSINESS_IMPLEMENTATION_HREF) return trimmed;
  if (trimmed === BUSINESS_IMPLEMENTATION_LABEL) return trimmed;
  if (trimmed === LEGACY_BUSINESS_IMPLEMENTATION_LABEL) {
    return BUSINESS_IMPLEMENTATION_LABEL;
  }
  // Accidental spacing / case variants of the exact legacy phrase only.
  if (/^dịch\s+vụ\s+triển\s+khai$/i.test(trimmed)) {
    return BUSINESS_IMPLEMENTATION_LABEL;
  }
  return trimmed;
}

export type FooterLinkLike = { href?: string; label?: string };

/** Return a copy with normalized label; preserves href. */
export function normalizeFooterLink<T extends FooterLinkLike>(
  link: T,
): Omit<T, "href" | "label"> & { href: string; label: string } {
  const href = typeof link.href === "string" ? link.href.trim() : "";
  const label = typeof link.label === "string" ? link.label : "";
  const nextHref = href || (typeof link.href === "string" ? link.href : "");
  const nextLabel = normalizeBusinessImplementationFooterLabel(nextHref, label);
  return {
    ...link,
    href: nextHref,
    label: nextLabel,
  };
}

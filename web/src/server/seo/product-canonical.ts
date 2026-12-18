/**
 * Product canonical resolution.
 * Persisted canonicalUrl is honored only when it does not point at a different
 * product path. A stale alias must not become the live PDP canonical / og:url.
 */

export function liveProductCanonical(origin: string, slug: string): string {
  const base = origin.replace(/\/$/, "");
  return `${base}/products/${slug}`;
}

export function productSlugFromCanonical(
  raw: string,
  origin: string,
): string | null {
  const value = raw.trim();
  if (!value) return null;
  try {
    const url = value.startsWith("http://") || value.startsWith("https://")
      ? new URL(value)
      : new URL(value, origin.endsWith("/") ? origin : `${origin}/`);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const match = path.match(/^\/products\/([^/]+)$/);
    return match?.[1] ? decodeURIComponent(match[1]) : null;
  } catch {
    return null;
  }
}

export function resolveProductCanonicalUrl(input: {
  slug: string;
  storedCanonical?: string | null;
  fallbackCanonical: string;
  origin: string;
}): string {
  const live = liveProductCanonical(input.origin, input.slug);
  const stored = input.storedCanonical?.trim() || "";
  if (!stored) return input.fallbackCanonical?.trim() || live;

  const storedSlug = productSlugFromCanonical(stored, input.origin);
  if (storedSlug && storedSlug !== input.slug) return live;
  return stored;
}

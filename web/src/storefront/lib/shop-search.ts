/**
 * Phase C1 — catalog search / platform helpers (pure, unit-testable).
 */

import type { ShopPlatform } from "@/storefront/components/shop/types";

const PLATFORM_ALIASES: Record<string, ShopPlatform> = {
  windows: "windows",
  win: "windows",
  pc: "windows",
  macos: "macos",
  mac: "macos",
  "mac os": "macos",
  osx: "macos",
  "os x": "macos",
  linux: "linux",
  android: "android",
};

/** Accent-insensitive, case-insensitive normalization for shop search. */
export function normalizeSearchText(input: string): string {
  return input
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .trim();
}

/**
 * Persisted Product.platforms JSON → shop filter platforms.
 * Empty / missing → [] (do not invent from product names).
 */
export function resolveShopPlatforms(raw: unknown): ShopPlatform[] {
  if (!Array.isArray(raw) || raw.length === 0) return [];
  const out: ShopPlatform[] = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const key = item.trim().toLowerCase().replace(/_/g, " ");
    const mapped = PLATFORM_ALIASES[key];
    if (mapped && !out.includes(mapped)) out.push(mapped);
  }
  return out;
}

/** Build a single normalized haystack for product search (computed once per catalog load). */
export function buildShopSearchHaystack(parts: {
  productName: string;
  brandName: string;
  packageName: string;
  slug: string;
  skus: string[];
}): string {
  const blob = [
    parts.productName,
    parts.brandName,
    parts.packageName,
    parts.slug,
    ...parts.skus,
  ]
    .filter(Boolean)
    .join(" ");
  return normalizeSearchText(blob);
}

export function shopSearchMatches(haystackNormalized: string, query: string): boolean {
  const q = normalizeSearchText(query);
  if (!q) return true;
  return haystackNormalized.includes(q);
}

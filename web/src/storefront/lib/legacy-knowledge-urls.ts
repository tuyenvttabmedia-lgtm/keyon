/**
 * Phase A — legacy Knowledge hub URL remaps (ADR-006 / IA Baseline).
 * Shared by home content sanitize + storefront chrome footer.
 */

const LEGACY_KNOWLEDGE_HREFS: Record<string, string> = {
  "/knowledge": "/kien-thuc",
  "/knowledge/": "/kien-thuc",
  "/knowledge/news": "/kien-thuc/tin-tuc",
  "/knowledge/news/": "/kien-thuc/tin-tuc",
};

/** Map a single href if it is a known legacy Knowledge path; otherwise return trimmed input. */
export function remapLegacyKnowledgeHref(href: string): string {
  const trimmed = href.trim();
  return LEGACY_KNOWLEDGE_HREFS[trimmed] ?? trimmed;
}

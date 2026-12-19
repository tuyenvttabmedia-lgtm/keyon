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
  "loại",
  "loại bản quyền",
  "thời hạn",
  "số thiết bị",
  "nền tảng",
  "windows",
  "macos",
  "android",
  "ios",
  "linux",
  "kết nối internet",
  "region",
  "khu vực",
  "gia hạn tự động",
  "ngôn ngữ",
  "hình thức giao hàng",
]);

function norm(value: string): string {
  return value.trim().toLowerCase();
}

/** Treat catalog wording drift as the same fact, e.g. "My Kaspersky account". */
export function normalizeSecurityCompareValue(value: string | null | undefined): string {
  return (value ?? "")
    .trim()
    .toLowerCase()
    .replace(/&amp;/g, "&")
    .replace(/\baccounts?\b/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function securityLicenseDisplay(value: string): string {
  return /^subscription$/i.test(value.trim()) ? "Thuê bao" : value;
}

export function isSecurityAffirmative(value: string): boolean {
  return /^(có|có\*|yes)$/i.test(value.trim());
}

const PLATFORM_SPEC_LABELS = new Set(["windows", "macos", "android", "ios", "linux"]);

export function isSecurityPlatformSpec(label: string): boolean {
  return PLATFORM_SPEC_LABELS.has(norm(label));
}

export function isSecurityCapabilitySpec(label: string, value: string): boolean {
  if (isSecurityPlatformSpec(label)) return false;
  return isSecurityAffirmative(value) || /^(unlimited|unlimited vpn|24\/7)$/i.test(value.trim());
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
  const sharedFacts: string[] = [];

  const prices = ordered.map((item) => formatFromPrice(item.priceFromVnd));
  if (prices.some(Boolean)) {
    rows.push({ label: "Giá từ", values: prices });
  }

  const terms = ordered.map((item) => item.termLabel?.trim() || null);
  if (terms.some(Boolean) && new Set(terms.map((value) => normalizeSecurityCompareValue(value))).size > 1) {
    rows.push({ label: "Thời hạn", values: terms });
  } else if (terms.every(Boolean) && terms[0]) {
    sharedFacts.push(`Thời hạn ${terms[0]}`);
  }

  const seats = ordered.map((item) => item.seatsLabel?.trim() || null);
  if (seats.some(Boolean) && new Set(seats.map((value) => normalizeSecurityCompareValue(value))).size > 1) {
    rows.push({ label: "Số thiết bị gói từ", values: seats });
  } else if (seats.every(Boolean) && seats[0]) {
    sharedFacts.push(`Gói so sánh từ ${seats[0]}`);
  }

  const platforms = ordered.map((item) => item.platformsLabel?.trim() || null);
  if (platforms.every(Boolean) && new Set(platforms.map((value) => normalizeSecurityCompareValue(value))).size > 1) {
    rows.push({ label: "Nền tảng", values: platforms });
  } else if (platforms.every(Boolean) && platforms[0]) {
    sharedFacts.push(platforms[0]);
  }

  const current = ordered.find((item) => item.slug === currentSlug) ?? ordered[0]!;
  const seen = new Set<string>();
  for (const spec of current.specs) {
    const key = norm(spec.label);
    if (!key || seen.has(key) || SKIP_SPEC_LABELS.has(key)) continue;
    const values = ordered.map((edition) => specValue(edition.specs, spec.label));
    if (values.some((value) => !value)) continue;
    const distinct = new Set(values.map((value) => normalizeSecurityCompareValue(value)));
    if (distinct.size < 2) continue;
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
      features: item.features.slice(0, 8),
    })),
    rows,
    sharedFacts,
  };
}

/** Keep one H1 on the page: CMS article headings sit under the section H2. */
export function demoteSecurityCmsHeadings(html: string): string {
  return html
    .replace(/<(\/?)h3\b/gi, "<$1h4")
    .replace(/<(\/?)h2\b/gi, "<$1h3")
    .replace(/<(\/?)h1\b/gi, "<$1h3");
}

/** Drop the opening CMS heading when the section already has its own H2. */
export function stripLeadingCmsHeading(html: string): string {
  return html.replace(/^\s*<h[1-4]\b[^>]*>[\s\S]*?<\/h[1-4]>/i, "").trim();
}

export type SecurityGuideStep = { title: string; bodyHtml: string };

function plainHeading(html: string): string {
  return html
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .trim();
}

function cleanGuideStepTitle(title: string): string {
  const cleaned = title.replace(/^bước\s*\d+\s*[:.\-–—]?\s*/i, "").trim();
  return cleaned || title;
}

/** Turn a CMS activation guide into steps when it uses step headings. */
export function parseSecurityGuideSteps(html: string): SecurityGuideStep[] {
  const source = stripLeadingCmsHeading(demoteSecurityCmsHeadings(html));
  const chunks = source.split(/<h4\b[^>]*>/i);
  if (chunks.length < 3) return [];
  const steps: SecurityGuideStep[] = [];
  for (const chunk of chunks.slice(1)) {
    const close = chunk.search(/<\/h4>/i);
    if (close < 0) continue;
    const title = cleanGuideStepTitle(plainHeading(chunk.slice(0, close)));
    const bodyHtml = chunk.slice(close + 5).trim();
    if (!title) continue;
    steps.push({ title, bodyHtml });
  }
  return steps.length >= 2 ? steps : [];
}

const DETAIL_DROP_HEADING = /hướng dẫn kích hoạt|yêu cầu hệ thống/i;

function splitCmsSections(html: string): string[] {
  return demoteSecurityCmsHeadings(html)
    .split(/(?=<h3\b)/i)
    .map((part) => part.trim())
    .filter(Boolean);
}

function sectionHeading(part: string): string {
  const match = part.match(/^<h3\b[^>]*>([\s\S]*?)<\/h3>/i);
  return match ? plainHeading(match[1] ?? "") : "";
}

/** First CMS block for the overview; later blocks stay in the detail section. */
export function splitSecurityDescription(html: string): { leadHtml: string; detailHtml: string } {
  const parts = splitCmsSections(html);
  if (!parts.length) return { leadHtml: "", detailHtml: "" };
  const leadHtml = stripLeadingCmsHeading(parts[0] ?? "") || parts[0] || "";
  const detailHtml = parts
    .slice(1)
    .filter((part) => !DETAIL_DROP_HEADING.test(sectionHeading(part)))
    .join("");
  return { leadHtml, detailHtml };
}

const OVERVIEW_MAX_CHARS = 800;

function decodeOverviewText(text: string): string {
  return text
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">");
}

/** Visible overview length, with one space between block texts. */
export function securityOverviewTextLength(html: string): number {
  return decodeOverviewText(
    html
      .replace(/<br\s*\/?>/gi, " ")
      .replace(/<\/(p|div|li|h[1-6]|blockquote)>/gi, " ")
      .replace(/<[^>]+>/g, ""),
  )
    .replace(/\s+/g, " ")
    .trim().length;
}

function snapOverviewCut(text: string): number {
  if (!text) return 0;
  const sentence = Math.max(text.lastIndexOf(". "), text.lastIndexOf("! "), text.lastIndexOf("? "));
  if (sentence >= Math.floor(text.length * 0.6)) return sentence + 1;
  if (/[.!?]$/.test(text.trimEnd())) return text.trimEnd().length;
  const space = text.lastIndexOf(" ");
  return space > 0 ? space : text.length;
}

function truncateOverviewHtml(html: string, maxChars: number): { previewHtml: string; restHtml: string } {
  const tokens = html.match(/<[^>]+>|[^<]+/g) ?? [];
  const open: string[] = [];
  let preview = "";
  let rest = "";
  let cutting = false;

  for (const token of tokens) {
    if (cutting) {
      rest += token;
      continue;
    }
    if (token.startsWith("<")) {
      preview += token;
      const closing = token.match(/^<\/([a-z0-9]+)/i);
      const opening = token.match(/^<([a-z0-9]+)\b/i);
      if (closing) {
        const index = open.lastIndexOf(closing[1]!.toLowerCase());
        if (index >= 0) open.splice(index, 1);
      } else if (opening && !/\/>$/.test(token) && !/^<(br|img|hr|input|meta|link)\b/i.test(token)) {
        open.push(opening[1]!.toLowerCase());
      }
      continue;
    }

    if (securityOverviewTextLength(preview + token) <= maxChars) {
      preview += token;
      continue;
    }

    let low = 0;
    let high = token.length;
    while (low < high) {
      const mid = Math.ceil((low + high) / 2);
      if (securityOverviewTextLength(`${preview}${token.slice(0, mid)}`) <= maxChars) low = mid;
      else high = mid - 1;
    }
    const windowText = token.slice(0, low);
    const snapped = snapOverviewCut(windowText);
    const kept = token.slice(0, snapped > 0 ? snapped : low).trimEnd();
    const leftover = token.slice(kept.length).trimStart();
    if (kept) preview += kept;
    cutting = true;
    rest = `${leftover}${rest}`;
  }

  if (open.length) {
    preview += [...open].reverse().map((tag) => `</${tag}>`).join("");
    if (rest) rest = `${open.map((tag) => `<${tag}>`).join("")}${rest}`;
  }

  return { previewHtml: preview.trim(), restHtml: rest.trim() };
}

/** Keep the overview column at most 800 visible characters; overflow stays in the detail section. */
export function limitSecurityOverview(
  html: string,
  maxChars = OVERVIEW_MAX_CHARS,
): { previewHtml: string; restHtml: string } {
  const source = html.trim();
  if (!source || securityOverviewTextLength(source) <= maxChars) {
    return { previewHtml: source, restHtml: "" };
  }

  const blockRe = /<(p|ul|ol|h[1-4]|blockquote|div)\b[^>]*>[\s\S]*?<\/\1>/gi;
  const ends: number[] = [];
  let match: RegExpExecArray | null;
  while ((match = blockRe.exec(source))) ends.push(match.index + match[0].length);

  if (!ends.length) return truncateOverviewHtml(source, maxChars);

  let previewEnd = 0;
  for (const end of ends) {
    if (securityOverviewTextLength(source.slice(0, end)) <= maxChars) previewEnd = end;
    else break;
  }

  if (previewEnd === 0) return truncateOverviewHtml(source, maxChars);
  return {
    previewHtml: source.slice(0, previewEnd).trim(),
    restHtml: source.slice(previewEnd).trim(),
  };
}

/** Pull a CMS section such as system requirements out for the specs block. */
export function extractSecurityHeadingSection(html: string, heading: RegExp): string {
  const hit = splitCmsSections(html).find((part) => heading.test(sectionHeading(part)));
  if (!hit) return "";
  return stripLeadingCmsHeading(hit);
}

export function securitySeatSortValue(seatsLabel: string | null | undefined, name: string): number {
  const source = `${seatsLabel ?? ""} ${name}`;
  const match = source.match(/(\d+)\s*(thiết bị|devices?|device)/i) ?? source.match(/\b(\d+)\b/);
  return match ? Number(match[1]) : Number.POSITIVE_INFINITY;
}

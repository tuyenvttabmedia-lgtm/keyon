import type { ShopCategoryId } from "@/storefront/components/shop/types";
import type { SecurityEditionCompare } from "@/storefront/components/pdp/types";

/** OS PDP template applies only to the Windows & Hệ điều hành category. */
export function usesWindowsPdpTemplate(categoryId: ShopCategoryId | string): boolean {
  return categoryId === "windows";
}

export type WindowsEditionFamily = "desktop" | "server";

export type WindowsEditionSource = {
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
  "danh mục",
  "nhà phát hành",
  "loại",
  "loại bản quyền",
  "thời hạn",
  "số thiết bị",
  "thiết bị / core",
  "nền tảng",
  "hệ điều hành",
  "kiểu nhận",
  "ngôn ngữ",
  "thiết bị",
  "phương thức kích hoạt",
]);

function norm(value: string): string {
  return value.trim().toLowerCase();
}

export function windowsEditionFamily(name: string): WindowsEditionFamily {
  return /windows\s+server/i.test(name) ? "server" : "desktop";
}

export function windowsEditionRank(name: string): number {
  const value = name.toLowerCase();
  if (/windows\s+server/.test(value) && /standard/.test(value)) return 10;
  if (/windows\s+server/.test(value) && /datacenter/.test(value)) return 11;
  if (/windows\s+server/.test(value)) return 12;
  if (/home/.test(value)) return 1;
  if (/\bpro\b/.test(value) && !/workstation/.test(value)) return 2;
  if (/workstation/.test(value)) return 3;
  return 9;
}

/** Hide a product feature that names the other license channel of the selected plan. */
export function windowsFeatureFitsChannel(feature: string, channelLabel: string | null | undefined): boolean {
  const channel = (channelLabel ?? "").trim().toLowerCase();
  if (!channel) return true;
  const text = feature.toLowerCase();
  if (channel === "oem" && /\bretail\b/.test(text)) return false;
  if (channel === "retail" && /\boem\b/.test(text)) return false;
  return true;
}

export function isWindowsSystemSpecLabel(label: string): boolean {
  return /^(kiến trúc|cpu|ram|dung lượng|firmware|tpm|gpu|màn hình|internet|ổ đĩa|bộ xử lý|bộ nhớ|card đồ họa)\b/i.test(
    label.trim(),
  );
}

export function windowsSeatLabel(seats: string | null | undefined): string {
  const value = (seats ?? "").trim();
  if (!value) return "Số thiết bị";
  return /core|server|cpu/i.test(value) ? "Phạm vi license" : "Số thiết bị";
}

function formatFromPrice(value: number | null): string | null {
  if (value == null || !Number.isFinite(value)) return null;
  const digits = Math.round(value).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `Từ ${digits} ₫`;
}

function normalizeCompareValue(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase().replace(/\s+/g, " ");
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
 * Compare Windows editions from catalog facts only.
 * Desktop editions stay apart from Windows Server.
 */
export function buildWindowsEditionCompare(
  currentSlug: string,
  editions: WindowsEditionSource[],
): SecurityEditionCompare | null {
  const current = editions.find((item) => item.slug === currentSlug);
  if (!current) return null;
  const family = windowsEditionFamily(current.name);
  const pool = editions
    .filter((item) => item.slug && item.name && windowsEditionFamily(item.name) === family)
    .sort((a, b) => windowsEditionRank(a.name) - windowsEditionRank(b.name) || a.name.localeCompare(b.name, "vi"));
  if (pool.length < 2) return null;

  const ordered = [
    current,
    ...pool.filter((item) => item.slug !== currentSlug),
  ].slice(0, 4);

  const rows: SecurityEditionCompare["rows"] = [];
  const sharedFacts: string[] = [];

  const prices = ordered.map((item) => formatFromPrice(item.priceFromVnd));
  if (prices.some(Boolean)) rows.push({ label: "Giá từ", values: prices });

  const terms = ordered.map((item) => item.termLabel?.trim() || null);
  if (terms.some(Boolean) && new Set(terms.map((value) => normalizeCompareValue(value))).size > 1) {
    rows.push({ label: "Thời hạn", values: terms });
  } else if (terms.every(Boolean) && terms[0]) {
    sharedFacts.push(`Thời hạn ${terms[0]}`);
  }

  const seats = ordered.map((item) => item.seatsLabel?.trim() || null);
  const seatLabel = windowsSeatLabel(seats.find(Boolean) ?? null);
  if (seats.some(Boolean) && new Set(seats.map((value) => normalizeCompareValue(value))).size > 1) {
    rows.push({ label: seatLabel, values: seats });
  } else if (seats.every(Boolean) && seats[0]) {
    sharedFacts.push(seats[0]);
  }

  const platforms = ordered.map((item) => item.platformsLabel?.trim() || null);
  if (platforms.every(Boolean) && new Set(platforms.map((value) => normalizeCompareValue(value))).size > 1) {
    rows.push({ label: "Nền tảng", values: platforms });
  } else if (platforms.every(Boolean) && platforms[0]) {
    sharedFacts.push(platforms[0]);
  }

  const seen = new Set<string>();
  for (const spec of current.specs) {
    const key = norm(spec.label);
    if (!key || seen.has(key) || SKIP_SPEC_LABELS.has(key)) continue;
    const values = ordered.map((edition) => specValue(edition.specs, spec.label));
    if (values.some((value) => !value)) continue;
    const distinct = new Set(values.map((value) => normalizeCompareValue(value)));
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
      features: item.features.slice(0, 6),
    })),
    rows,
    sharedFacts,
  };
}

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
  "khu vực",
]);

/** Microsoft edition facts used when the catalog row is missing. Prices stay on the catalog. */
const DESKTOP_EDITION_FACTS: Record<string, Record<string, string>> = {
  home: {
    "Đối tượng": "Cá nhân, gia đình, học tập",
    "RAM tối đa": "128 GB",
    "Mã hóa thiết bị": "Có",
    BitLocker: "Không",
    "Remote Desktop máy chủ": "Không",
    "Hyper-V": "Không",
    "Windows Sandbox": "Không",
    "Domain và Group Policy": "Không",
    "ReFS và SMB Direct": "Không",
    "Persistent Memory": "Không",
  },
  pro: {
    "Đối tượng": "Chuyên nghiệp, văn phòng, doanh nghiệp nhỏ",
    "RAM tối đa": "2 TB",
    "Mã hóa thiết bị": "Có",
    BitLocker: "Có",
    "Remote Desktop máy chủ": "Có",
    "Hyper-V": "Có",
    "Windows Sandbox": "Có",
    "Domain và Group Policy": "Có",
    "ReFS và SMB Direct": "Không",
    "Persistent Memory": "Không",
  },
  workstations: {
    "Đối tượng": "Máy trạm CAD, 3D, dữ liệu",
    "RAM tối đa": "6 TB",
    "Mã hóa thiết bị": "Có",
    BitLocker: "Có",
    "Remote Desktop máy chủ": "Có",
    "Hyper-V": "Có",
    "Windows Sandbox": "Có",
    "Domain và Group Policy": "Có",
    "ReFS và SMB Direct": "Có",
    "Persistent Memory": "Có, cần phần cứng tương thích",
  },
};

const DESKTOP_FACT_ORDER = [
  "Đối tượng",
  "RAM tối đa",
  "Mã hóa thiết bị",
  "BitLocker",
  "Remote Desktop máy chủ",
  "Hyper-V",
  "Windows Sandbox",
  "Domain và Group Policy",
  "ReFS và SMB Direct",
  "Persistent Memory",
];

const WINDOWS_11_MINIMUM: Array<{ label: string; value: string; family: string }> = [
  { label: "Kiến trúc", value: "64-bit", family: "arch" },
  { label: "CPU tối thiểu", value: "1 GHz, 2 lõi trở lên, tương thích 64-bit", family: "cpu" },
  { label: "RAM tối thiểu", value: "4 GB", family: "ram" },
  { label: "Dung lượng lưu trữ", value: "Tối thiểu 64 GB", family: "storage" },
  { label: "Firmware", value: "UEFI, hỗ trợ Secure Boot", family: "firmware" },
  { label: "TPM", value: "TPM 2.0", family: "tpm" },
  { label: "GPU", value: "DirectX 12 trở lên, WDDM 2.0", family: "gpu" },
  { label: "Màn hình", value: "Độ phân giải từ 720p, từ 9 inch", family: "display" },
  { label: "Internet", value: "Cần cho cập nhật và một số bước thiết lập", family: "internet" },
];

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
  const mentionsRetail = /\bretail\b/.test(text);
  const mentionsOem = /\boem\b/.test(text);
  if (mentionsRetail && mentionsOem) return true;
  if (channel === "oem" && mentionsRetail) return false;
  if (channel === "retail" && mentionsOem) return false;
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

export function windowsDesktopEditionKey(slug: string, name: string): "home" | "pro" | "workstations" | null {
  const haystack = `${slug} ${name}`.toLowerCase();
  if (/workstation/.test(haystack)) return "workstations";
  if (/windows[\s-]*11[\s-]*home|\bhome\b/.test(haystack) && /windows/.test(haystack)) return "home";
  if (/windows[\s-]*11[\s-]*pro|\bpro\b/.test(haystack) && /windows/.test(haystack)) return "pro";
  return null;
}

export function windowsEditionFacts(slug: string, name: string): Array<{ label: string; value: string }> {
  const key = windowsDesktopEditionKey(slug, name);
  if (!key) return [];
  const facts = DESKTOP_EDITION_FACTS[key];
  return DESKTOP_FACT_ORDER.map((label) => ({ label, value: facts[label] ?? "" })).filter((row) => row.value);
}

function systemFamily(label: string): string | null {
  const value = label.trim().toLowerCase();
  if (/kiến trúc/.test(value)) return "arch";
  if (/cpu tối đa/.test(value)) return null;
  if (/^(cpu|bộ xử lý)\b/.test(value)) return "cpu";
  if (/^ram\b/.test(value) && !/tối đa|khuyến nghị/.test(value)) return "ram";
  if (/dung lượng|ổ đĩa|lưu trữ|storage/.test(value)) return "storage";
  if (/firmware|secure boot/.test(value)) return "firmware";
  if (/^tpm\b/.test(value)) return "tpm";
  if (/^(gpu|card đồ họa|đồ họa)\b/.test(value)) return "gpu";
  if (/màn hình/.test(value)) return "display";
  if (/internet/.test(value)) return "internet";
  return null;
}

/** Fill missing Windows 11 client minimums. Server keeps its own catalog rows. */
export function fillWindowsSystemRows(
  name: string,
  rows: Array<{ label: string; value: string }>,
): Array<{ label: string; value: string }> {
  const present = rows.filter((row) => row.label.trim() && row.value.trim());
  if (windowsEditionFamily(name) === "server" || !/windows\s*11/i.test(name)) return present;
  const have = new Set(present.map((row) => systemFamily(row.label)).filter(Boolean));
  const next = [...present];
  for (const item of WINDOWS_11_MINIMUM) {
    if (have.has(item.family)) continue;
    next.push({ label: item.label, value: item.value });
    have.add(item.family);
  }
  return next;
}

export function isWindowsPurchaseGuideTitle(title: string): boolean {
  return /đặt hàng|thanh toán|nhận license|nhận thông tin|keyon xử lý/i.test(title);
}

export function windowsPlainTextLength(html: string): number {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim().length;
}

export function windowsEditionDetailHtml(input: {
  slug: string;
  name: string;
  channelLabel: string | null;
  termLabel: string | null;
  seats: string | null;
  activationLabel: string | null;
  receiveLabel: string;
  corePack?: string | null;
}): string {
  const facts = windowsEditionFacts(input.slug, input.name);
  const server = windowsEditionFamily(input.name) === "server";
  const channel = input.channelLabel?.trim() || "";
  const channelNote =
    channel.toLowerCase() === "oem"
      ? "License OEM gắn với thiết bị được kích hoạt ban đầu và không mặc định chuyển sang máy khác."
      : channel.toLowerCase() === "retail"
        ? "License Retail dùng product key của gói đã mua. Việc chuyển thiết bị tuân theo điều khoản Microsoft của loại license này."
        : "Loại license được ghi trên gói đang chọn. Đối chiếu điều khoản Microsoft trước khi kích hoạt.";
  const editionNote = server
    ? `${input.name} dùng để cài trên máy chủ. Key chỉ kích hoạt đúng edition đã mua.${input.corePack ? ` Gói bản quyền hiện tại: ${input.corePack}.` : ""} Người dùng hoặc thiết bị truy cập máy chủ thường cần CAL theo điều khoản Microsoft.`
    : `${input.name} chỉ kích hoạt đúng edition này. Key Home không dùng cho Pro, và ngược lại. Cài đúng edition trước khi nhập key.`;
  const factItems = facts
    .map((row) => `<li><strong>${row.label}:</strong> ${row.value}</li>`)
    .join("");
  const licenseItems = [
    channel ? `<li><strong>Loại bản quyền đang chọn:</strong> ${channel}</li>` : "",
    input.termLabel ? `<li><strong>Thời hạn:</strong> ${input.termLabel}</li>` : "",
    input.seats ? `<li><strong>${windowsSeatLabel(input.seats)}:</strong> ${input.seats}</li>` : "",
    input.activationLabel ? `<li><strong>Kích hoạt:</strong> ${input.activationLabel}</li>` : "",
    `<li><strong>Hình thức nhận:</strong> ${input.receiveLabel}</li>`,
  ]
    .filter(Boolean)
    .join("");

  return `
<h3>Tóm tắt phiên bản và bản quyền</h3>
<p>${editionNote}</p>
<ul>${licenseItems}</ul>
<p>${channelNote}</p>
${factItems ? `<h3>Khả năng của phiên bản</h3><ul>${factItems}</ul>` : ""}
<h3>Trước khi kích hoạt</h3>
<ul>
<li>Sao lưu dữ liệu trước khi cài mới hoặc nâng cấp.</li>
<li>Tải bộ cài từ nguồn chính thức của Microsoft và chọn đúng edition.</li>
<li>Kết nối Internet khi nhập key hoặc kiểm tra trạng thái bản quyền.</li>
<li>Sau khi kích hoạt, mở Settings → System → Activation để xác nhận Windows đã được kích hoạt.</li>
</ul>
`.trim();
}

export function windowsFallbackGuideHtml(name: string, server: boolean): string {
  if (server) {
    return `
<h3>Chuẩn bị máy chủ</h3>
<p>Sao lưu dữ liệu, xác nhận máy chủ đáp ứng yêu cầu của ${name} và chuẩn bị đúng bộ cài edition đã mua.</p>
<h3>Cài đặt</h3>
<p>Cài ${name} từ bộ cài chính thức của Microsoft. Chọn Server Core hoặc Desktop Experience theo nhu cầu vận hành.</p>
<h3>Nhập license</h3>
<p>Sau khi cài xong, nhập product key của gói đã mua và kết nối mạng để máy chủ hoàn tất kích hoạt.</p>
<h3>Kiểm tra</h3>
<p>Xác nhận trạng thái kích hoạt, rồi mới triển khai vai trò máy chủ như AD DS, DNS, file server hoặc Hyper-V.</p>
`.trim();
  }
  return `
<h3>Kiểm tra máy</h3>
<p>Đối chiếu yêu cầu hệ thống của ${name}, sao lưu dữ liệu và xác nhận edition đang cài khớp với license đã mua.</p>
<h3>Cài đặt</h3>
<p>Tải bộ cài Windows từ Microsoft, tạo USB nếu cần, rồi cài đúng edition. License không kích hoạt edition khác.</p>
<h3>Nhập product key</h3>
<p>Mở Settings → System → Activation → Change product key, nhập key 25 ký tự và chọn Activate khi máy đã kết nối Internet.</p>
<h3>Kiểm tra trạng thái</h3>
<p>Quay lại Settings → System → Activation. Khi kích hoạt thành công, Windows hiển thị trạng thái đã được kích hoạt.</p>
`.trim();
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
  if (terms.every(Boolean)) rows.push({ label: "Thời hạn", values: terms });

  const seats = ordered.map((item) => item.seatsLabel?.trim() || null);
  const seatLabel = windowsSeatLabel(seats.find(Boolean) ?? null);
  if (seats.every(Boolean)) rows.push({ label: seatLabel, values: seats });

  const platforms = ordered.map((item) => item.platformsLabel?.trim() || null);
  if (platforms.every(Boolean)) rows.push({ label: "Nền tảng", values: platforms });

  const regions = ordered.map((item) => specValue(item.specs, "Khu vực"));
  if (regions.every(Boolean)) rows.push({ label: "Khu vực", values: regions });

  const editionFacts = ordered.map((item) => windowsEditionFacts(item.slug, item.name));
  if (editionFacts.every((facts) => facts.length > 0)) {
    for (const label of DESKTOP_FACT_ORDER) {
      const values = editionFacts.map((facts) => facts.find((row) => row.label === label)?.value ?? null);
      if (values.every(Boolean)) rows.push({ label, values });
    }
  }

  const seen = new Set(rows.map((row) => norm(row.label)));
  for (const spec of current.specs) {
    const key = norm(spec.label);
    if (!key || seen.has(key) || SKIP_SPEC_LABELS.has(key) || isWindowsSystemSpecLabel(spec.label)) continue;
    const values = ordered.map((edition) => specValue(edition.specs, spec.label));
    if (values.some((value) => !value)) continue;
    seen.add(key);
    rows.push({ label: spec.label.trim(), values });
    if (rows.length >= 20) break;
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

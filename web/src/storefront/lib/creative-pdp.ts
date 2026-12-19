import type { ShopCategoryId } from "@/storefront/components/shop/types";
import type { SecurityEditionCompare } from "@/storefront/components/pdp/types";

/** Creative PDP templates apply to Adobe Creative and Autodesk only. */
export function usesCreativePdpTemplate(categoryId: ShopCategoryId | string): boolean {
  return categoryId === "adobe" || categoryId === "autodesk";
}

export type CreativeEditionSource = {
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
  "hãng",
  "sản phẩm",
  "danh mục",
  "nhà phát hành",
  "loại",
  "loại bản quyền",
  "thời hạn",
  "số thiết bị",
  "nền tảng",
  "ngôn ngữ",
  "khu vực",
  "kích hoạt",
  "hình thức nhận",
]);

function norm(value: string): string {
  return value.trim().toLowerCase();
}

function specValue(specs: Array<{ label: string; value: string }>, label: string): string | null {
  const hit = specs.find((row) => norm(row.label) === norm(label));
  return hit?.value.trim() || null;
}

function formatFromPrice(value: number | null): string | null {
  if (value == null || !Number.isFinite(value)) return null;
  const digits = Math.round(value).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `Từ ${digits} ₫`;
}

export function creativeSeatLabel(seats: string | null | undefined): string {
  const value = (seats ?? "").trim();
  if (!value) return "Phạm vi sử dụng";
  return /người dùng|user|individual/i.test(value) ? "Phạm vi sử dụng" : "Số thiết bị";
}

export function creativeLicenseForm(termLabel: string | null | undefined): string | null {
  const term = (termLabel ?? "").trim();
  if (/vĩnh viễn|perpetual/i.test(term)) return "Mua một lần";
  if (/năm|tháng|thuê bao|subscription/i.test(term)) return "Thuê bao";
  return term || null;
}

export function isCreativeSystemSpecLabel(label: string): boolean {
  return /^(hệ điều hành|cpu|ram|storage|ổ đĩa|dung lượng|gpu|màn hình|độ phân giải|bộ xử lý|bộ nhớ|\.net|arm)\b/i.test(
    label.trim(),
  );
}

export function creativePlainTextLength(html: string): number {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim().length;
}

export function isCreativePurchaseGuideTitle(title: string): boolean {
  return /đặt hàng|thanh toán|nhận license|nhận thông tin|keyon xử lý|liên hệ/i.test(title);
}

export function creativeAccountLabel(categoryId: string): string {
  return categoryId === "autodesk" ? "Autodesk Account" : "Adobe Account";
}

/** Keep pulled system and guide sections out of the long description. */
export function creativeDetailWithoutPulledSections(html: string): string {
  return html
    .split(/(?=<h3\b)/i)
    .map((part) => part.trim())
    .filter(Boolean)
    .filter((part) => {
      const heading = part.match(/^<h3\b[^>]*>([\s\S]*?)<\/h3>/i)?.[1] ?? "";
      const text = heading.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      return !/yêu cầu hệ thống|hướng dẫn/i.test(text);
    })
    .join("");
}

export function creativeDetailHtml(input: {
  name: string;
  formLabel: string | null;
  channelLabel: string | null;
  termLabel: string | null;
  seats: string | null;
  activationLabel: string | null;
  receiveLabel: string;
  accountLabel: string;
  managed: boolean;
}): string {
  const licenseItems = [
    input.formLabel ? `<li><strong>Hình thức:</strong> ${input.formLabel}</li>` : "",
    input.channelLabel ? `<li><strong>Loại bản quyền:</strong> ${input.channelLabel}</li>` : "",
    input.termLabel ? `<li><strong>Thời hạn:</strong> ${input.termLabel}</li>` : "",
    input.seats ? `<li><strong>${creativeSeatLabel(input.seats)}:</strong> ${input.seats}</li>` : "",
    input.activationLabel ? `<li><strong>Kích hoạt:</strong> ${input.activationLabel}</li>` : "",
    `<li><strong>Hình thức nhận:</strong> ${input.receiveLabel}</li>`,
    `<li><strong>Tài khoản:</strong> ${input.accountLabel}</li>`,
  ]
    .filter(Boolean)
    .join("");
  const useNote = input.managed
    ? `${input.name} được KEYON tiếp nhận theo hình thức tư vấn. Trang này không tạo đơn thanh toán tự phục vụ và không tự động trừ tiền khi hết hạn.`
    : `${input.name} được thanh toán trên KEYON. Thông tin nhận gói được giao theo hình thức ${input.receiveLabel}.`;
  const termNote =
    input.formLabel === "Thuê bao"
      ? "Đây là gói thuê bao. Quyền sử dụng theo thời hạn đã chọn, không phải license mua một lần."
      : input.formLabel === "Mua một lần"
        ? "Đây là license mua một lần cho phiên bản đã ghi trên sản phẩm."
        : "Đối chiếu thời hạn và phạm vi sử dụng của gói trước khi đặt.";

  return `
<h3>Tóm tắt gói và bản quyền</h3>
<p>${useNote}</p>
<ul>${licenseItems}</ul>
<p>${termNote}</p>
<h3>Trước khi kích hoạt</h3>
<ul>
<li>Chuẩn bị ${input.accountLabel} dùng để nhận hoặc kích hoạt sản phẩm.</li>
<li>Đối chiếu thời hạn, phạm vi sử dụng và nền tảng của đúng gói đã chọn.</li>
<li>Làm theo hướng dẫn nhận ${input.receiveLabel.toLocaleLowerCase("vi")} trên ${input.accountLabel} và kiểm tra trạng thái kích hoạt sau khi đăng nhập.</li>
</ul>
`.trim();
}

export function creativeFallbackGuideHtml(name: string, accountLabel: string, managed: boolean): string {
  if (managed) {
    return `
<h3>Gửi yêu cầu</h3>
<p>Chọn gói ${name} và liên hệ KEYON để được tư vấn. Trang sản phẩm không tạo đơn thanh toán tự phục vụ.</p>
<h3>KEYON xác nhận</h3>
<p>KEYON kiểm tra gói, thời hạn và ${accountLabel} sẽ nhận quyền sử dụng.</p>
<h3>Nhận hướng dẫn</h3>
<p>Thông tin nhận gói được gửi theo hướng dẫn của đơn đã xác nhận.</p>
<h3>Đăng nhập và cài đặt</h3>
<p>Đăng nhập ${accountLabel}, cài phần mềm thuộc gói và kiểm tra trạng thái sử dụng.</p>
`.trim();
  }
  return `
<h3>Chuẩn bị tài khoản</h3>
<p>Chuẩn bị ${accountLabel} để nhận và kích hoạt ${name}.</p>
<h3>Nhận thông tin bản quyền</h3>
<p>Sau khi KEYON xử lý đơn, thông tin kích hoạt hoặc subscription được gửi theo hình thức nhận của gói.</p>
<h3>Cài đặt phần mềm</h3>
<p>Tải bộ cài từ nhà phát hành, đăng nhập ${accountLabel} và cài đúng sản phẩm đã chọn.</p>
<h3>Kiểm tra kích hoạt</h3>
<p>Mở phần mềm, vào phần tài khoản và xác nhận gói đã được kích hoạt trong thời hạn đã mua.</p>
`.trim();
}

/**
 * Compare products in the same creative category from catalog facts.
 * Hidden when the category has only one product.
 */
export function buildCreativeEditionCompare(
  currentSlug: string,
  editions: CreativeEditionSource[],
): SecurityEditionCompare | null {
  const current = editions.find((item) => item.slug === currentSlug);
  if (!current) return null;
  const pool = editions
    .filter((item) => item.slug && item.name)
    .sort((a, b) => a.name.localeCompare(b.name, "vi"));
  if (pool.length < 2) return null;

  const ordered = [current, ...pool.filter((item) => item.slug !== currentSlug)].slice(0, 4);
  const rows: SecurityEditionCompare["rows"] = [];

  const prices = ordered.map((item) => formatFromPrice(item.priceFromVnd));
  if (prices.some(Boolean)) rows.push({ label: "Giá từ", values: prices });

  const forms = ordered.map((item) => creativeLicenseForm(item.termLabel));
  if (forms.every(Boolean)) rows.push({ label: "Hình thức", values: forms });

  const terms = ordered.map((item) => item.termLabel?.trim() || null);
  if (terms.every(Boolean)) rows.push({ label: "Thời hạn", values: terms });

  const seats = ordered.map((item) => item.seatsLabel?.trim() || null);
  if (seats.every(Boolean)) rows.push({ label: "Phạm vi sử dụng", values: seats });

  const platforms = ordered.map((item) => item.platformsLabel?.trim() || null);
  if (platforms.every(Boolean)) rows.push({ label: "Nền tảng", values: platforms });

  const seen = new Set(rows.map((row) => norm(row.label)));
  for (const spec of current.specs) {
    const key = norm(spec.label);
    if (!key || seen.has(key) || SKIP_SPEC_LABELS.has(key) || isCreativeSystemSpecLabel(spec.label)) continue;
    const values = ordered.map((item) => specValue(item.specs, spec.label));
    if (values.some((value) => !value)) continue;
    seen.add(key);
    rows.push({ label: spec.label.trim(), values });
    if (rows.length >= 18) break;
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
    sharedFacts: [],
  };
}

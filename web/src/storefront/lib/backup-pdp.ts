import type { ShopCategoryId } from "@/storefront/components/shop/types";
import type { SecurityEditionCompare } from "@/storefront/components/pdp/types";
import { LICENSE_TERM_LABELS, LICENSE_TERMS, type LicenseTermCode } from "@/storefront/lib/license-catalog";

/** Backup & Storage PDP template applies only to the backup category. */
export function usesBackupPdpTemplate(categoryId: ShopCategoryId | string): boolean {
  return categoryId === "backup";
}

export const BACKUP_SERVICE_HREF = "/services/backup-disaster-recovery";
export const BACKUP_SERVICE_LABEL = "Backup & Disaster Recovery";

export type BackupPlanCompareSource = {
  id: string;
  name: string;
  priceVnd: number;
  licenseTerm?: string | null;
  planFit?: string | null;
  planSpecs: Array<{ label: string; value: string }>;
};

export type BackupEditionSource = {
  slug: string;
  name: string;
  features: string[];
  priceFromVnd: number | null;
  termLabel: string | null;
  planFit: string | null;
  planSpecs: Array<{ label: string; value: string }>;
};

function norm(value: string): string {
  return value.trim().toLowerCase();
}

function formatVndDigits(value: number): string {
  return Math.round(value).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

function formatFromPrice(value: number | null): string | null {
  if (value == null || !Number.isFinite(value)) return null;
  return `Từ ${formatVndDigits(value)} ₫`;
}

function isBareSpec(value: string): boolean {
  const text = value.trim();
  return !text || text === "—" || text === "-" || text === "–";
}

export function backupSpecFact(row: { label: string; value: string }): string {
  return isBareSpec(row.value) ? row.label.trim() : row.value.trim();
}

export function backupPlanName(name: string): string {
  const withoutTerm = name.replace(/\s*·\s*.+$/u, "").trim() || name;
  const pieces = withoutTerm.split(/\s+–\s+/u);
  const tail = pieces.length > 1 ? pieces[pieces.length - 1]!.trim() : "";
  return tail || withoutTerm;
}

export function backupTermLabel(code: string | null | undefined): string | null {
  if (!code || !(LICENSE_TERMS as readonly string[]).includes(code)) return null;
  return LICENSE_TERM_LABELS[code as LicenseTermCode];
}

export function backupPriceCycle(code: string | null | undefined): string {
  if (code === "1_MONTH") return "/tháng";
  if (code === "1_YEAR") return "/năm";
  return "";
}

export function backupTermMonths(code: string | null | undefined): number {
  if (code === "3_MONTHS") return 3;
  if (code === "6_MONTHS") return 6;
  if (code === "1_YEAR") return 12;
  if (code === "2_YEARS") return 24;
  if (code === "3_YEARS") return 36;
  return 1;
}

export function backupSpecValue(
  rows: Array<{ label: string; value: string }>,
  test: RegExp,
): string {
  const hit = rows.find((row) => test.test(row.label));
  return hit ? backupSpecFact(hit) : "";
}

export function backupWorkload(rows: Array<{ label: string; value: string }>): string {
  return backupSpecValue(rows, /workload|khối lượng|phạm vi bảo vệ/i);
}

export function backupStorage(rows: Array<{ label: string; value: string }>): string {
  return backupSpecValue(rows, /backup storage|dung lượng backup|dung lượng lưu/i);
}

export function isBackupAffirmative(value: string): boolean {
  return /^(có|có\*|yes)$/i.test(value.trim());
}

export function isBackupNegative(value: string): boolean {
  return /^(không|không gồm|no)$/i.test(value.trim());
}

export function isBackupSystemSpecLabel(label: string): boolean {
  return /^(hệ điều hành|cpu|ram|storage|ổ đĩa|dung lượng máy|gpu|màn hình|độ phân giải|bộ xử lý|bộ nhớ)\b/i.test(
    label.trim(),
  );
}

export function backupPlainTextLength(html: string): number {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim().length;
}

export function isBackupPurchaseGuideTitle(title: string): boolean {
  return /chọn gói|đăng ký|thanh toán|nhận thông tin|xử lý|kích hoạt|liên hệ/i.test(title);
}

export function backupFeatureParts(feature: string): { title: string; desc: string } {
  const parts = feature.split(/\s*[|]\s*/);
  return {
    title: (parts[0] ?? "").trim(),
    desc: parts.slice(1).join(" | ").trim(),
  };
}

export function backupAffirmativePlanFeatures(
  rows: Array<{ label: string; value: string }>,
  limit = 4,
): string[] {
  return rows
    .filter((row) => isBackupAffirmative(row.value) || isBareSpec(row.value))
    .filter((row) => !/workload|backup storage|dung lượng backup/i.test(row.label))
    .map((row) => row.label.trim())
    .filter(Boolean)
    .slice(0, limit);
}

/** Drop guide, scope, and system-requirement blocks already shown in their own sections. */
export function backupDetailWithoutPulledSections(html: string): string {
  return html
    .split(/(?=<h3\b)/i)
    .map((part) => part.trim())
    .filter(Boolean)
    .filter((part) => {
      const heading = part.match(/^<h3\b[^>]*>([\s\S]*?)<\/h3>/i)?.[1] ?? "";
      const text = heading.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      return !/yêu cầu hệ thống|hướng dẫn|quy trình đăng ký|quy trình triển khai|phạm vi gói/i.test(text);
    })
    .join("");
}

/** Hide internal pricing questions from the customer FAQ. */
export function backupStorefrontFaqs<T extends { question: string }>(faqs: T[]): T[] {
  return faqs.filter((faq) => !/giá vốn/i.test(faq.question));
}

export function backupDetailHtml(input: {
  name: string;
  planName: string;
  termLabel: string | null;
  workload: string;
  storage: string;
  planFit: string | null;
  receiveLabel: string;
  deliveryLabel: string;
  managed: boolean;
}): string {
  const scopeItems = [
    `<li><strong>Gói:</strong> ${input.planName}</li>`,
    input.termLabel ? `<li><strong>Thời hạn:</strong> ${input.termLabel}</li>` : "",
    input.workload ? `<li><strong>Workload:</strong> ${input.workload}</li>` : "",
    input.storage ? `<li><strong>Backup storage:</strong> ${input.storage}</li>` : "",
    input.planFit ? `<li><strong>Phù hợp với:</strong> ${input.planFit}</li>` : "",
    `<li><strong>Hình thức nhận:</strong> ${input.receiveLabel}</li>`,
    `<li><strong>Xử lý đơn:</strong> ${input.deliveryLabel}</li>`,
  ]
    .filter(Boolean)
    .join("");
  const useNote = input.managed
    ? `${input.name} được KEYON tiếp nhận theo hình thức tư vấn. Trang này không tạo đơn thanh toán tự phục vụ và không tự động trừ tiền khi hết hạn.`
    : `${input.name} được thanh toán trên KEYON. Sau khi thanh toán được xác nhận, KEYON xử lý đơn và gửi thông tin nhận gói theo hình thức đã ghi.`;

  return `
<h3>Phạm vi gói đang chọn</h3>
<p>${useNote}</p>
<ul>${scopeItems}</ul>
<p>Workload và backup storage đi theo gói đã chọn. Đối chiếu phạm vi đó trước khi đăng ký.</p>
`.trim();
}

export function backupFallbackGuideHtml(name: string, managed: boolean): string {
  if (managed) {
    return `
<h3>Gửi yêu cầu</h3>
<p>Chọn gói ${name} và liên hệ KEYON để được tư vấn. Trang sản phẩm không tạo đơn thanh toán tự phục vụ.</p>
<h3>KEYON xác nhận</h3>
<p>KEYON kiểm tra workload, backup storage và thời hạn của gói sẽ nhận.</p>
<h3>Nhận hướng dẫn</h3>
<p>Thông tin nhận gói được gửi theo hướng dẫn của đơn đã xác nhận.</p>
<h3>Kích hoạt</h3>
<p>Làm theo hướng dẫn kèm đơn để kích hoạt gói, rồi thiết lập backup trong phạm vi đã chọn.</p>
`.trim();
  }
  return `
<h3>Chọn gói</h3>
<p>Chọn gói ${name} theo workload và backup storage cần bảo vệ.</p>
<h3>Thanh toán</h3>
<p>Thanh toán đơn trên KEYON. Giá hiển thị là giá bán của gói đã chọn.</p>
<h3>KEYON xử lý đơn</h3>
<p>KEYON tiếp nhận và xử lý đơn sau khi thanh toán được xác nhận.</p>
<h3>Nhận thông tin gói</h3>
<p>Thông tin kích hoạt hoặc subscription được gửi theo hình thức nhận của gói đã mua.</p>
<h3>Kích hoạt và bắt đầu sao lưu</h3>
<p>Làm theo hướng dẫn kèm đơn để kích hoạt subscription, rồi thiết lập backup cho workload trong phạm vi gói.</p>
`.trim();
}

function comparablePlans(variants: BackupPlanCompareSource[], selectedId: string): BackupPlanCompareSource[] {
  const selected = variants.find((item) => item.id === selectedId) ?? variants[0];
  if (!selected) return [];
  const sameTerm = variants.filter(
    (item) => (item.licenseTerm || "") === (selected.licenseTerm || ""),
  );
  return sameTerm.length >= 2 ? sameTerm : variants;
}

/** Compare catalog plans of the current backup product. Hidden when only one plan is available. */
export function buildBackupPlanCompare(
  variants: BackupPlanCompareSource[],
  selectedId: string,
): SecurityEditionCompare | null {
  const plans = comparablePlans(variants, selectedId);
  if (plans.length < 2) return null;

  const rows: SecurityEditionCompare["rows"] = [];
  rows.push({
    label: "Giá",
    values: plans.map((item) => `${formatVndDigits(item.priceVnd)} ₫${backupPriceCycle(item.licenseTerm)}`),
  });

  const terms = plans.map((item) => backupTermLabel(item.licenseTerm));
  if (terms.every(Boolean)) rows.push({ label: "Thời hạn", values: terms });

  const fits = plans.map((item) => item.planFit?.trim() || null);
  if (fits.some(Boolean)) rows.push({ label: "Phù hợp với", values: fits });

  const labels: string[] = [];
  for (const plan of plans) {
    for (const spec of plan.planSpecs) {
      const label = spec.label.trim();
      if (!label || labels.some((item) => norm(item) === norm(label))) continue;
      labels.push(label);
    }
  }
  for (const label of labels) {
    rows.push({
      label,
      values: plans.map((plan) => {
        const hit = plan.planSpecs.find((row) => norm(row.label) === norm(label));
        return hit ? backupSpecFact(hit) : null;
      }),
    });
  }

  return {
    columns: plans.map((item) => ({
      slug: item.id,
      name: backupPlanName(item.name),
      featured: item.id === selectedId,
      href: `#goi-${item.id}`,
      features: backupAffirmativePlanFeatures(item.planSpecs, 5),
    })),
    rows,
    sharedFacts: [],
  };
}

/**
 * Compare backup products in the same category from catalog facts.
 * Hidden when the category has only one product.
 */
export function buildBackupEditionCompare(
  currentSlug: string,
  editions: BackupEditionSource[],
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

  const terms = ordered.map((item) => item.termLabel?.trim() || null);
  if (terms.every(Boolean)) rows.push({ label: "Thời hạn", values: terms });

  const workloads = ordered.map((item) => backupWorkload(item.planSpecs) || null);
  if (workloads.some(Boolean)) rows.push({ label: "Workload", values: workloads });

  const storages = ordered.map((item) => backupStorage(item.planSpecs) || null);
  if (storages.some(Boolean)) rows.push({ label: "Backup storage", values: storages });

  const fits = ordered.map((item) => item.planFit?.trim() || null);
  if (fits.some(Boolean)) rows.push({ label: "Phù hợp với", values: fits });

  const seen = new Set(rows.map((row) => norm(row.label)));
  for (const spec of current.planSpecs) {
    const key = norm(spec.label);
    if (!key || seen.has(key) || isBackupSystemSpecLabel(spec.label)) continue;
    const values = ordered.map((item) => {
      const hit = item.planSpecs.find((row) => norm(row.label) === key);
      return hit ? backupSpecFact(hit) : null;
    });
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

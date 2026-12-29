import type { ShopCategoryId } from "@/storefront/components/shop/types";
import type { SecurityEditionCompare } from "@/storefront/components/pdp/types";
import { LICENSE_TERM_LABELS, LICENSE_TERMS, type LicenseTermCode } from "@/storefront/lib/license-catalog";
import { demoteSecurityCmsHeadings } from "@/storefront/lib/security-pdp";
import { HOSTING_RENEW_SPEC } from "@/lib/hosting-price";

/** Plan PDP template for rented servers and web hosting. */
export function usesCloudPdpTemplate(categoryId: ShopCategoryId | string): boolean {
  return categoryId === "cloud" || categoryId === "hosting";
}

export const CLOUD_SERVICE_HREF = "/services/cloud-server";
export const CLOUD_SERVICE_LABEL = "Triển khai VPS & Máy chủ";

export type CloudPlanCompareSource = {
  id: string;
  name: string;
  priceVnd: number;
  licenseTerm?: string | null;
  planFit?: string | null;
  planSpecs: Array<{ label: string; value: string }>;
};

export type CloudEditionSource = {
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

export function cloudSpecFact(row: { label: string; value: string }): string {
  return isBareSpec(row.value) ? row.label.trim() : row.value.trim();
}

export function cloudSpecValue(
  rows: Array<{ label: string; value: string }>,
  test: RegExp,
): string {
  const hit = rows.find((row) => test.test(row.label.trim()));
  return hit ? cloudSpecFact(hit) : "";
}

export function cloudPlanName(name: string): string {
  const withoutTerm = name.replace(/\s*·\s*.+$/u, "").trim() || name;
  const stripped = withoutTerm.replace(/^(?:VPS Linux|VPS Windows|Dedicated Server|Web Hosting)\s+/i, "").trim();
  return stripped || withoutTerm;
}

export function cloudTermLabel(code: string | null | undefined): string | null {
  if (!code || !(LICENSE_TERMS as readonly string[]).includes(code)) return null;
  return LICENSE_TERM_LABELS[code as LicenseTermCode];
}

export function cloudPriceCycle(code: string | null | undefined): string {
  if (code === "1_MONTH") return "/tháng";
  if (code === "1_YEAR") return "/năm";
  return "";
}

export function cloudTermMonths(code: string | null | undefined): number {
  if (code === "3_MONTHS") return 3;
  if (code === "6_MONTHS") return 6;
  if (code === "1_YEAR") return 12;
  if (code === "2_YEARS") return 24;
  if (code === "3_YEARS") return 36;
  return 1;
}

/** Monthly equivalent for terms longer than one month. One-month terms have no separate equivalent. */
export function cloudMonthlyEquivalentVnd(priceVnd: number, licenseTerm: string | null | undefined): number | null {
  const months = cloudTermMonths(licenseTerm);
  if (months <= 1 || !Number.isFinite(priceVnd)) return null;
  return Math.round(priceVnd / months);
}

/** Amount saved versus paying the one-month price for every month in the term. */
export function cloudTermSavingVnd(
  priceVnd: number,
  licenseTerm: string | null | undefined,
  monthlyPriceVnd: number | null | undefined,
): number {
  const months = cloudTermMonths(licenseTerm);
  if (!monthlyPriceVnd || months <= 1) return 0;
  return monthlyPriceVnd * months - priceVnd;
}

const CLOUD_SPEC_LABELS: Record<string, string> = {
  storage: "Ổ cứng",
  bandwidth: "Băng thông",
  datacenter: "Khu vực đặt máy",
  virtualization: "Ảo hóa",
  provisioning: "Khởi tạo",
};

const CLOUD_SPEC_VALUES: Record<string, string> = {
  "virtual machine": "Máy ảo",
  "self-managed": "Khách tự quản trị",
  "self managed": "Khách tự quản trị",
};

/** Customer-facing Vietnamese for catalog spec labels and values that are still stored in English. */
export function localizeCloudSpecRow(row: { label: string; value: string }): { label: string; value: string } {
  const label = row.label.trim();
  const value = row.value.trim();
  return {
    label: CLOUD_SPEC_LABELS[label.toLowerCase()] ?? label,
    value: CLOUD_SPEC_VALUES[value.toLowerCase()] ?? value,
  };
}

const HOSTING_CARD_LABELS = [
  "Website",
  "Email",
  "Dung lượng",
  "Cơ sở dữ liệu",
  "CPU",
  "RAM",
  "SSL",
  "Sao lưu",
];

export const HOSTING_PLAN_ORDER = ["Starter", "Perso", "Startup", "Pro", "Performance 1"];

export function hostingCardSpecs(rows: Array<{ label: string; value: string }>) {
  return HOSTING_CARD_LABELS.flatMap((label) => {
    const hit = rows.find((row) => row.label.trim() === label && row.value.trim());
    return hit ? [{ label: hit.label.trim(), value: hit.value.trim() }] : [];
  });
}

/** Every customer-facing hosting feature, in catalog order. */
export function hostingFeatureSpecs(rows: Array<{ label: string; value: string }>) {
  return rows.flatMap((row) => {
    const label = row.label.trim();
    const value = row.value.trim();
    return label && value && label !== HOSTING_RENEW_SPEC ? [{ label, value }] : [];
  });
}

export function hostingPlanRank(name: string) {
  const index = HOSTING_PLAN_ORDER.indexOf(name);
  return index === -1 ? HOSTING_PLAN_ORDER.length : index;
}

export function cloudCpu(rows: Array<{ label: string; value: string }>): string {
  return cloudSpecValue(rows, /^(vcpu|cpu)\b/i);
}

export function cloudRam(rows: Array<{ label: string; value: string }>): string {
  return cloudSpecValue(rows, /^ram\b/i);
}

export function cloudStorage(rows: Array<{ label: string; value: string }>): string {
  return cloudSpecValue(rows, /^(storage|ổ cứng|dung lượng)\b/i);
}

export function cloudBandwidth(rows: Array<{ label: string; value: string }>): string {
  return cloudSpecValue(rows, /băng thông|bandwidth/i);
}

export function cloudOs(rows: Array<{ label: string; value: string }>): string {
  return cloudSpecValue(rows, /hệ điều hành|^os\b/i);
}

export function cloudPlanScope(rows: Array<{ label: string; value: string }>): string {
  return [cloudCpu(rows), cloudRam(rows), cloudStorage(rows)].filter(Boolean).join(" · ");
}

export function isCloudAffirmative(value: string): boolean {
  return /^(có|có\*|yes)$/i.test(value.trim());
}

export function isCloudNegative(value: string): boolean {
  return /^(không|không gồm|no)$/i.test(value.trim());
}

/** Server CPU and RAM are product facts, not client device requirements. */
export function isCloudSystemSpecLabel(label: string): boolean {
  return /^(yêu cầu hệ thống|hệ điều hành máy khách)\b/i.test(label.trim());
}

export function cloudPlainTextLength(html: string): number {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim().length;
}

export function isCloudPurchaseGuideTitle(title: string): boolean {
  return /chọn gói|đăng ký|thanh toán|nhận|xử lý|provision|kích hoạt|liên hệ|bàn giao/i.test(title);
}

export function cloudFeatureParts(feature: string): { title: string; desc: string } {
  const parts = feature.split(/\s*[|]\s*/);
  return {
    title: (parts[0] ?? "").trim(),
    desc: parts.slice(1).join(" | ").trim(),
  };
}

/** Drop guide and scope blocks already shown in their own section. */
export function cloudDetailWithoutPulledSections(html: string): string {
  return html
    .split(/(?=<h[23]\b)/i)
    .map((part) => part.trim())
    .filter(Boolean)
    .filter((part) => {
      const heading = part.match(/^<h[23]\b[^>]*>([\s\S]*?)<\/h[23]>/i)?.[1] ?? "";
      const text = heading.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      return !/hướng dẫn|quy trình đăng ký|quy trình triển khai|phạm vi gói/i.test(text);
    })
    .join("");
}

/** Read every guide step. CMS guides store steps as h2 or h3, and the first step must stay. */
export function parseCloudGuideSteps(html: string): Array<{ title: string; bodyHtml: string }> {
  const source = demoteSecurityCmsHeadings(demoteSecurityCmsHeadings(html));
  const chunks = source.split(/<h4\b[^>]*>/i);
  if (chunks.length < 3) return [];
  const steps: Array<{ title: string; bodyHtml: string }> = [];
  for (const chunk of chunks.slice(1)) {
    const close = chunk.search(/<\/h4>/i);
    if (close < 0) continue;
    const title = chunk
      .slice(0, close)
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const bodyHtml = chunk.slice(close + 5).trim();
    if (!title) continue;
    steps.push({ title, bodyHtml });
  }
  return steps.length >= 2 ? steps : [];
}

export function cloudDetailHtml(input: {
  name: string;
  planName: string;
  termLabel: string | null;
  cpu: string;
  ram: string;
  storage: string;
  bandwidth: string;
  planFit: string | null;
  receiveLabel: string;
  deliveryLabel: string;
  managed: boolean;
}): string {
  const scopeItems = [
    `<li><strong>Gói:</strong> ${input.planName}</li>`,
    input.termLabel ? `<li><strong>Thời hạn:</strong> ${input.termLabel}</li>` : "",
    input.cpu ? `<li><strong>CPU:</strong> ${input.cpu}</li>` : "",
    input.ram ? `<li><strong>RAM:</strong> ${input.ram}</li>` : "",
    input.storage ? `<li><strong>Storage:</strong> ${input.storage}</li>` : "",
    input.bandwidth ? `<li><strong>Băng thông:</strong> ${input.bandwidth}</li>` : "",
    input.planFit ? `<li><strong>Phù hợp với:</strong> ${input.planFit}</li>` : "",
    `<li><strong>Hình thức nhận:</strong> ${input.receiveLabel}</li>`,
    `<li><strong>Xử lý đơn:</strong> ${input.deliveryLabel}</li>`,
  ]
    .filter(Boolean)
    .join("");
  const useNote = input.managed
    ? `${input.name} được KEYON tiếp nhận theo hình thức tư vấn. Trang này không tạo đơn thanh toán tự phục vụ và không tự động trừ tiền khi hết hạn.`
    : `${input.name} được thanh toán trên KEYON. Sau khi thanh toán được xác nhận, KEYON khởi tạo máy và gửi thông tin truy cập theo hình thức đã ghi.`;

  return `
<h3>Phạm vi gói đang chọn</h3>
<p>${useNote}</p>
<ul>${scopeItems}</ul>
<p>CPU, RAM, storage và băng thông đi theo gói đã chọn. Khách tự quản trị hệ điều hành và phần mềm trên máy.</p>
`.trim();
}

export function cloudFallbackGuideHtml(name: string, managed: boolean): string {
  if (managed) {
    return `
<h3>Gửi yêu cầu</h3>
<p>Chọn gói ${name} và liên hệ KEYON để được tư vấn. Trang sản phẩm không tạo đơn thanh toán tự phục vụ.</p>
<h3>KEYON xác nhận</h3>
<p>KEYON kiểm tra cấu hình và thời hạn của gói sẽ nhận.</p>
<h3>Nhận thông tin truy cập</h3>
<p>Thông tin truy cập được gửi theo hướng dẫn của đơn đã xác nhận.</p>
<h3>Tự quản trị</h3>
<p>Khách tự quản trị hệ điều hành và phần mềm trên máy đã nhận.</p>
`.trim();
  }
  return `
<h3>Chọn gói</h3>
<p>Chọn gói ${name} theo CPU, RAM và storage.</p>
<h3>Cấu hình</h3>
<p>Chọn thời hạn, khu vực đặt máy và hệ điều hành trước khi thanh toán.</p>
<h3>Thanh toán</h3>
<p>Thanh toán đơn trên KEYON. Giá hiển thị là giá bán của gói và thời hạn đã chọn.</p>
<h3>KEYON xử lý đơn</h3>
<p>KEYON tiếp nhận và khởi tạo máy sau khi thanh toán được xác nhận.</p>
<h3>Nhận thông tin truy cập</h3>
<p>Thông tin truy cập chỉ hiện sau khi máy đã được xác minh sẵn sàng.</p>
<h3>Tự quản trị máy chủ</h3>
<p>Khách tự quản trị hệ điều hành, phần mềm và cấu hình trên máy. Gói không gồm quản trị hệ thống.</p>
`.trim();
}

function comparablePlans(variants: CloudPlanCompareSource[], selectedId: string): CloudPlanCompareSource[] {
  const selected = variants.find((item) => item.id === selectedId) ?? variants[0];
  if (!selected) return [];
  const sameTerm = variants.filter(
    (item) => (item.licenseTerm || "") === (selected.licenseTerm || ""),
  );
  if (sameTerm.every((item) => hostingPlanRank(cloudPlanName(item.name)) < HOSTING_PLAN_ORDER.length)) {
    return sameTerm.slice().sort(
      (left, right) => hostingPlanRank(cloudPlanName(left.name)) - hostingPlanRank(cloudPlanName(right.name)),
    );
  }
  return sameTerm;
}

/** Compare catalog plans of the current VPS or server product. Hidden when only one plan is available. */
export function buildCloudPlanCompare(
  variants: CloudPlanCompareSource[],
  selectedId: string,
): SecurityEditionCompare | null {
  const plans = comparablePlans(variants, selectedId);
  if (plans.length < 2) return null;

  const rows: SecurityEditionCompare["rows"] = [];
  rows.push({
    label: "Giá",
    values: plans.map((item) => `${formatVndDigits(item.priceVnd)} ₫${cloudPriceCycle(item.licenseTerm)}`),
  });

  const terms = plans.map((item) => cloudTermLabel(item.licenseTerm));
  if (terms.every(Boolean)) rows.push({ label: "Thời hạn", values: terms });

  const fits = plans.map((item) => item.planFit?.trim() || null);
  if (fits.some(Boolean)) rows.push({ label: "Phù hợp với", values: fits });

  const labels: string[] = [];
  for (const plan of plans) {
    for (const spec of plan.planSpecs) {
      const label = localizeCloudSpecRow(spec).label;
      if (!label || label === HOSTING_RENEW_SPEC || labels.some((item) => norm(item) === norm(label))) continue;
      labels.push(label);
    }
  }
  for (const label of labels) {
    rows.push({
      label,
      values: plans.map((plan) => {
        const hit = plan.planSpecs.find((row) => norm(localizeCloudSpecRow(row).label) === norm(label));
        return hit ? cloudSpecFact(localizeCloudSpecRow(hit)) : null;
      }),
    });
  }

  return {
    columns: plans.map((item) => ({
      slug: item.id,
      name: cloudPlanName(item.name),
      featured: item.id === selectedId,
      href: `#goi-${item.id}`,
      features: [],
    })),
    rows,
    sharedFacts: [],
  };
}

function editionCpu(item: CloudEditionSource): string | null {
  return cloudCpu(item.planSpecs) || null;
}

/**
 * Compare VPS and server products in the same category from catalog facts.
 * Hidden when the category has only one product.
 */
export function buildCloudEditionCompare(
  currentSlug: string,
  editions: CloudEditionSource[],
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

  const systems = ordered.map((item) => cloudOs(item.planSpecs) || null);
  if (systems.some(Boolean)) rows.push({ label: "Hệ điều hành", values: systems });

  const cpus = ordered.map((item) => editionCpu(item));
  if (cpus.some(Boolean)) rows.push({ label: "CPU", values: cpus });

  const rams = ordered.map((item) => cloudRam(item.planSpecs) || null);
  if (rams.some(Boolean)) rows.push({ label: "RAM", values: rams });

  const storages = ordered.map((item) => cloudStorage(item.planSpecs) || null);
  if (storages.some(Boolean)) rows.push({ label: "Ổ cứng", values: storages });

  const bandwidths = ordered.map((item) => cloudBandwidth(item.planSpecs) || null);
  if (bandwidths.some(Boolean)) rows.push({ label: "Băng thông", values: bandwidths });

  const fits = ordered.map((item) => item.planFit?.trim() || null);
  if (fits.some(Boolean)) rows.push({ label: "Phù hợp với", values: fits });

  const seen = new Set(rows.map((row) => norm(row.label)));
  seen.add("vcpu");
  seen.add("cpu");
  seen.add("storage");
  seen.add("ổ cứng");
  for (const spec of current.planSpecs) {
    const localized = localizeCloudSpecRow(spec);
    const key = norm(localized.label);
    if (!key || seen.has(key) || seen.has(norm(spec.label))) continue;
    const values = ordered.map((item) => {
      const hit = item.planSpecs.find((row) => norm(localizeCloudSpecRow(row).label) === key || norm(row.label) === norm(spec.label));
      return hit ? cloudSpecFact(localizeCloudSpecRow(hit)) : null;
    });
    if (values.some((value) => !value)) continue;
    seen.add(key);
    rows.push({ label: localized.label, values });
    if (rows.length >= 16) break;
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

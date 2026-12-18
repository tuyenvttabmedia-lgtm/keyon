/**
 * Phase E2 — PDP information helpers (presentation only).
 * Prefer omitting uncertain fields over inventing commercial claims.
 */

import type { resolveLicensePresentation } from "@/storefront/lib/license-catalog";

type LicensePresentation = ReturnType<typeof resolveLicensePresentation>;

export function hasHtmlContent(raw: string | null | undefined): boolean {
  if (!raw?.trim()) return false;
  const text = raw
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > 0;
}

/** Honest commercial process for Mode B — no SLA / discount / capacity claims. */
export const BUSINESS_COMMERCIAL_STEPS: { title: string; body: string }[] = [
  {
    title: "Gửi yêu cầu",
    body: "Cho KEYON biết sản phẩm, số lượng và nhu cầu triển khai qua form báo giá.",
  },
  {
    title: "Xác nhận phạm vi",
    body: "KEYON phản hồi theo dữ liệu sản phẩm và khả năng cung cấp thực tế — không cam kết SLA cố định trên trang này.",
  },
  {
    title: "Chốt và thanh toán",
    body: "Khi hai bên thống nhất, đơn hàng được xử lý theo quy trình thanh toán KEYON.",
  },
  {
    title: "Bàn giao",
    body: "License hoặc nội dung bàn giao được gửi theo hình thức của từng sản phẩm đã chốt.",
  },
];

/**
 * Subscription facts safe to show for Mode C.
 * Omits fields that would contradict managed-subscription reality.
 */
export function subscriptionFactRows(input: {
  license: LicensePresentation;
  fulfillmentStrategy?: string | null;
  deliveryLabel?: string | null;
  licenseModel?: string | null;
}): { label: string; value: string }[] {
  const rows: { label: string; value: string }[] = [];
  const managed = input.fulfillmentStrategy === "MANAGED_SUBSCRIPTION";

  if (input.license.termLabel) {
    rows.push({ label: "Thời hạn", value: input.license.termLabel });
  }
  if (input.license.seats) {
    rows.push({ label: "Phạm vi sử dụng", value: input.license.seats });
  }
  if (input.license.channelLabel) {
    rows.push({ label: "Kênh license", value: input.license.channelLabel });
  }
  // Prefer fulfillment / delivery labels over raw licenseModel (often inconsistent).
  if (input.deliveryLabel?.trim()) {
    rows.push({ label: "Hình thức nhận", value: input.deliveryLabel.trim() });
  }
  if (managed) {
    rows.push({
      label: "Gia hạn",
      value:
        "Theo hướng dẫn KEYON khi gần hết hạn — không tự động trừ tiền trên trang này.",
    });
  } else if (input.license.activationLabel) {
    rows.push({ label: "Kích hoạt", value: input.license.activationLabel });
  }
  if (input.license.platformLabels.length) {
    rows.push({
      label: "Nền tảng",
      value: input.license.platformLabels.join(", "),
    });
  }
  return rows;
}

export function hasLicenseFacts(license: LicensePresentation): boolean {
  return Boolean(
    license.channelLabel ||
      license.termLabel ||
      license.seats ||
      license.activationLabel ||
      license.regionLabel ||
      license.platformLabels.length ||
      license.languageLabel ||
      license.accountRequired ||
      license.transferPolicy ||
      license.upgradePolicy,
  );
}

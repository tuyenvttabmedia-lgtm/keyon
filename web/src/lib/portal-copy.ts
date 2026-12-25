export function portalCustomerActionError(error: string | null | undefined) {
  const value = (error ?? "").trim();
  if (!value) return "Chưa thực hiện được thao tác trên máy";
  if (value === "Unauthorized") return "Phiên đăng nhập đã hết. Đăng nhập lại để tiếp tục.";
  if (value === "Too many requests") return "Bạn thao tác quá nhanh. Thử lại sau ít phút.";
  if (value === "Thao tác vòng đời máy đang tắt") {
    return "Thao tác trên máy đang do KEYON xử lý. Gửi yêu cầu hỗ trợ trong giờ làm việc.";
  }
  if (value === "Gia hạn live đang tắt") {
    return "Gia hạn tự động đang do KEYON xử lý. Nếu đơn đã thanh toán, KEYON sẽ cập nhật hạn dùng trong giờ làm việc.";
  }
  if (value === "Cấp phát live đang tắt") {
    return "Cấp phát máy đang do KEYON xử lý. KEYON sẽ ghi nhận máy trong giờ làm việc.";
  }
  if (value === "SKU này chưa nằm trong danh sách cấp phát live") {
    return "Gói này đang do KEYON cấp phát. KEYON sẽ xử lý đơn trong giờ làm việc.";
  }
  if (value === "Cài lại máy đang tắt." || value === "Cài lại máy chưa được mở trên máy thật.") {
    return "Cài lại máy cần KEYON xác nhận vì thao tác sẽ xóa dữ liệu. Gửi yêu cầu hỗ trợ trong giờ làm việc.";
  }
  if (/[A-Za-z]{3,}/.test(value) && !/[À-ỹ]/.test(value)) {
    return "Chưa thực hiện được thao tác. Liên hệ hỗ trợ KEYON trong giờ làm việc.";
  }
  return value;
}

export function portalAuthHref(
  path: "/login" | "/register" | "/forgot-password" | "/reset-password",
  next: string | null,
) {
  if (!next) return path;
  return `${path}?next=${encodeURIComponent(next)}`;
}

export function portalQueryMatch(query: string, ...parts: Array<string | null | undefined>) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return parts
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
    .includes(q);
}

export function portalProductHref(storefront: string, slug: string, variantId?: string | null) {
  const base = `${storefront.replace(/\/$/, "")}/products/${slug}`;
  return variantId ? `${base}?variant=${encodeURIComponent(variantId)}` : base;
}

export const PORTAL_PURCHASE_TAKE = 120;
export const PORTAL_CLOUD_ORDER_TAKE = 120;
export const PORTAL_TICKET_TAKE = 80;
export const PORTAL_NOTIFICATION_TAKE = 80;
export const PORTAL_ACTIVITY_TAKE = 80;
export const PORTAL_SERVICE_TAKE = 120;
export const PORTAL_PENDING_TAKE = 40;

export function portalListCapped(count: number, take: number) {
  return count >= take;
}

export function portalListHref(path: string, opts?: { view?: string | null; q?: string | null }) {
  const params = new URLSearchParams();
  const view = (opts?.view ?? "").trim();
  if (view) params.set("view", view);
  const q = (opts?.q ?? "").trim();
  if (q) params.set("q", q);
  const suffix = params.toString();
  return suffix ? `${path}?${suffix}` : path;
}

export function portalNotificationTarget(href: string | null | undefined, storefront: string) {
  const value = (href ?? "").trim();
  if (!value) return null;
  if (value.startsWith("/account/tickets")) return { href: "/support", external: false };
  if (value.startsWith("/account/orders")) return { href: "/billing", external: false };
  if (value.startsWith("/account/notifications")) return { href: "/notifications", external: false };
  if (value.startsWith("/account/")) return { href: `${storefront}${value}`, external: true };
  if (value.startsWith("/") && !value.startsWith("//")) return { href: value, external: false };
  return null;
}

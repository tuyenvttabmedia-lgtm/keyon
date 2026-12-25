export function portalCustomerActionError(error: string | null | undefined) {
  const value = (error ?? "").trim();
  if (!value) return "Chưa thực hiện được thao tác trên máy";
  if (value === "Unauthorized") return "Phiên đăng nhập đã hết. Đăng nhập lại để tiếp tục.";
  if (value === "Too many requests") return "Bạn thao tác quá nhanh. Thử lại sau ít phút.";
  if (value === "Thao tác vòng đời máy đang tắt") {
    return "Thao tác trên máy chưa khả dụng lúc này. Liên hệ hỗ trợ KEYON trong giờ làm việc.";
  }
  if (value === "Gia hạn live đang tắt") {
    return "Gia hạn tự động chưa khả dụng lúc này. Nếu đơn đã thanh toán, KEYON sẽ xử lý trong giờ làm việc.";
  }
  if (value === "Cấp phát live đang tắt") {
    return "Cấp phát máy chưa khả dụng lúc này. KEYON sẽ xử lý đơn trong giờ làm việc.";
  }
  return value;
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

import { cloudCategoryHrefForSlug, isRetiredCloudProductSlug } from "@/lib/cloud-product-pages";

export function portalCustomerActionError(error: string | null | undefined) {
  const value = (error ?? "").trim();
  if (!value) return "Chưa thực hiện được thao tác trên máy";
  if (/cloudnest|ovh|giá vốn|cao hơn giá bán/i.test(value)) return "KEYON đang xử lý thao tác này. Vui lòng thử lại sau hoặc liên hệ hỗ trợ.";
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

const INTERNAL_OPERATIONS = new Set(["PROVISION", "SYNC", "CATALOG_SYNC", "RENEW", "HANDOFF_BACKFILL", "READY_CHECK", "FX_REFRESH"]);

/** Notes of internal operations carry provider and cost details meant for staff. */
export function portalOperationMessage(row: { type: string; status: string; safeErrorMessage?: string | null }) {
  if (!row.safeErrorMessage) return null;
  if (!INTERNAL_OPERATIONS.has(row.type)) return portalCustomerActionError(row.safeErrorMessage);
  if (row.status === "SUCCEEDED") return null;
  if (row.type === "RENEW") {
    return row.status === "FAILED"
      ? "Gia hạn chưa hoàn tất. KEYON đang kiểm tra và sẽ xử lý tiếp."
      : "KEYON đang xác nhận kết quả gia hạn.";
  }
  if (row.type === "PROVISION") return "KEYON đang xử lý việc cấp dịch vụ cho bạn.";
  return "KEYON đang xử lý thao tác này.";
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
  if (isRetiredCloudProductSlug(slug)) return `${storefront.replace(/\/$/, "")}${cloudCategoryHrefForSlug(slug)}`;
  const base = `${storefront.replace(/\/$/, "")}/products/${slug}`;
  return variantId ? `${base}?variant=${encodeURIComponent(variantId)}` : base;
}

/** Opens the cloud configure step for one plan and term. Domain and SSL stay on the product page. */
export function portalConfigureHref(
  storefront: string,
  slug: string,
  plan: string,
  variantId?: string | null,
) {
  const base = `${storefront.replace(/\/$/, "")}/products/${slug}/configure`;
  const query = new URLSearchParams();
  if (plan.trim()) query.set("plan", plan.trim());
  if (variantId) query.set("variant", variantId);
  const suffix = query.toString();
  return suffix ? `${base}?${suffix}` : base;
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

export function portalTicketStatusLabel(status: string | null | undefined) {
  if (status === "OPEN") return "Mới mở";
  if (status === "IN_PROGRESS") return "Đang xử lý";
  if (status === "RESOLVED") return "Đã xử lý";
  if (status === "CLOSED") return "Đã đóng";
  return "Đã ghi nhận";
}

export function portalTicketRelatedToService(
  ticket: { orderId: string | null; subject: string; body: string },
  service: { orderId: string; name: string; sku: string },
) {
  if (ticket.orderId) return ticket.orderId === service.orderId;
  const haystack = `${ticket.subject} ${ticket.body}`.toLowerCase();
  return haystack.includes(service.name.toLowerCase()) || haystack.includes(service.sku.toLowerCase());
}

export function portalSafeOrderId(value: string | null | undefined) {
  const raw = (value ?? "").trim();
  return /^[a-z0-9_-]{8,64}$/i.test(raw) ? raw : "";
}

export function portalSupportPrefix(topic: string | null | undefined) {
  if (topic === "dns") return "[DNS]";
  if (topic === "ssl") return "[SSL]";
  if (topic === "hosting") return "[Hosting]";
  if (topic === "dedicated") return "[Dedicated]";
  if (topic === "public-cloud") return "[Public Cloud]";
  if (topic === "vps" || topic === "reinstall") return "[VPS]";
  return "";
}

export function portalTicketServiceHref(subject: string | null | undefined) {
  const value = (subject ?? "").trim();
  if (value.startsWith("[DNS]")) return "/dns";
  if (value.startsWith("[SSL]")) return "/ssl";
  if (value.startsWith("[Hosting]")) return "/hosting/websites";
  if (value.startsWith("[Dedicated]")) return "/dedicated";
  if (value.startsWith("[Public Cloud]")) return "/public-cloud";
  if (value.startsWith("[VPS]")) return "/servers";
  return "/support";
}

export function portalTicketSupportHref(orderId: string | null | undefined) {
  const order = portalSafeOrderId(orderId);
  return order ? `/support?order=${encodeURIComponent(order)}` : "/support";
}

export function portalListHref(
  path: string,
  opts?: { view?: string | null; q?: string | null; topic?: string | null; order?: string | null },
) {
  const params = new URLSearchParams();
  const view = (opts?.view ?? "").trim();
  if (view) params.set("view", view);
  const q = (opts?.q ?? "").trim();
  if (q) params.set("q", q);
  const topic = (opts?.topic ?? "").trim();
  if (topic) params.set("topic", topic);
  const order = portalSafeOrderId(opts?.order);
  if (order) params.set("order", order);
  const suffix = params.toString();
  return suffix ? `${path}?${suffix}` : path;
}

export function portalNotificationTarget(href: string | null | undefined, storefront: string) {
  const value = (href ?? "").trim();
  if (!value) return null;
  if (value.startsWith("/account/tickets")) {
    try {
      const url = new URL(value, "https://keyon.vn");
      const orderId = portalSafeOrderId(url.searchParams.get("orderId") || url.searchParams.get("order"));
      return { href: orderId ? `/support?order=${encodeURIComponent(orderId)}` : "/support", external: false };
    } catch {
      return { href: "/support", external: false };
    }
  }
  if (value.startsWith("/account/orders/")) {
    const orderId = portalSafeOrderId(value.slice("/account/orders/".length).split(/[/?#]/)[0]);
    return { href: orderId ? `/billing?order=${encodeURIComponent(orderId)}` : "/billing", external: false };
  }
  if (value.startsWith("/account/orders")) return { href: "/billing", external: false };
  if (value.startsWith("/account/notifications")) return { href: "/notifications", external: false };
  if (value.startsWith("/account/assets")) return { href: `${storefront}${value}`, external: true };
  if (value.startsWith("/account/")) return { href: `${storefront}${value}`, external: true };
  if (value.startsWith("/") && !value.startsWith("//")) return { href: value, external: false };
  return null;
}

import { CLOUDOPS_VN_PRODUCT_SLUGS } from "@/lib/cloudops-vn-public";

export const CLOUDOPS_PORTAL_COOKIE = "keyon_vps_session";
export const CLOUDOPS_PORTAL_AUDIENCE = "vps";

export function cloudOpsStorefrontOrigin() {
  return (process.env.NEXT_PUBLIC_APP_URL ?? "https://keyon.vn").replace(/\/$/, "") || "https://keyon.vn";
}

export function cloudOpsPortalOrigin() {
  return (process.env.CLOUDOPS_PORTAL_URL ?? "https://vps.keyon.vn").replace(/\/$/, "") || "https://vps.keyon.vn";
}

export function cloudOpsPortalHost() {
  try {
    return new URL(cloudOpsPortalOrigin()).hostname.toLowerCase();
  } catch {
    return "vps.keyon.vn";
  }
}

export function isCloudOpsPortalHost(host: string | null | undefined) {
  const value = (host ?? "").split(":")[0]?.trim().toLowerCase();
  return Boolean(value) && value === cloudOpsPortalHost();
}

const PORTAL_PATH = /^\/(?:[a-z0-9-]+(?:\/[a-z0-9-]+)*)?$/;

export function safePortalReturnPath(value: string | null | undefined) {
  const raw = (value ?? "").trim();
  if (!raw || raw.startsWith("//") || raw.includes("\\") || raw.includes("://")) return "/";
  try {
    const url = new URL(raw, "https://vps.keyon.vn");
    if (url.origin !== "https://vps.keyon.vn") return "/";
    const pathname = url.pathname.replace(/\/+$/, "") || "/";
    if (pathname === "/auth/callback" || pathname.startsWith("/vps") || !PORTAL_PATH.test(pathname)) return "/";
    const params = new URLSearchParams();
    const view = url.searchParams.get("view");
    if (
      view === "active" ||
      view === "expiring" ||
      view === "expired" ||
      view === "open" ||
      view === "failed" ||
      view === "paid" ||
      view === "pending" ||
      view === "unpaid" ||
      view === "unread" ||
      view === "read" ||
      view === "done"
    ) {
      params.set("view", view);
    }
    const q = (url.searchParams.get("q") ?? "").replace(/[\u0000-\u001f]/g, "").trim().slice(0, 80);
    if (q) params.set("q", q);
    const topic = (url.searchParams.get("topic") ?? "").trim();
    if (topic === "dns" || topic === "ssl" || topic === "hosting" || topic === "reinstall" || topic === "vps" || topic === "dedicated" || topic === "public-cloud") {
      params.set("topic", topic);
    }
    const order = (url.searchParams.get("order") ?? "").trim();
    if (/^[a-z0-9_-]{8,64}$/i.test(order)) params.set("order", order);
    const query = params.toString();
    return query ? `${pathname}?${query}` : pathname;
  } catch {
    return "/";
  }
}

export function portalLoginNext(returnPath?: string | null) {
  const safe = safePortalReturnPath(returnPath);
  if (safe === "/") return "/portal/vps";
  return `/portal/vps?to=${encodeURIComponent(safe)}`;
}

export function safePortalLoginNext(value: string | null | undefined) {
  const raw = (value ?? "").trim();
  if (raw === "/portal/vps") return "/portal/vps";
  const configure = Object.values(CLOUDOPS_VN_PRODUCT_SLUGS).find((slug) => raw === `/products/${slug}/configure`);
  if (configure) return `/products/${configure}/configure`;
  if (!raw.startsWith("/portal/vps?")) return null;
  try {
    const url = new URL(raw, "https://keyon.vn");
    if (url.pathname !== "/portal/vps") return null;
    const to = safePortalReturnPath(url.searchParams.get("to"));
    if (to === "/") return "/portal/vps";
    return `/portal/vps?to=${encodeURIComponent(to)}`;
  } catch {
    return null;
  }
}

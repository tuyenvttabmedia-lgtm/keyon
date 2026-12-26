import { cloudOpsStorefrontOrigin, portalLoginNext } from "@/lib/cloudops-portal";

export function portalBrowserReturnPath() {
  if (typeof window === "undefined") return "/";
  const path = `${window.location.pathname}${window.location.search}`;
  if (path === "/vps" || path === "/vps/") return "/";
  if (path.startsWith("/vps/")) return path.slice(4) || "/";
  return path || "/";
}

export function portalClientLoginHref() {
  return `${cloudOpsStorefrontOrigin()}/login?next=${encodeURIComponent(portalLoginNext(portalBrowserReturnPath()))}`;
}

export function redirectPortalLoginIfUnauthorized(status: number) {
  if (status !== 401 || typeof window === "undefined") return false;
  window.location.href = portalClientLoginHref();
  return true;
}

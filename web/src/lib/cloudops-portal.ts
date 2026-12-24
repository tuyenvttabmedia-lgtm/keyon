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

export function safePortalLoginNext(value: string | null | undefined) {
  return value === "/portal/vps" ? "/portal/vps" : null;
}

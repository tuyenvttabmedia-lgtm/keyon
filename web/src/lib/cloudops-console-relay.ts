import { cloudOpsPortalHost } from "@/lib/cloudops-portal";

/** Browser path. nginx forwards this websocket to the machine console. */
export const CLOUDOPS_CONSOLE_RELAY_PATH = "/api/vps/console-relay";

export const CLOUDOPS_CONSOLE_VENDOR = {
  "jquery.min.js": "/vendor/jquery/jquery.min.js",
  "jquery-ui.min.js": "/vendor/jquery/jquery-ui.min.js",
  "wmks-2.2.1.js": "/vendor/wmks/wmks-2.2.1.js",
} as const;

export type CloudOpsConsoleVendorName = keyof typeof CLOUDOPS_CONSOLE_VENDOR;

export function isCloudOpsConsoleVendorName(name: string): name is CloudOpsConsoleVendorName {
  return Object.hasOwn(CLOUDOPS_CONSOLE_VENDOR, name);
}

function allowedConsoleHost(hostname: string) {
  const allowed = new Set(["vps.keyon.vn", "keyon.vn", "localhost", "127.0.0.1", cloudOpsPortalHost()]);
  return allowed.has(hostname);
}

/** Same-origin websocket URL. The upstream console host stays on the server. */
export function cloudOpsConsoleRelayUrl(req: Request) {
  const host = (req.headers.get("x-forwarded-host") || req.headers.get("host") || "").split(",")[0]?.trim() ?? "";
  const hostname = host.split(":")[0]?.toLowerCase() ?? "";
  if (!host || !allowedConsoleHost(hostname)) return null;
  const forwarded = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const local = hostname === "localhost" || hostname === "127.0.0.1";
  const secure = forwarded ? forwarded === "https" : !local;
  return `${secure ? "wss" : "ws"}://${host}${CLOUDOPS_CONSOLE_RELAY_PATH}`;
}

import { NextResponse } from "next/server";
import { cloudOpsPortalOrigin, cloudOpsStorefrontOrigin } from "@/lib/cloudops-portal";
import { clientIp } from "@/server/auth/sessions";
import {
  consumePortalTicket,
  issuePortalSession,
  portalSessionCookie,
} from "@/server/cloudops/portal-session";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code") ?? "";
  const user = await consumePortalTicket(code);
  if (!user) {
    return NextResponse.redirect(`${cloudOpsStorefrontOrigin()}/login?next=${encodeURIComponent("/portal/vps")}`);
  }
  const issued = await issuePortalSession({
    userId: user.id,
    parentJti: user.parentJti,
    userAgent: req.headers.get("user-agent"),
    ip: clientIp(req),
  });
  if (!issued) {
    return NextResponse.redirect(`${cloudOpsStorefrontOrigin()}/login?next=${encodeURIComponent("/portal/vps")}`);
  }
  const response = NextResponse.redirect(new URL("/", cloudOpsPortalOrigin()));
  const cookie = portalSessionCookie(issued.token);
  response.cookies.set(cookie);
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  response.headers.set("Cache-Control", "no-store");
  return response;
}

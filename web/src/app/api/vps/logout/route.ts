import { NextResponse } from "next/server";
import { cloudOpsStorefrontOrigin } from "@/lib/cloudops-portal";
import { CLOUDOPS_PORTAL_COOKIE } from "@/lib/cloudops-portal";
import { revokeAuthSessionByJti } from "@/server/auth/sessions";
import { readPortalSession } from "@/server/cloudops/portal-session";

export async function POST() {
  const session = await readPortalSession();
  if (session?.jti) {
    await revokeAuthSessionByJti(session.jti).catch(() => undefined);
  }
  if (session?.parentJti) {
    await revokeAuthSessionByJti(session.parentJti).catch(() => undefined);
  }
  const response = NextResponse.redirect(
    new URL(`/login?next=${encodeURIComponent("/portal/vps")}`, cloudOpsStorefrontOrigin()),
    303,
  );
  response.cookies.set({
    name: CLOUDOPS_PORTAL_COOKIE,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}

import { NextResponse } from "next/server";
import { readSession } from "@/lib/auth";
import { cloudOpsPortalOrigin, cloudOpsStorefrontOrigin, portalLoginNext, safePortalReturnPath } from "@/lib/cloudops-portal";
import { createPortalTicket } from "@/server/cloudops/portal-session";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const session = await readSession();
  const storefront = cloudOpsStorefrontOrigin();
  const to = safePortalReturnPath(new URL(req.url).searchParams.get("to"));
  if (!session) {
    return NextResponse.redirect(`${storefront}/login?next=${encodeURIComponent(portalLoginNext(to))}`);
  }
  const code = await createPortalTicket(session.id, session.jti);
  const target = new URL("/auth/callback", cloudOpsPortalOrigin());
  target.searchParams.set("code", code);
  if (to !== "/") target.searchParams.set("to", to);
  return NextResponse.redirect(target);
}

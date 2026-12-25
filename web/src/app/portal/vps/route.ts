import { NextResponse } from "next/server";
import { readSession } from "@/lib/auth";
import { cloudOpsPortalOrigin, cloudOpsStorefrontOrigin } from "@/lib/cloudops-portal";
import { createPortalTicket } from "@/server/cloudops/portal-session";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await readSession();
  const storefront = cloudOpsStorefrontOrigin();
  if (!session) {
    return NextResponse.redirect(`${storefront}/login?next=${encodeURIComponent("/portal/vps")}`);
  }
  const code = await createPortalTicket(session.id, session.jti);
  const target = new URL("/auth/callback", cloudOpsPortalOrigin());
  target.searchParams.set("code", code);
  return NextResponse.redirect(target);
}

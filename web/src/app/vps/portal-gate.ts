import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cloudOpsStorefrontOrigin, portalLoginNext } from "@/lib/cloudops-portal";
import { readPortalSession } from "@/server/cloudops/portal-session";

export async function requirePortalPage() {
  const session = await readPortalSession();
  const storefront = cloudOpsStorefrontOrigin();
  if (!session) {
    const returnPath = (await headers()).get("x-keyon-portal-path");
    redirect(`${storefront}/login?next=${encodeURIComponent(portalLoginNext(returnPath))}`);
  }
  return { session, storefront };
}

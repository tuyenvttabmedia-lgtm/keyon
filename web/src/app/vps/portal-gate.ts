import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cloudOpsStorefrontOrigin, portalLoginNext } from "@/lib/cloudops-portal";
import { readPortalSession } from "@/server/cloudops/portal-session";
import { customerHasCloudPortalAccess } from "@/server/cloudops/access";

export async function requirePortalPage() {
  const session = await readPortalSession();
  const storefront = cloudOpsStorefrontOrigin();
  if (!session) {
    const returnPath = (await headers()).get("x-keyon-portal-path");
    redirect(`${storefront}/login?next=${encodeURIComponent(portalLoginNext(returnPath))}`);
  }
  const allowed = await customerHasCloudPortalAccess({ id: session.id, email: session.email });
  if (!allowed) redirect(`${storefront}/account`);
  return { session, storefront };
}

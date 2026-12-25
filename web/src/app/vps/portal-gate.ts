import { redirect } from "next/navigation";
import { cloudOpsStorefrontOrigin } from "@/lib/cloudops-portal";
import { readPortalSession } from "@/server/cloudops/portal-session";

export async function requirePortalPage() {
  const session = await readPortalSession();
  const storefront = cloudOpsStorefrontOrigin();
  if (!session) redirect(`${storefront}/login?next=${encodeURIComponent("/portal/vps")}`);
  return { session, storefront };
}

import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { noindexMetadata } from "@/server/seo/noindex";
import { readPortalSession } from "@/server/cloudops/portal-session";
import { countCustomerCloudServices, customerHasCloudPortalAccess } from "@/server/cloudops/access";
import { countPortalHostingPurchases, countPortalUnreadNotifications } from "@/server/cloudops/portal-account";
import { cloudOpsStorefrontOrigin, portalLoginNext } from "@/lib/cloudops-portal";
import { PortalChrome } from "./portal-chrome";

export const dynamic = "force-dynamic";

export const metadata: Metadata = noindexMetadata("Cloud Portal KEYON");

export default async function VpsPortalLayout({ children }: { children: React.ReactNode }) {
  const session = await readPortalSession();
  if (!session) {
    const returnPath = (await headers()).get("x-keyon-portal-path");
    redirect(`${cloudOpsStorefrontOrigin()}/login?next=${encodeURIComponent(portalLoginNext(returnPath))}`);
  }
  const displayName = session.name?.trim() || session.email;
  const actor = { id: session.id, email: session.email };
  const allowed = await customerHasCloudPortalAccess(actor);
  if (!allowed) redirect(`${cloudOpsStorefrontOrigin()}/account`);
  const [allVps, activeVps, expiringVps, dedicated, hostingPaid, unreadNotifications] = await Promise.all([
    countCustomerCloudServices(actor, { family: "VPS" }),
    countCustomerCloudServices(actor, { family: "VPS", active: true }),
    countCustomerCloudServices(actor, { family: "VPS", expiringDays: 7 }),
    countCustomerCloudServices(actor, { family: "DEDICATED" }),
    countPortalHostingPurchases(actor, true),
    countPortalUnreadNotifications(session.id),
  ]);
  const expiredVps = Math.max(0, allVps - activeVps);
  return (
    <PortalChrome
      displayName={displayName}
      storefront={cloudOpsStorefrontOrigin()}
      unreadNotifications={unreadNotifications}
      counts={{
        all: allVps,
        active: activeVps,
        expiring: expiringVps,
        expired: expiredVps,
        dedicated,
        hosting: hostingPaid,
        notifications: unreadNotifications,
      }}
    >
      {children}
    </PortalChrome>
  );
}

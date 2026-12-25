import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { noindexMetadata } from "@/server/seo/noindex";
import { readPortalSession } from "@/server/cloudops/portal-session";
import { loadPortalDashboard } from "@/server/cloudops/portal-dashboard";
import { countPortalUnreadNotifications, loadPortalHostingPurchases } from "@/server/cloudops/portal-account";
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
  const [data, hosting, unreadNotifications] = await Promise.all([
    loadPortalDashboard(actor),
    loadPortalHostingPurchases(actor),
    countPortalUnreadNotifications(session.id),
  ]);
  const vps = data.machines.filter((machine) => machine.family === "VPS");
  return (
    <PortalChrome
      displayName={displayName}
      storefront={cloudOpsStorefrontOrigin()}
      unreadNotifications={unreadNotifications}
      counts={{
        all: vps.length,
        active: vps.filter((machine) => machine.active).length,
        expiring: vps.filter((machine) => machine.active && machine.daysLeft <= 7).length,
        hosting: hosting.filter((row) => row.paid).length,
        notifications: unreadNotifications,
      }}
    >
      {children}
    </PortalChrome>
  );
}

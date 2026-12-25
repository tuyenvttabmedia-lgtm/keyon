import type { Metadata } from "next";
import { noindexMetadata } from "@/server/seo/noindex";
import { cloudOpsStorefrontOrigin } from "@/lib/cloudops-portal";
import { readPortalSession } from "@/server/cloudops/portal-session";
import { loadPortalDashboard } from "@/server/cloudops/portal-dashboard";
import { PortalChrome } from "./portal-chrome";

export const dynamic = "force-dynamic";

export const metadata: Metadata = noindexMetadata("VPS KEYON");

export default async function VpsPortalLayout({ children }: { children: React.ReactNode }) {
  const session = await readPortalSession();
  if (!session) return children;
  const displayName = session.name?.trim() || session.email;
  const data = await loadPortalDashboard({ id: session.id, email: session.email });
  const vps = data.machines.filter((machine) => machine.family === "VPS");
  return (
    <PortalChrome
      storefront={cloudOpsStorefrontOrigin()}
      displayName={displayName}
      counts={{
        all: vps.length,
        active: vps.filter((machine) => machine.active).length,
        expiring: vps.filter((machine) => machine.active && machine.daysLeft <= 7).length,
      }}
    >
      {children}
    </PortalChrome>
  );
}

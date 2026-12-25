import type { Metadata } from "next";
import { noindexMetadata } from "@/server/seo/noindex";
import { cloudOpsStorefrontOrigin } from "@/lib/cloudops-portal";
import { readPortalSession } from "@/server/cloudops/portal-session";
import { PortalChrome } from "./portal-chrome";

export const dynamic = "force-dynamic";

export const metadata: Metadata = noindexMetadata("VPS KEYON");

export default async function VpsPortalLayout({ children }: { children: React.ReactNode }) {
  const session = await readPortalSession();
  if (!session) return children;
  const displayName = session.name?.trim() || session.email;
  return (
    <PortalChrome storefront={cloudOpsStorefrontOrigin()} displayName={displayName}>
      {children}
    </PortalChrome>
  );
}

import { redirect } from "next/navigation";
import { cloudOpsStorefrontOrigin } from "@/lib/cloudops-portal";
import { readPortalSession } from "@/server/cloudops/portal-session";
import { loadHostingCatalog } from "@/server/cloudops/hosting-catalog";
import { HostingCreate } from "./hosting-create";

export const dynamic = "force-dynamic";

export default async function VpsHostingNewPage() {
  const session = await readPortalSession();
  const storefront = cloudOpsStorefrontOrigin();
  if (!session) redirect(`${storefront}/login?next=${encodeURIComponent("/portal/vps")}`);
  const catalog = await loadHostingCatalog();
  return <HostingCreate catalog={catalog} storefront={storefront} />;
}

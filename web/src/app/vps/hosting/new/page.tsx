import { requirePortalPage } from "../../portal-gate";
import { loadHostingCatalog } from "@/server/cloudops/hosting-catalog";
import { HostingCreate } from "./hosting-create";

export const dynamic = "force-dynamic";

export default async function VpsHostingNewPage() {
  const { storefront } = await requirePortalPage();
  const catalog = await loadHostingCatalog();
  return <HostingCreate catalog={catalog} storefront={storefront} />;
}

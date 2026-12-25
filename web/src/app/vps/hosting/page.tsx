import { redirect } from "next/navigation";
import { cloudOpsStorefrontOrigin } from "@/lib/cloudops-portal";
import { readPortalSession } from "@/server/cloudops/portal-session";
import { HostingBoard } from "./hosting-board";

export const dynamic = "force-dynamic";

export default async function VpsHostingPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const session = await readPortalSession();
  const storefront = cloudOpsStorefrontOrigin();
  if (!session) redirect(`${storefront}/login?next=${encodeURIComponent("/portal/vps")}`);
  const { q } = await searchParams;
  return <HostingBoard services={[]} storefront={storefront} initialQuery={(q ?? "").trim()} />;
}

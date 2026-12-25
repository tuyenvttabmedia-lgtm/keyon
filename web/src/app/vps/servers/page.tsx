import { redirect } from "next/navigation";
import { cloudOpsStorefrontOrigin } from "@/lib/cloudops-portal";
import { readPortalSession } from "@/server/cloudops/portal-session";
import { loadPortalDashboard } from "@/server/cloudops/portal-dashboard";
import { ServersBoard } from "./servers-board";

export const dynamic = "force-dynamic";

export default async function VpsServersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; view?: string }>;
}) {
  const session = await readPortalSession();
  const storefront = cloudOpsStorefrontOrigin();
  if (!session) {
    redirect(`${storefront}/login?next=${encodeURIComponent("/portal/vps")}`);
  }
  const { q, view } = await searchParams;
  const data = await loadPortalDashboard({ id: session.id, email: session.email });
  const initialView = view === "active" || view === "expiring" ? view : "all";
  return (
    <ServersBoard
      machines={data.machines.filter((machine) => machine.family === "VPS")}
      storefront={storefront}
      initialQuery={(q ?? "").trim()}
      initialView={initialView}
    />
  );
}

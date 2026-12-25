import { requirePortalPage } from "../portal-gate";
import { loadPortalDashboard } from "@/server/cloudops/portal-dashboard";
import { listCustomerPendingCloudOrders } from "@/server/cloudops/access";
import { cloudOrderPaymentLabel } from "@/lib/cloudops-labels";
import { ServersBoard } from "./servers-board";

export const dynamic = "force-dynamic";

export default async function VpsServersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; view?: string }>;
}) {
  const { session, storefront } = await requirePortalPage();
  const { q, view } = await searchParams;
  const actor = { id: session.id, email: session.email };
  const [data, pending] = await Promise.all([loadPortalDashboard(actor), listCustomerPendingCloudOrders(actor)]);
  const initialView = view === "active" || view === "expiring" ? view : "all";
  return (
    <ServersBoard
      machines={data.machines.filter((machine) => machine.family === "VPS")}
      pendingOrders={pending
        .filter((item) => !item.cloudService)
        .map((item) => ({
          id: item.order.id,
          code: item.order.code,
          statusLabel: cloudOrderPaymentLabel(item.order.status, item.order.paidAt),
          paid: Boolean(item.order.paidAt) || item.order.status === "PAID" || item.order.status === "FULFILLING",
        }))}
      storefront={storefront}
      initialQuery={(q ?? "").trim()}
      initialView={initialView}
    />
  );
}

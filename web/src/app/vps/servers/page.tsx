import { requirePortalPage } from "../portal-gate";
import { loadPortalDashboard } from "@/server/cloudops/portal-dashboard";
import { countCustomerCloudServices, listCustomerPendingCloudOrders } from "@/server/cloudops/access";
import { cloudOrderPaymentLabel } from "@/lib/cloudops-labels";
import { PORTAL_PENDING_TAKE, PORTAL_SERVICE_TAKE, portalListCapped } from "@/lib/portal-copy";
import { portalPlanLabel } from "@/server/cloudops/portal-view";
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
  const [data, pending, vpsTotal, activeVps, expiringVps, runningVps, stoppedVps] = await Promise.all([
    loadPortalDashboard(actor),
    listCustomerPendingCloudOrders(actor),
    countCustomerCloudServices(actor, { family: "VPS" }),
    countCustomerCloudServices(actor, { family: "VPS", active: true }),
    countCustomerCloudServices(actor, { family: "VPS", expiringDays: 7 }),
    countCustomerCloudServices(actor, { family: "VPS", providerState: "running" }),
    countCustomerCloudServices(actor, { family: "VPS", providerState: "stopped" }),
  ]);
  const initialView = view === "active" || view === "expiring" || view === "expired" ? view : "all";
  const expiredVps = Math.max(0, vpsTotal - activeVps);
  const machines = data.machines.filter((machine) => machine.family === "VPS");
  return (
    <ServersBoard
      machines={machines}
      pendingOrders={pending
        .filter((item) => !item.cloudService)
        .map((item) => ({
          id: item.order.id,
          code: item.order.code,
          statusLabel: cloudOrderPaymentLabel(item.order.status, item.order.paidAt),
          paid: Boolean(item.order.paidAt) || item.order.status === "PAID" || item.order.status === "FULFILLING",
          plan: portalPlanLabel(item.variant.product.name, item.variant.name),
          sku: item.variant.sku,
        }))}
      storefront={storefront}
      initialQuery={(q ?? "").trim()}
      initialView={initialView}
      listCapped={portalListCapped(data.services.length, PORTAL_SERVICE_TAKE)}
      pendingCapped={portalListCapped(pending.length, PORTAL_PENDING_TAKE)}
      totals={{ all: vpsTotal, active: activeVps, expiring: expiringVps, expired: expiredVps, running: runningVps, stopped: stoppedVps }}
    />
  );
}

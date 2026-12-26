import { requirePortalPage } from "../portal-gate";
import { loadHostingCatalog } from "@/server/cloudops/hosting-catalog";
import { countPortalHostingPurchases, loadPortalHostingPurchases } from "@/server/cloudops/portal-account";
import { PORTAL_PURCHASE_TAKE, portalListCapped } from "@/lib/portal-copy";
import { HostingBoard } from "./hosting-board";

export const dynamic = "force-dynamic";

export default async function VpsHostingPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; view?: string }>;
}) {
  const { session, storefront } = await requirePortalPage();
  const { q, view } = await searchParams;
  const initialView = view === "paid" || view === "pending" ? view : "all";
  const actor = { id: session.id, email: session.email };
  const [purchases, catalog, hostingTotal, hostingPaid, hostingPending] = await Promise.all([
    loadPortalHostingPurchases(actor),
    loadHostingCatalog(),
    countPortalHostingPurchases(actor),
    countPortalHostingPurchases(actor, true),
    countPortalHostingPurchases(actor, false),
  ]);
  return (
    <HostingBoard
      storefront={storefront}
      initialQuery={(q ?? "").trim()}
      initialView={initialView}
      catalogOpen={catalog.length > 0}
      listCapped={portalListCapped(purchases.length, PORTAL_PURCHASE_TAKE)}
      totals={{ all: hostingTotal, paid: hostingPaid, pending: hostingPending }}
      services={purchases.map((row) => ({
        id: row.id,
        name: row.name,
        code: row.orderCode,
        plan: row.plan,
        sku: row.sku,
        domain: "Gửi tên miền qua yêu cầu Hosting",
        status: row.paid ? "paid" : "pending",
        statusLabel: row.paid ? "Đã thanh toán" : row.statusLabel,
        expiresLabel: row.paid ? "Theo thời hạn đã mua" : "Chờ thanh toán",
        orderId: row.orderId,
        paid: row.paid,
      }))}
    />
  );
}

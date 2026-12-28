import { requirePortalPage } from "../portal-gate";
import { loadHostingCatalog } from "@/server/cloudops/hosting-catalog";
import { countPortalHostingPurchases, loadPortalHostingDetails, loadPortalHostingPurchases } from "@/server/cloudops/portal-account";
import { cloudFamilyLifecycleLabel } from "@/server/cloudops/family";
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
  const details = await loadPortalHostingDetails(purchases);
  return (
    <HostingBoard
      storefront={storefront}
      initialQuery={(q ?? "").trim()}
      initialView={initialView}
      catalogOpen={catalog.length > 0}
      listCapped={portalListCapped(purchases.length, PORTAL_PURCHASE_TAKE)}
      totals={{ all: hostingTotal, paid: hostingPaid, pending: hostingPending }}
      services={purchases.map((row) => {
        const detail = details.get(row.id);
        const service = detail?.service ?? null;
        return {
          id: row.id,
          name: row.name,
          code: row.orderCode,
          plan: row.plan,
          sku: row.sku,
          domain: detail?.domain || "Gửi tên miền qua yêu cầu Hosting",
          status: row.paid ? "paid" : "pending",
          statusLabel: service
            ? cloudFamilyLifecycleLabel({ family: "HOSTING", status: service.status, expiresAt: service.expiresAt }) ?? "Đang dùng"
            : row.paid
              ? detail ? "Đang cấp phát" : "Đã thanh toán"
              : row.statusLabel,
          expiresLabel: service
            ? service.expiresAt.toLocaleDateString("vi-VN")
            : row.paid ? "Theo thời hạn đã mua" : "Chờ thanh toán",
          orderId: row.orderId,
          paid: row.paid,
          serviceId: service?.id ?? null,
        };
      })}
    />
  );
}

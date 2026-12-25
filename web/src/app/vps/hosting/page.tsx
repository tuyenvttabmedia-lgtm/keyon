import { requirePortalPage } from "../portal-gate";
import { loadHostingCatalog } from "@/server/cloudops/hosting-catalog";
import { loadPortalHostingPurchases } from "@/server/cloudops/portal-account";
import { HostingBoard } from "./hosting-board";

export const dynamic = "force-dynamic";

export default async function VpsHostingPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { session, storefront } = await requirePortalPage();
  const { q } = await searchParams;
  const [purchases, catalog] = await Promise.all([
    loadPortalHostingPurchases({ id: session.id, email: session.email }),
    loadHostingCatalog(),
  ]);
  return (
    <HostingBoard
      storefront={storefront}
      initialQuery={(q ?? "").trim()}
      catalogOpen={catalog.length > 0}
      services={purchases.map((row) => ({
        id: row.id,
        name: row.name,
        code: row.orderCode,
        plan: row.plan,
        domain: "Chưa gắn tên miền",
        status: row.paid ? "active" : "pending",
        statusLabel: row.paid ? "Đã thanh toán" : row.statusLabel,
        expiresLabel: "Theo đơn hàng",
        daysLeft: 0,
        orderId: row.orderId,
        paid: row.paid,
      }))}
    />
  );
}

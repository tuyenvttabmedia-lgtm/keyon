import Link from "next/link";
import { CreditCard, Receipt, Wallet } from "lucide-react";
import { requirePortalPage } from "../portal-gate";
import {
  countPortalBillingOrders,
  loadPortalCloudOrders,
  loadPortalDomainPurchases,
  loadPortalHostingPurchases,
  loadPortalSslPurchases,
  sumPortalPaidBilling,
} from "@/server/cloudops/portal-account";
import { cloudOrderPaymentLabel } from "@/lib/cloudops-labels";
import { PORTAL_CLOUD_ORDER_TAKE, PORTAL_PURCHASE_TAKE, portalListCapped, portalSafeOrderId } from "@/lib/portal-copy";
import {
  CARD_META_CLASS,
  EMPTY_BODY_CLASS,
  EMPTY_TITLE_CLASS,
  INLINE_PRICE_CLASS,
  LINK_ACCENT_CLASS,
  TAB_ACTIVE_CLASS,
  TAB_CLASS,
  TABLE_CELL_CLASS,
  TABLE_HEADER_CLASS,
} from "@/storefront/typography";
import { CARD_PORTAL } from "@/storefront/effects";
import { PortalKpi, PortalPageHeader } from "../portal-ui";

export const dynamic = "force-dynamic";

export default async function VpsBillingPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; view?: string; order?: string }>;
}) {
  const { session, storefront } = await requirePortalPage();
  const { q, view, order } = await searchParams;
  const query = (q ?? "").trim().toLowerCase();
  const requestedOrder = portalSafeOrderId(order);
  const actor = { id: session.id, email: session.email };
  const [cloudOrders, hosting, domains, ssl, orderTotal, paid, unpaid, paidTotal] = await Promise.all([
    loadPortalCloudOrders(actor),
    loadPortalHostingPurchases(actor),
    loadPortalDomainPurchases(actor),
    loadPortalSslPurchases(actor),
    countPortalBillingOrders(actor),
    countPortalBillingOrders(actor, true),
    countPortalBillingOrders(actor, false),
    sumPortalPaidBilling(actor),
  ]);
  const extra = [...hosting, ...domains, ...ssl];
  const merged = new Map<
    string,
    {
      id: string;
      code: string;
      createdAt: Date;
      createdLabel: string;
      status: string;
      paid: boolean;
      paidAt: Date | null;
      totalVnd: number;
      kind: string;
    }
  >();
  for (const order of cloudOrders) {
    merged.set(order.id, order);
  }
  for (const row of extra) {
    const existing = merged.get(row.orderId);
    const catalogKind = `${row.plan} · Mã gói ${row.sku}`;
    if (existing) {
      if (!existing.kind.toLowerCase().includes(row.sku.toLowerCase()) && !existing.kind.toLowerCase().includes(row.name.toLowerCase())) {
        existing.kind = `${existing.kind} · ${catalogKind}`;
      }
      continue;
    }
    merged.set(row.orderId, {
      id: row.orderId,
      code: row.orderCode,
      createdAt: row.createdAt,
      createdLabel: row.createdLabel,
      status: row.status,
      paid: row.paid,
      paidAt: row.paidAt,
      totalVnd: row.totalVnd,
      kind: catalogKind,
    });
  }
  const allOrders = [...merged.values()].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  const viewed =
    view === "paid" ? allOrders.filter((order) => order.paid) : view === "unpaid" ? allOrders.filter((order) => !order.paid) : allOrders;
  const scoped = requestedOrder ? viewed.filter((row) => row.id === requestedOrder) : viewed;
  const orders = scoped.filter((row) => {
    if (!query) return true;
    const payment = cloudOrderPaymentLabel(row.status, row.paid ? row.paidAt : null).toLowerCase();
    return row.code.toLowerCase().includes(query) || row.kind.toLowerCase().includes(query) || payment.includes(query);
  });
  const tabHref = (next?: "paid" | "unpaid") => {
    const params = new URLSearchParams();
    if (next) params.set("view", next);
    if (query) params.set("q", q?.trim() ?? "");
    if (requestedOrder) params.set("order", requestedOrder);
    const suffix = params.toString();
    return suffix ? `/billing?${suffix}` : "/billing";
  };
  return (
    <div className="space-y-5">
      <PortalPageHeader
        icon={CreditCard}
        title="Đơn hàng & thanh toán"
        lead="Theo dõi đơn VPS, gia hạn, Hosting, tên miền, SSL và trạng thái thanh toán."
        action={{ href: `${storefront}/account/orders`, label: "Xem đơn trên KEYON", external: true }}
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <PortalKpi icon={Receipt} tone="bg-sky-50 text-sky-700" label="Tổng đơn" value={orderTotal} href="/billing" />
        <PortalKpi icon={Wallet} tone="bg-emerald-50 text-emerald-700" label="Đã thanh toán" value={paid} href="/billing?view=paid" />
        <PortalKpi icon={CreditCard} tone="bg-amber-50 text-amber-700" label="Chưa thanh toán" value={unpaid} href="/billing?view=unpaid" />
        <PortalKpi icon={Wallet} tone="bg-violet-50 text-violet-700" label="Giá trị đã thanh toán" value={`${paidTotal.toLocaleString("vi-VN")} ₫`} href="/billing?view=paid" />
      </div>
      {requestedOrder ? (
        <p className={CARD_META_CLASS}>
          Đang xem đơn đã chọn.{" "}
          <Link href="/billing" className={LINK_ACCENT_CLASS}>
            Xem tất cả đơn
          </Link>
        </p>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <Link href={tabHref()} className={view !== "paid" && view !== "unpaid" ? TAB_ACTIVE_CLASS : TAB_CLASS}>
          Tất cả
        </Link>
        <Link href={tabHref("paid")} className={view === "paid" ? TAB_ACTIVE_CLASS : TAB_CLASS}>
          Đã thanh toán
        </Link>
        <Link href={tabHref("unpaid")} className={view === "unpaid" ? TAB_ACTIVE_CLASS : TAB_CLASS}>
          Chưa thanh toán
        </Link>
      </div>
      <section className={CARD_PORTAL}>
        {orderTotal === 0 ? (
          <>
            <p className={EMPTY_TITLE_CLASS}>Chưa có đơn dịch vụ</p>
            <p className={`mt-2 ${EMPTY_BODY_CLASS}`}>Đơn sẽ hiện tại đây sau khi bạn đặt mua trên KEYON.</p>
            <div className="mt-4 flex flex-wrap gap-4">
              <Link href="/buy" className={LINK_ACCENT_CLASS}>
                Đặt mua dịch vụ
              </Link>
              <Link href="/support" className={LINK_ACCENT_CLASS}>
                Hỗ trợ kỹ thuật
              </Link>
            </div>
          </>
        ) : orders.length === 0 ? (
          <>
            <p className={EMPTY_TITLE_CLASS}>{requestedOrder && !query ? "Không tìm thấy đơn đã chọn" : "Không có đơn khớp bộ lọc"}</p>
            <p className={`mt-2 ${EMPTY_BODY_CLASS}`}>
              {requestedOrder && !query ? "Đơn đã chọn sẽ hiện tại đây nếu thuộc tài khoản đang đăng nhập." : "Thử lại với mã đơn, tên dịch vụ, mã gói hoặc nhóm thanh toán khác."}
            </p>
            <Link href="/billing" className={`mt-4 inline-flex ${LINK_ACCENT_CLASS}`}>
              Xem tất cả đơn
            </Link>
          </>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left">
              <thead>
                <tr className="border-b border-border">
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Mã đơn</th>
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Dịch vụ</th>
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Ngày tạo</th>
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Thanh toán</th>
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Số tiền</th>
                  <th className={`py-2 ${TABLE_HEADER_CLASS}`}>Chi tiết</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order.id} className="border-b border-border/70">
                    <td className={`py-3 pr-3 ${TABLE_CELL_CLASS}`}>{order.code}</td>
                    <td className={`py-3 pr-3 ${CARD_META_CLASS}`}>{order.kind}</td>
                    <td className={`py-3 pr-3 ${CARD_META_CLASS}`}>{order.createdLabel}</td>
                    <td className={`py-3 pr-3 ${TABLE_CELL_CLASS}`}>{cloudOrderPaymentLabel(order.status, order.paid ? order.paidAt : null)}</td>
                    <td className={`py-3 pr-3 ${INLINE_PRICE_CLASS}`}>{order.totalVnd.toLocaleString("vi-VN")} ₫</td>
                    <td className="py-3">
                      <a
                        href={order.paid ? `${storefront}/account/orders/${order.id}` : `${storefront}/checkout/${order.id}`}
                        className={LINK_ACCENT_CLASS}
                      >
                        {order.paid ? "Xem đơn" : "Thanh toán"}
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {portalListCapped(cloudOrders.length, PORTAL_CLOUD_ORDER_TAKE) ||
        portalListCapped(hosting.length, PORTAL_PURCHASE_TAKE) ||
        portalListCapped(domains.length, PORTAL_PURCHASE_TAKE) ||
        portalListCapped(ssl.length, PORTAL_PURCHASE_TAKE) ? (
          <p className={`mt-3 ${CARD_META_CLASS}`}>Đang hiện các đơn mới nhất.</p>
        ) : null}
      </section>
    </div>
  );
}

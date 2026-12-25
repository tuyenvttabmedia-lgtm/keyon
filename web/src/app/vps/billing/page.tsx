import { CreditCard, Receipt, Wallet } from "lucide-react";
import { requirePortalPage } from "../portal-gate";
import { loadPortalDashboard } from "@/server/cloudops/portal-dashboard";
import { cloudOrderPaymentLabel } from "@/lib/cloudops-labels";
import { CARD_META_CLASS, EMPTY_BODY_CLASS, EMPTY_TITLE_CLASS, INLINE_PRICE_CLASS, LINK_ACCENT_CLASS, TABLE_CELL_CLASS, TABLE_HEADER_CLASS } from "@/storefront/typography";
import { CARD_PORTAL } from "@/storefront/effects";
import { PortalKpi, PortalPageHeader } from "../portal-ui";

export const dynamic = "force-dynamic";

export default async function VpsBillingPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { session, storefront } = await requirePortalPage();
  const { q } = await searchParams;
  const query = (q ?? "").trim().toLowerCase();
  const data = await loadPortalDashboard({ id: session.id, email: session.email });
  const orders = data.orders.filter((order) => !query || order.code.toLowerCase().includes(query));
  const paid = data.orders.filter((order) => order.paid).length;
  const unpaid = data.orders.length - paid;
  const total = data.orders.reduce((sum, order) => sum + order.totalVnd, 0);
  return (
    <div className="space-y-5">
      <PortalPageHeader
        icon={CreditCard}
        title="Đơn hàng & thanh toán"
        lead="Theo dõi đơn dịch vụ cloud, trạng thái thanh toán và mở chi tiết đơn trên KEYON."
        action={{ href: `${storefront}/account/orders`, label: "Xem đơn trên KEYON", external: true }}
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <PortalKpi icon={Receipt} tone="bg-sky-50 text-sky-700" label="Tổng đơn cloud" value={data.orders.length} />
        <PortalKpi icon={Wallet} tone="bg-emerald-50 text-emerald-700" label="Đã thanh toán" value={paid} />
        <PortalKpi icon={CreditCard} tone="bg-amber-50 text-amber-700" label="Chưa thanh toán" value={unpaid} />
        <PortalKpi icon={Wallet} tone="bg-violet-50 text-violet-700" label="Tổng giá trị đơn" value={`${total.toLocaleString("vi-VN")} ₫`} />
      </div>
      <section className={CARD_PORTAL}>
        {data.orders.length === 0 ? (
          <>
            <p className={EMPTY_TITLE_CLASS}>Chưa có đơn dịch vụ cloud</p>
            <p className={`mt-2 ${EMPTY_BODY_CLASS}`}>Đơn sẽ hiện tại đây sau khi bạn đặt mua trên KEYON.</p>
          </>
        ) : orders.length === 0 ? (
          <>
            <p className={EMPTY_TITLE_CLASS}>Không có đơn khớp từ khóa</p>
            <p className={`mt-2 ${EMPTY_BODY_CLASS}`}>Thử lại với mã đơn khác.</p>
          </>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left">
              <thead>
                <tr className="border-b border-border">
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Mã đơn</th>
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
                    <td className={`py-3 pr-3 ${CARD_META_CLASS}`}>{order.createdLabel}</td>
                    <td className={`py-3 pr-3 ${TABLE_CELL_CLASS}`}>{cloudOrderPaymentLabel(order.status, order.paidAt)}</td>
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
      </section>
    </div>
  );
}

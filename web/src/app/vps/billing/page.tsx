import { redirect } from "next/navigation";
import { cloudOpsStorefrontOrigin } from "@/lib/cloudops-portal";
import { readPortalSession } from "@/server/cloudops/portal-session";
import { loadPortalDashboard } from "@/server/cloudops/portal-dashboard";
import { CARD_META_CLASS, CARD_TITLE_CLASS, EMPTY_BODY_CLASS, INLINE_PRICE_CLASS, LINK_ACCENT_CLASS, SECTION_TITLE_CLASS, TABLE_CELL_CLASS, TABLE_HEADER_CLASS } from "@/storefront/typography";
import { CARD_PORTAL } from "@/storefront/effects";

export const dynamic = "force-dynamic";

export default async function VpsBillingPage() {
  const session = await readPortalSession();
  const storefront = cloudOpsStorefrontOrigin();
  if (!session) {
    redirect(`${storefront}/login?next=${encodeURIComponent("/portal/vps")}`);
  }
  const data = await loadPortalDashboard({ id: session.id, email: session.email });
  return (
    <div className="space-y-6">
      <h1 className={SECTION_TITLE_CLASS}>Hóa đơn và thanh toán</h1>
      <section className={CARD_PORTAL}>
        <h2 className={CARD_TITLE_CLASS}>Đơn dịch vụ cloud</h2>
        {data.orders.length === 0 ? (
          <p className={`mt-4 ${EMPTY_BODY_CLASS}`}>Chưa có đơn dịch vụ cloud trên tài khoản này.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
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
                {data.orders.map((order) => (
                  <tr key={order.id} className="border-b border-border/70">
                    <td className={`py-3 pr-3 ${TABLE_CELL_CLASS}`}>{order.code}</td>
                    <td className={`py-3 pr-3 ${CARD_META_CLASS}`}>{order.createdLabel}</td>
                    <td className={`py-3 pr-3 ${TABLE_CELL_CLASS}`}>{order.paid ? "Đã thanh toán" : "Chưa thanh toán"}</td>
                    <td className={`py-3 pr-3 ${INLINE_PRICE_CLASS}`}>{order.totalVnd.toLocaleString("vi-VN")} ₫</td>
                    <td className="py-3">
                      <a href={`${storefront}/account/orders/${order.id}`} className={LINK_ACCENT_CLASS}>
                        Xem đơn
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

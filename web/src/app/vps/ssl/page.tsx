import { CalendarClock, Lock, ShieldCheck } from "lucide-react";
import { requirePortalPage } from "../portal-gate";
import { loadPortalCatalogOffers, loadPortalSslPurchases } from "@/server/cloudops/portal-account";
import { CARD_META_CLASS, CARD_PRICE_CLASS, CARD_TITLE_CLASS, CTA_COMPACT_CLASS, LINK_ACCENT_CLASS, TABLE_CELL_CLASS, TABLE_HEADER_CLASS } from "@/storefront/typography";
import { CARD_PORTAL } from "@/storefront/effects";
import { PortalEmptyPanel, PortalKpi, PortalPageHeader, PortalQuickGrid } from "../portal-ui";
import { Globe, Headphones } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function VpsSslPage() {
  const { session, storefront } = await requirePortalPage();
  const actor = { id: session.id, email: session.email };
  const [purchases, offers] = await Promise.all([loadPortalSslPurchases(actor), loadPortalCatalogOffers("ssl")]);
  const paid = purchases.filter((row) => row.paid).length;
  return (
    <div className="space-y-5">
      <PortalPageHeader
        icon={Lock}
        title="Chứng chỉ SSL"
        lead="Theo dõi đơn chứng chỉ SSL đã đặt. Cài đặt và gia hạn chứng chỉ trên portal chưa khả dụng."
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <PortalKpi icon={Lock} tone="bg-sky-50 text-sky-700" label="Đơn SSL" value={purchases.length} />
        <PortalKpi icon={ShieldCheck} tone="bg-emerald-50 text-emerald-700" label="Đã thanh toán" value={paid} />
        <PortalKpi icon={CalendarClock} tone="bg-amber-50 text-amber-700" label="Chờ thanh toán" value={purchases.length - paid} />
        <PortalKpi icon={Lock} tone="bg-violet-50 text-violet-700" label="Cài đặt chứng chỉ" value="Chưa khả dụng" />
      </div>
      {purchases.length === 0 ? (
        <PortalEmptyPanel
          title="Chưa có đơn chứng chỉ SSL"
          body="Đơn SSL sẽ hiện tại đây sau khi bạn đặt trên KEYON. Cài đặt chứng chỉ trên portal chưa khả dụng."
          links={[
            { href: "/support", label: "Hỗ trợ kỹ thuật" },
            { href: "/domains", label: "Xem tên miền" },
          ]}
        />
      ) : (
        <section className={CARD_PORTAL}>
          <div className="overflow-x-auto">
            <table className="min-w-full text-left">
              <thead>
                <tr className="border-b border-border">
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Dịch vụ</th>
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Đơn</th>
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Trạng thái</th>
                  <th className={`py-2 ${TABLE_HEADER_CLASS}`}>Chi tiết</th>
                </tr>
              </thead>
              <tbody>
                {purchases.map((row) => (
                  <tr key={row.id} className="border-b border-border/70">
                    <td className="py-3 pr-3">
                      <p className={TABLE_CELL_CLASS}>{row.name}</p>
                      <p className={CARD_META_CLASS}>{row.plan}</p>
                    </td>
                    <td className={`py-3 pr-3 ${TABLE_CELL_CLASS}`}>{row.orderCode}</td>
                    <td className={`py-3 pr-3 ${CARD_META_CLASS}`}>{row.statusLabel}</td>
                    <td className="py-3">
                      <a
                        href={row.paid ? `${storefront}/account/orders/${row.orderId}` : `${storefront}/checkout/${row.orderId}`}
                        className={LINK_ACCENT_CLASS}
                      >
                        {row.paid ? "Xem đơn" : "Thanh toán"}
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {offers.length > 0 ? (
        <div className="grid gap-3 md:grid-cols-2">
          {offers.map((offer) => (
            <section key={offer.slug} className={CARD_PORTAL}>
              <h2 className={CARD_TITLE_CLASS}>{offer.name}</h2>
              <p className={`mt-3 ${CARD_PRICE_CLASS}`}>{offer.priceVnd.toLocaleString("vi-VN")} ₫</p>
              <a
                href={`${storefront}/products/${offer.slug}`}
                className={`mt-4 inline-flex h-10 items-center rounded-xl bg-accent px-3 text-white ${CTA_COMPACT_CLASS}`}
              >
                Xem trên KEYON
              </a>
            </section>
          ))}
        </div>
      ) : null}
      <PortalQuickGrid
        title="Liên quan"
        items={[
          { href: "/domains", label: "Tên miền", icon: Globe },
          { href: "/hosting", label: "Web Hosting", icon: ShieldCheck },
          { href: "/support", label: "Hỗ trợ kỹ thuật", icon: Headphones },
        ]}
      />
    </div>
  );
}

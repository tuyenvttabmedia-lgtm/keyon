import { CalendarClock, Lock, ShieldCheck } from "lucide-react";
import { requirePortalPage } from "../portal-gate";
import { countPortalSslPurchases, loadPortalCatalogOffers, loadPortalSslPurchases } from "@/server/cloudops/portal-account";
import { CARD_META_CLASS, CARD_PRICE_CLASS, CARD_TITLE_CLASS, CTA_COMPACT_CLASS, INLINE_PRICE_CLASS, LINK_ACCENT_CLASS, TABLE_CELL_CLASS, TABLE_HEADER_CLASS } from "@/storefront/typography";
import { CARD_PORTAL } from "@/storefront/effects";
import { PortalEmptyPanel, PortalKpi, PortalPageHeader, PortalQuickGrid } from "../portal-ui";
import { Globe, Headphones } from "lucide-react";
import { PORTAL_PURCHASE_TAKE, portalListCapped, portalProductHref, portalQueryMatch } from "@/lib/portal-copy";

export const dynamic = "force-dynamic";

export default async function VpsSslPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { session, storefront } = await requirePortalPage();
  const query = ((await searchParams).q ?? "").trim();
  const actor = { id: session.id, email: session.email };
  const [allPurchases, offers, sslTotal, paid, pending] = await Promise.all([
    loadPortalSslPurchases(actor),
    loadPortalCatalogOffers("ssl"),
    countPortalSslPurchases(actor),
    countPortalSslPurchases(actor, true),
    countPortalSslPurchases(actor, false),
  ]);
  const purchases = allPurchases.filter((row) => portalQueryMatch(query, row.name, row.plan, row.orderCode, row.sku));
  const visibleOffers = offers.filter((offer) => portalQueryMatch(query, offer.name, offer.slug, offer.sku));
  return (
    <div className="space-y-5">
      <PortalPageHeader
        icon={Lock}
        title="Chứng chỉ SSL"
        lead="Theo dõi đơn chứng chỉ SSL đã đặt. Cài đặt và gia hạn chứng chỉ trên portal chưa khả dụng."
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <PortalKpi icon={Lock} tone="bg-sky-50 text-sky-700" label="Đơn SSL" value={sslTotal} />
        <PortalKpi icon={ShieldCheck} tone="bg-emerald-50 text-emerald-700" label="Đã thanh toán" value={paid} />
        <PortalKpi icon={CalendarClock} tone="bg-amber-50 text-amber-700" label="Chờ thanh toán" value={pending} />
        <PortalKpi icon={Lock} tone="bg-violet-50 text-violet-700" label="Cài đặt chứng chỉ" value="Chưa khả dụng" />
      </div>
      {sslTotal === 0 ? (
        <PortalEmptyPanel
          title="Chưa có đơn chứng chỉ SSL"
          body="Đơn SSL sẽ hiện tại đây sau khi bạn đặt trên KEYON. Cài đặt chứng chỉ trên portal chưa khả dụng."
          links={[
            { href: "/buy", label: "Đặt mua dịch vụ" },
            { href: "/support", label: "Hỗ trợ kỹ thuật" },
            { href: "/domains", label: "Xem tên miền" },
          ]}
        />
      ) : purchases.length === 0 ? (
        <PortalEmptyPanel title="Không có đơn khớp từ khóa" body="Thử lại với tên dịch vụ, mã gói hoặc mã đơn khác." links={[{ href: "/ssl", label: "Xem tất cả đơn SSL" }]} />
      ) : (
        <section className={CARD_PORTAL}>
          <div className="overflow-x-auto">
            <table className="min-w-full text-left">
              <thead>
                <tr className="border-b border-border">
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Dịch vụ</th>
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Đơn</th>
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Ngày tạo</th>
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Trạng thái</th>
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Số tiền</th>
                  <th className={`py-2 ${TABLE_HEADER_CLASS}`}>Chi tiết</th>
                </tr>
              </thead>
              <tbody>
                {purchases.map((row) => (
                  <tr key={row.id} className="border-b border-border/70">
                    <td className="py-3 pr-3">
                      <p className={TABLE_CELL_CLASS}>{row.name}</p>
                      <p className={CARD_META_CLASS}>{row.plan}</p>
                      <p className={CARD_META_CLASS}>Mã gói {row.sku}</p>
                    </td>
                    <td className={`py-3 pr-3 ${TABLE_CELL_CLASS}`}>{row.orderCode}</td>
                    <td className={`py-3 pr-3 ${CARD_META_CLASS}`}>{row.createdLabel}</td>
                    <td className={`py-3 pr-3 ${CARD_META_CLASS}`}>{row.statusLabel}</td>
                    <td className={`py-3 pr-3 ${INLINE_PRICE_CLASS}`}>{row.lineVnd.toLocaleString("vi-VN")} ₫</td>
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
          {portalListCapped(allPurchases.length, PORTAL_PURCHASE_TAKE) ? (
            <p className={`mt-3 ${CARD_META_CLASS}`}>Đang hiện các đơn SSL mới nhất.</p>
          ) : null}
        </section>
      )}
      {visibleOffers.length > 0 ? (
        <div className="grid gap-3 md:grid-cols-2">
          {visibleOffers.map((offer) => (
            <section key={offer.slug} className={CARD_PORTAL}>
              <h2 className={CARD_TITLE_CLASS}>{offer.name}</h2>
              {offer.sku ? <p className={`mt-1 ${CARD_META_CLASS}`}>Mã gói {offer.sku}</p> : null}
              <p className={`mt-3 ${CARD_PRICE_CLASS}`}>{offer.priceVnd.toLocaleString("vi-VN")} ₫</p>
              <a
                href={portalProductHref(storefront, offer.slug, offer.variantId)}
                className={`mt-4 inline-flex h-10 items-center rounded-xl bg-accent px-3 text-white ${CTA_COMPACT_CLASS}`}
              >
                Xem trên KEYON
              </a>
            </section>
          ))}
        </div>
      ) : query && offers.length > 0 ? (
        <PortalEmptyPanel title="Không có chứng chỉ SSL khớp từ khóa" body="Thử lại với tên gói hoặc mã gói khác." links={[{ href: "/ssl", label: "Xem tất cả đơn SSL" }]} />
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

import { CalendarClock, Lock, ShieldCheck } from "lucide-react";
import { requirePortalPage } from "../portal-gate";
import { countPortalSslPurchases, countPortalTicketsByPrefix, loadPortalCatalogOffers, loadPortalSslPurchases, loadPortalTicketsByPrefix } from "@/server/cloudops/portal-account";
import { PortalRequestHistory } from "../request-history";
import { PortalServiceRequest } from "../service-request";
import Link from "next/link";
import { CARD_META_CLASS, CARD_PRICE_CLASS, CARD_TITLE_CLASS, CTA_COMPACT_CLASS, INLINE_PRICE_CLASS, LINK_ACCENT_CLASS, TABLE_CELL_CLASS, TABLE_HEADER_CLASS } from "@/storefront/typography";
import { CARD_PORTAL } from "@/storefront/effects";
import { PortalEmptyPanel, PortalKpi, PortalPageHeader, PortalQuickGrid } from "../portal-ui";
import { Globe, Headphones } from "lucide-react";
import { PORTAL_PURCHASE_TAKE, portalListCapped, portalProductHref, portalQueryMatch, portalSafeOrderId } from "@/lib/portal-copy";

export const dynamic = "force-dynamic";

export default async function VpsSslPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; order?: string }>;
}) {
  const { session, storefront } = await requirePortalPage();
  const params = await searchParams;
  const query = (params.q ?? "").trim();
  const requestedOrder = portalSafeOrderId(params.order);
  const actor = { id: session.id, email: session.email };
  const [allPurchases, offers, sslTotal, paid, pending, sslTickets, sslTicketTotal] = await Promise.all([
    loadPortalSslPurchases(actor),
    loadPortalCatalogOffers("ssl"),
    countPortalSslPurchases(actor),
    countPortalSslPurchases(actor, true),
    countPortalSslPurchases(actor, false),
    loadPortalTicketsByPrefix(actor, "[SSL]"),
    countPortalTicketsByPrefix(session.id, "[SSL]"),
  ]);
  const purchases = allPurchases.filter((row) => portalQueryMatch(query, row.name, row.plan, row.orderCode, row.sku));
  const visibleOffers = offers.filter((offer) => portalQueryMatch(query, offer.name, offer.slug, offer.sku));
  const orders = [...new Map(allPurchases.filter((row) => row.paid).map((row) => [row.orderId, row])).values()].map((row) => ({
    id: row.orderId,
    label: `${row.orderCode} · ${row.plan} · Mã gói ${row.sku}`,
  }));
  const visibleTickets = sslTickets.filter((ticket) => portalQueryMatch(query, ticket.subject, ticket.body, ticket.statusLabel));
  const initialOrderId = orders.some((order) => order.id === requestedOrder) ? requestedOrder : "";
  const selectedOrder = orders.find((order) => order.id === initialOrderId);
  return (
    <div className="space-y-5">
      <PortalPageHeader
        icon={Lock}
        title="Chứng chỉ SSL"
        lead="Theo dõi đơn chứng chỉ SSL đã đặt. Gửi yêu cầu cài đặt, cấp lại hoặc gia hạn chứng chỉ trên Cloud Portal."
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <PortalKpi icon={Lock} tone="bg-sky-50 text-sky-700" label="Đơn SSL" value={sslTotal} />
        <PortalKpi icon={ShieldCheck} tone="bg-emerald-50 text-emerald-700" label="Đã thanh toán" value={paid} />
        <PortalKpi icon={CalendarClock} tone="bg-amber-50 text-amber-700" label="Chờ thanh toán" value={pending} />
        <PortalKpi icon={Lock} tone="bg-violet-50 text-violet-700" label="Yêu cầu SSL" value={sslTicketTotal} />
      </div>
      {sslTotal === 0 ? (
        <PortalEmptyPanel
          title="Chưa có đơn chứng chỉ SSL"
          body="Đơn SSL sẽ hiện tại đây sau khi bạn đặt trên KEYON. Sau khi thanh toán, gửi yêu cầu cài đặt chứng chỉ trên trang này."
          links={[
            { href: "/buy", label: "Đặt mua dịch vụ" },
            { href: "/support?topic=ssl", label: "Hỗ trợ kỹ thuật" },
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
                      <div className="flex flex-wrap gap-3">
                        <a
                          href={row.paid ? `${storefront}/account/orders/${row.orderId}` : `${storefront}/checkout/${row.orderId}`}
                          className={LINK_ACCENT_CLASS}
                        >
                          {row.paid ? "Xem đơn" : "Thanh toán"}
                        </a>
                        {row.paid ? (
                          <Link href={`/ssl?order=${encodeURIComponent(row.orderId)}#ssl-request`} className={LINK_ACCENT_CLASS}>
                            Yêu cầu SSL
                          </Link>
                        ) : null}
                      </div>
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
      <section id="ssl-request" className={CARD_PORTAL}>
        <h2 className={CARD_TITLE_CLASS}>Yêu cầu chứng chỉ SSL</h2>
        <p className={`mt-2 ${CARD_META_CLASS}`}>Ghi tên miền và việc cần làm. KEYON cài đặt hoặc gia hạn chứng chỉ sau khi đối chiếu đơn đã thanh toán.</p>
        {selectedOrder ? <p className={`mt-2 ${CARD_META_CLASS}`}>Đang gắn yêu cầu với {selectedOrder.label}.</p> : null}
        <PortalServiceRequest
          key={initialOrderId || "ssl-request"}
          subjectPrefix="[SSL]"
          defaultSubject="Yêu cầu chứng chỉ SSL"
          submitLabel="Gửi yêu cầu SSL"
          orders={orders}
          initialOrderId={initialOrderId}
          fields={[
            { name: "domain", label: "Tên miền", placeholder: "tenmien.vn", required: true },
            { name: "action", label: "Việc cần làm", placeholder: "Cài đặt, cấp lại hoặc gia hạn", required: true },
            { name: "note", label: "Ghi chú", placeholder: "Máy chủ, hosting hoặc thông tin cài đặt", multiline: true },
          ]}
        />
      </section>
      {sslTicketTotal === 0 ? (
        <PortalEmptyPanel
          title="Chưa có yêu cầu SSL"
          body="Yêu cầu cài đặt, cấp lại hoặc gia hạn chứng chỉ sẽ hiện tại đây cùng trạng thái xử lý."
          links={[{ href: "/support?topic=ssl", label: "Hỗ trợ kỹ thuật" }]}
        />
      ) : visibleTickets.length === 0 ? (
        <PortalEmptyPanel
          title="Không có yêu cầu SSL khớp từ khóa"
          body="Thử lại với tên miền hoặc nội dung yêu cầu khác."
          links={[{ href: "/ssl", label: "Xem tất cả chứng chỉ SSL" }]}
        />
      ) : (
        <PortalRequestHistory
          title="Yêu cầu SSL của tôi"
          tickets={visibleTickets}
          storefront={storefront}
          orders={[...new Map(allPurchases.map((row) => [row.orderId, row])).values()].map((row) => ({
            id: row.orderId,
            code: row.orderCode,
            paid: row.paid,
          }))}
        />
      )}
      <PortalQuickGrid
        title="Liên quan"
        items={[
          { href: "/domains", label: "Tên miền", icon: Globe },
          { href: "/dns", label: "Quản lý DNS", icon: Globe },
          { href: "/support?topic=ssl", label: "Hỗ trợ kỹ thuật", icon: Headphones },
        ]}
      />
    </div>
  );
}

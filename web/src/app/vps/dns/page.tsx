import Link from "next/link";
import { CalendarClock, Globe, Headphones, Lock, Network, Shield } from "lucide-react";
import { requirePortalPage } from "../portal-gate";
import {
  countPortalDomainPurchases,
  countPortalTicketsByPrefix,
  loadPortalDomainPurchases,
  loadPortalTicketsByPrefix,
} from "@/server/cloudops/portal-account";
import { CARD_META_CLASS, CARD_TITLE_CLASS, INLINE_PRICE_CLASS, LINK_ACCENT_CLASS, TABLE_CELL_CLASS, TABLE_HEADER_CLASS } from "@/storefront/typography";
import { CARD_PORTAL } from "@/storefront/effects";
import { PORTAL_PURCHASE_TAKE, portalListCapped, portalQueryMatch, portalSafeOrderId } from "@/lib/portal-copy";
import { PortalEmptyPanel, PortalKpi, PortalPageHeader, PortalQuickGrid } from "../portal-ui";
import { PortalServiceRequest } from "../service-request";
import { PortalRequestHistory } from "../request-history";

export const dynamic = "force-dynamic";

export default async function VpsDnsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; order?: string }>;
}) {
  const { session, storefront } = await requirePortalPage();
  const params = await searchParams;
  const query = (params.q ?? "").trim();
  const requestedOrder = portalSafeOrderId(params.order);
  const actor = { id: session.id, email: session.email };
  const [purchases, domainTotal, paid, pending, tickets, ticketTotal] = await Promise.all([
    loadPortalDomainPurchases(actor),
    countPortalDomainPurchases(actor),
    countPortalDomainPurchases(actor, true),
    countPortalDomainPurchases(actor, false),
    loadPortalTicketsByPrefix(actor, "[DNS]"),
    countPortalTicketsByPrefix(session.id, "[DNS]"),
  ]);
  const orders = [...new Map(purchases.filter((row) => row.paid).map((row) => [row.orderId, row])).values()].map((row) => ({
    id: row.orderId,
    label: `${row.orderCode} · ${row.plan} · Mã gói ${row.sku}`,
  }));
  const visiblePurchases = purchases.filter((row) => portalQueryMatch(query, row.name, row.plan, row.orderCode, row.sku));
  const dnsTickets = tickets.filter((ticket) => portalQueryMatch(query, ticket.subject, ticket.body, ticket.statusLabel));
  const initialOrderId = orders.some((order) => order.id === requestedOrder) ? requestedOrder : "";
  const selectedOrder = orders.find((order) => order.id === initialOrderId);
  const orderLinks = [...new Map(purchases.map((row) => [row.orderId, row])).values()].map((row) => ({
    id: row.orderId,
    code: row.orderCode,
    paid: row.paid,
  }));
  return (
    <div className="space-y-5">
      <PortalPageHeader
        icon={Network}
        title="Quản lý DNS"
        lead="Gửi yêu cầu trỏ tên miền, thêm hoặc sửa bản ghi DNS. KEYON xử lý trên hệ thống tên miền trong giờ làm việc."
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <PortalKpi icon={Globe} tone="bg-sky-50 text-sky-700" label="Đơn tên miền" value={domainTotal} />
        <PortalKpi icon={Shield} tone="bg-emerald-50 text-emerald-700" label="Đã thanh toán" value={paid} />
        <PortalKpi icon={CalendarClock} tone="bg-amber-50 text-amber-700" label="Chờ thanh toán" value={pending} />
        <PortalKpi icon={Network} tone="bg-violet-50 text-violet-700" label="Yêu cầu DNS" value={ticketTotal} />
      </div>
      {domainTotal === 0 ? (
        <PortalEmptyPanel
          title="Chưa có đơn tên miền"
          body="Đơn tên miền sẽ hiện tại đây sau khi bạn đặt trên KEYON. Bạn vẫn gửi được yêu cầu DNS nếu đã có tên miền cần trỏ."
          links={[
            { href: "/buy", label: "Đặt mua dịch vụ" },
            { href: "/domains", label: "Xem tên miền" },
          ]}
        />
      ) : visiblePurchases.length === 0 ? (
        <PortalEmptyPanel
          title="Không có đơn tên miền khớp từ khóa"
          body="Thử lại với tên dịch vụ, mã gói hoặc mã đơn khác."
          links={[{ href: "/dns", label: "Xem tất cả đơn tên miền" }]}
        />
      ) : (
        <section className={CARD_PORTAL}>
          <h2 className={CARD_TITLE_CLASS}>Đơn tên miền đã ghi nhận</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full text-left">
              <thead>
                <tr className="border-b border-border">
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Dịch vụ</th>
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Đơn</th>
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Trạng thái</th>
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Số tiền</th>
                  <th className={`py-2 ${TABLE_HEADER_CLASS}`}>Chi tiết</th>
                </tr>
              </thead>
              <tbody>
                {visiblePurchases.map((row) => (
                  <tr key={row.id} className="border-b border-border/70">
                    <td className="py-3 pr-3">
                      <p className={TABLE_CELL_CLASS}>{row.name}</p>
                      <p className={CARD_META_CLASS}>{row.plan}</p>
                      <p className={CARD_META_CLASS}>Mã gói {row.sku}</p>
                    </td>
                    <td className={`py-3 pr-3 ${TABLE_CELL_CLASS}`}>{row.orderCode}</td>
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
                          <Link href={`/dns?order=${encodeURIComponent(row.orderId)}#dns-request`} className={LINK_ACCENT_CLASS}>
                            Gửi yêu cầu DNS
                          </Link>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {portalListCapped(purchases.length, PORTAL_PURCHASE_TAKE) ? (
            <p className={`mt-3 ${CARD_META_CLASS}`}>Đang hiện các đơn tên miền mới nhất.</p>
          ) : null}
        </section>
      )}
      <section id="dns-request" className={CARD_PORTAL}>
        <h2 className={CARD_TITLE_CLASS}>Gửi yêu cầu DNS</h2>
        <p className={`mt-2 ${CARD_META_CLASS}`}>
          Ghi tên miền, loại bản ghi và giá trị cần trỏ. KEYON đối chiếu đơn đã thanh toán trước khi cập nhật.
        </p>
        {selectedOrder ? <p className={`mt-2 ${CARD_META_CLASS}`}>Đang gắn yêu cầu với {selectedOrder.label}.</p> : null}
        <PortalServiceRequest
          key={initialOrderId || "dns-request"}
          subjectPrefix="[DNS]"
          defaultSubject="Yêu cầu cập nhật DNS"
          submitLabel="Gửi yêu cầu DNS"
          orders={orders}
          initialOrderId={initialOrderId}
          fields={[
            { name: "domain", label: "Tên miền", placeholder: "tenmien.vn", required: true },
            { name: "recordType", label: "Loại bản ghi", placeholder: "A, AAAA, CNAME, MX, TXT hoặc NS", required: true },
            { name: "host", label: "Host", placeholder: "@ hoặc www", required: true },
            { name: "value", label: "Giá trị", placeholder: "Địa chỉ IP hoặc đích trỏ", required: true },
            { name: "ttl", label: "TTL", placeholder: "Nếu cần chỉ định" },
            { name: "note", label: "Ghi chú", placeholder: "Thêm bản ghi, sửa hoặc xóa", multiline: true },
          ]}
        />
      </section>
      {tickets.length === 0 ? (
        <PortalEmptyPanel
          title="Chưa có yêu cầu DNS"
          body="Yêu cầu DNS đã gửi sẽ hiện tại đây cùng trạng thái xử lý."
          links={[
            { href: "/domains", label: "Xem đơn tên miền" },
            { href: "/support?topic=dns", label: "Hỗ trợ kỹ thuật" },
          ]}
        />
      ) : dnsTickets.length === 0 ? (
        <PortalEmptyPanel
          title="Không có yêu cầu DNS khớp từ khóa"
          body="Thử lại với tên miền, loại bản ghi hoặc nội dung khác."
          links={[{ href: "/dns", label: "Xem tất cả yêu cầu DNS" }]}
        />
      ) : (
        <PortalRequestHistory title="Yêu cầu DNS của tôi" tickets={dnsTickets} storefront={storefront} orders={orderLinks} />
      )}
      <PortalQuickGrid
        title="Liên quan"
        items={[
          { href: "/domains", label: "Tên miền", icon: Globe },
          { href: "/ssl", label: "Chứng chỉ SSL", icon: Lock },
          { href: "/hosting", label: "Web Hosting", icon: Globe },
          { href: "/support?topic=dns", label: "Hỗ trợ kỹ thuật", icon: Headphones },
        ]}
      />
    </div>
  );
}

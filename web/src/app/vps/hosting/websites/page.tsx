import Link from "next/link";
import { Database, Globe, HardDrive, Mail } from "lucide-react";
import { requirePortalPage } from "../../portal-gate";
import { countPortalHostingPurchases, countPortalTicketsByPrefix, loadPortalHostingPurchases, loadPortalTicketsByPrefix } from "@/server/cloudops/portal-account";
import { CARD_META_CLASS, CARD_TITLE_CLASS, LINK_ACCENT_CLASS, TABLE_CELL_CLASS, TABLE_HEADER_CLASS } from "@/storefront/typography";
import { PortalRequestHistory } from "../../request-history";
import { PortalServiceRequest } from "../../service-request";
import { CARD_PORTAL } from "@/storefront/effects";
import { PORTAL_PURCHASE_TAKE, portalListCapped, portalQueryMatch, portalSafeOrderId } from "@/lib/portal-copy";
import { PortalEmptyPanel, PortalKpi, PortalPageHeader, PortalQuickGrid } from "../../portal-ui";

export const dynamic = "force-dynamic";

export default async function VpsHostingWebsitesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; order?: string }>;
}) {
  const { session, storefront } = await requirePortalPage();
  const params = await searchParams;
  const query = (params.q ?? "").trim();
  const requestedOrder = portalSafeOrderId(params.order);
  const actor = { id: session.id, email: session.email };
  const [hosting, hostingTotal, hostingPaid, tickets, ticketTotal] = await Promise.all([
    loadPortalHostingPurchases(actor),
    countPortalHostingPurchases(actor),
    countPortalHostingPurchases(actor, true),
    loadPortalTicketsByPrefix(actor, "[Hosting]"),
    countPortalTicketsByPrefix(session.id, "[Hosting]"),
  ]);
  const recorded = hosting.filter((row) => row.paid);
  const websites = recorded.filter((row) => portalQueryMatch(query, row.name, row.plan, row.orderCode, row.sku));
  const visibleTickets = tickets.filter((ticket) => portalQueryMatch(query, ticket.subject, ticket.body, ticket.statusLabel));
  const requestOrders = [...new Map(recorded.map((row) => [row.orderId, row])).values()].map((row) => ({
    id: row.orderId,
    label: `${row.orderCode} · ${row.plan} · Mã gói ${row.sku}`,
  }));
  const initialOrderId = requestOrders.some((order) => order.id === requestedOrder) ? requestedOrder : "";
  const selectedOrder = requestOrders.find((order) => order.id === initialOrderId);
  return (
    <div className="space-y-5">
      <PortalPageHeader
        icon={Globe}
        title="Website của tôi"
        lead="Website đi cùng đơn Hosting đã ghi nhận. Gửi tên miền, yêu cầu cơ sở dữ liệu hoặc hộp thư trên Cloud Portal."
        action={{ href: "/hosting", label: "Về danh sách Hosting" }}
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <PortalKpi icon={Globe} tone="bg-sky-50 text-sky-700" label="Website đã ghi nhận" value={hostingPaid} />
        <PortalKpi icon={Database} tone="bg-emerald-50 text-emerald-700" label="Cơ sở dữ liệu" value="Gửi yêu cầu Hosting" href="#hosting-request" />
        <PortalKpi icon={Mail} tone="bg-amber-50 text-amber-700" label="Hộp thư" value="Gửi yêu cầu Hosting" href="#hosting-request" />
        <PortalKpi icon={HardDrive} tone="bg-violet-50 text-violet-700" label="Yêu cầu Hosting" value={ticketTotal} />
      </div>
      {hostingPaid === 0 ? (
        <PortalEmptyPanel
          title="Chưa có website Hosting"
          body={
            hostingTotal > 0
              ? "Website hiện khi đơn Hosting đã thanh toán. Đơn chờ thanh toán nằm ở danh sách Hosting."
              : "Khi đơn Hosting đã thanh toán được ghi nhận, website sẽ hiện tại đây."
          }
          links={[
            { href: "/hosting", label: "Về danh sách Hosting" },
            { href: "/hosting/new", label: "Tạo Hosting mới" },
            { href: "/support?topic=hosting", label: "Hỗ trợ kỹ thuật" },
          ]}
        />
      ) : websites.length === 0 ? (
        <PortalEmptyPanel
          title="Không có website khớp từ khóa"
          body="Thử lại với tên gói, mã gói hoặc mã đơn khác."
          links={[{ href: "/hosting/websites", label: "Xem tất cả website" }]}
        />
      ) : (
        <section className={CARD_PORTAL}>
          <div className="overflow-x-auto">
            <table className="min-w-full text-left">
              <thead>
                <tr className="border-b border-border">
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Dịch vụ</th>
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Gói</th>
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Đơn</th>
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Tên miền</th>
                  <th className={`py-2 ${TABLE_HEADER_CLASS}`}>Chi tiết</th>
                </tr>
              </thead>
              <tbody>
                {websites.map((row) => (
                  <tr key={row.id} className="border-b border-border/70">
                    <td className={`py-3 pr-3 ${TABLE_CELL_CLASS}`}>{row.name}</td>
                    <td className={`py-3 pr-3 ${CARD_META_CLASS}`}>
                      {row.plan}
                      <span className="mt-1 block">Mã gói {row.sku}</span>
                    </td>
                    <td className={`py-3 pr-3 ${TABLE_CELL_CLASS}`}>{row.orderCode}</td>
                    <td className={`py-3 pr-3 ${CARD_META_CLASS}`}>Gửi tên miền qua yêu cầu Hosting bên dưới</td>
                    <td className="py-3">
                      <div className="flex flex-wrap gap-3">
                        <a href={`${storefront}/account/orders/${row.orderId}`} className={LINK_ACCENT_CLASS}>
                          Xem đơn
                        </a>
                        <Link href={`/hosting/websites?order=${encodeURIComponent(row.orderId)}#hosting-request`} className={LINK_ACCENT_CLASS}>
                          Yêu cầu Hosting
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {portalListCapped(hosting.length, PORTAL_PURCHASE_TAKE) ? (
            <p className={`mt-3 ${CARD_META_CLASS}`}>Đang hiện các website từ đơn Hosting mới nhất.</p>
          ) : null}
        </section>
      )}
      <section id="hosting-request" className={CARD_PORTAL}>
        <h2 className={CARD_TITLE_CLASS}>Yêu cầu Hosting</h2>
        <p className={`mt-2 ${CARD_META_CLASS}`}>Ghi tên website, tên miền và việc cần KEYON xử lý sau khi đơn Hosting đã thanh toán.</p>
        {selectedOrder ? <p className={`mt-2 ${CARD_META_CLASS}`}>Đang gắn yêu cầu với {selectedOrder.label}.</p> : null}
        <PortalServiceRequest
          key={initialOrderId || "hosting-request"}
          subjectPrefix="[Hosting]"
          defaultSubject="Yêu cầu Hosting"
          submitLabel="Gửi yêu cầu Hosting"
          orders={requestOrders}
          initialOrderId={initialOrderId}
          hydrateHostingDraft
          fields={[
            { name: "site", label: "Tên website", placeholder: "Tên website của bạn", required: true },
            { name: "domain", label: "Tên miền", placeholder: "tenmien.vn", required: true },
            { name: "action", label: "Việc cần làm", placeholder: "Gắn tên miền, cơ sở dữ liệu, hộp thư hoặc hỗ trợ website", required: true },
            { name: "note", label: "Ghi chú", multiline: true },
          ]}
        />
      </section>
      {ticketTotal === 0 ? (
        <PortalEmptyPanel
          title="Chưa có yêu cầu Hosting"
          body="Yêu cầu gắn tên miền, cơ sở dữ liệu hoặc hộp thư sẽ hiện tại đây cùng trạng thái xử lý."
          links={[{ href: "/support?topic=hosting", label: "Hỗ trợ kỹ thuật" }]}
        />
      ) : visibleTickets.length === 0 ? (
        <PortalEmptyPanel
          title="Không có yêu cầu Hosting khớp từ khóa"
          body="Thử lại với tên website, tên miền hoặc nội dung yêu cầu khác."
          links={[{ href: "/hosting/websites", label: "Xem tất cả website" }]}
        />
      ) : (
        <PortalRequestHistory
          title="Yêu cầu Hosting của tôi"
          tickets={visibleTickets}
          storefront={storefront}
          orders={[...new Map(recorded.map((row) => [row.orderId, row])).values()].map((row) => ({
            id: row.orderId,
            code: row.orderCode,
            paid: row.paid,
          }))}
        />
      )}
      <PortalQuickGrid
        title="Thao tác nhanh"
        items={[
          { href: "/hosting", label: "Danh sách Hosting", icon: HardDrive },
          { href: "/hosting/new", label: "Tạo Hosting mới", icon: Globe },
          { href: "/dns", label: "Quản lý DNS", icon: Globe },
          { href: "/support?topic=hosting", label: "Hỗ trợ website", icon: Mail },
        ]}
      />
    </div>
  );
}

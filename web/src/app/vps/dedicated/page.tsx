import { CalendarClock, HardDrive, Server } from "lucide-react";
import { requirePortalPage } from "../portal-gate";
import { loadPortalDashboard } from "@/server/cloudops/portal-dashboard";
import { countCustomerCloudServices } from "@/server/cloudops/access";
import { countPortalTicketsByPrefix, loadPortalTicketsByPrefix } from "@/server/cloudops/portal-account";
import { PortalFamilyBoard } from "../family-board";
import { PortalEmptyPanel, PortalKpi, PortalPageHeader } from "../portal-ui";
import { CARD_META_CLASS, CARD_TITLE_CLASS } from "@/storefront/typography";
import { CARD_PORTAL } from "@/storefront/effects";
import { PORTAL_SERVICE_TAKE, portalListCapped, portalQueryMatch, portalSafeOrderId } from "@/lib/portal-copy";
import { PortalServiceRequest } from "../service-request";
import { PortalRequestHistory } from "../request-history";

export const dynamic = "force-dynamic";

export default async function VpsDedicatedPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; order?: string }>;
}) {
  const { session, storefront } = await requirePortalPage();
  const params = await searchParams;
  const query = (params.q ?? "").trim();
  const requestedOrder = portalSafeOrderId(params.order);
  const actor = { id: session.id, email: session.email };
  const [data, dedicatedTotal, dedicatedActive, dedicatedExpiring, tickets, ticketTotal] = await Promise.all([
    loadPortalDashboard(actor),
    countCustomerCloudServices(actor, { family: "DEDICATED" }),
    countCustomerCloudServices(actor, { family: "DEDICATED", active: true }),
    countCustomerCloudServices(actor, { family: "DEDICATED", expiringDays: 7 }),
    loadPortalTicketsByPrefix(actor, "[Dedicated]"),
    countPortalTicketsByPrefix(session.id, "[Dedicated]"),
  ]);
  const recorded = data.machines.filter((machine) => machine.family === "DEDICATED");
  const machines = recorded.filter((machine) =>
    portalQueryMatch(query, machine.name, machine.ipv4, machine.plan, machine.sku, machine.orderCode),
  );
  const orders = [...new Map(recorded.map((machine) => [machine.orderId, machine])).values()].map((machine) => ({
    id: machine.orderId,
    label: `${machine.orderCode} · ${machine.plan} · Mã gói ${machine.sku}`,
  }));
  const visibleTickets = tickets.filter((ticket) => portalQueryMatch(query, ticket.subject, ticket.body, ticket.statusLabel));
  const initialOrderId = orders.some((order) => order.id === requestedOrder) ? requestedOrder : "";
  const selectedOrder = orders.find((order) => order.id === initialOrderId);
  return (
    <div className="space-y-5">
      <PortalPageHeader
        icon={HardDrive}
        title="Dedicated Server"
        lead="Theo dõi máy chủ riêng đã ghi nhận, hạn dùng và cấu hình. Gửi yêu cầu khởi động lại, mạng hoặc hỗ trợ phần cứng trên Cloud Portal."
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <PortalKpi icon={HardDrive} tone="bg-sky-50 text-sky-700" label="Máy đã ghi nhận" value={dedicatedTotal} />
        <PortalKpi icon={Server} tone="bg-emerald-50 text-emerald-700" label="Đang hoạt động" value={dedicatedActive} />
        <PortalKpi icon={CalendarClock} tone="bg-amber-50 text-amber-700" label="Sắp hết hạn" value={dedicatedExpiring} />
        <PortalKpi icon={HardDrive} tone="bg-violet-50 text-violet-700" label="Yêu cầu hỗ trợ" value={ticketTotal} />
      </div>
      <PortalFamilyBoard
        machines={machines}
        emptyTitle={dedicatedTotal === 0 ? "Chưa có Dedicated Server" : "Không có máy khớp từ khóa"}
        emptyBody={
          dedicatedTotal === 0
            ? "Khi máy Dedicated Server được ghi nhận, danh sách sẽ hiện tại đây. Gửi yêu cầu nếu cần đặt máy hoặc hỗ trợ cấu hình."
            : "Thử lại với tên máy, mã gói hoặc mã đơn khác."
        }
        supportHref="/support?topic=dedicated"
        listHref={dedicatedTotal === 0 ? undefined : "/dedicated"}
        listCapped={portalListCapped(data.services.length, PORTAL_SERVICE_TAKE)}
      />
      <section id="dedicated-request" className={CARD_PORTAL}>
        <h2 className={CARD_TITLE_CLASS}>Yêu cầu Dedicated Server</h2>
        <p className={`mt-2 ${CARD_META_CLASS}`}>Ghi tên máy, IP và việc cần KEYON xử lý. KEYON phản hồi trong giờ làm việc.</p>
        {selectedOrder ? <p className={`mt-2 ${CARD_META_CLASS}`}>Đang gắn yêu cầu với {selectedOrder.label}.</p> : null}
        <PortalServiceRequest
          key={initialOrderId || "dedicated-request"}
          subjectPrefix="[Dedicated]"
          defaultSubject="Yêu cầu Dedicated Server"
          submitLabel="Gửi yêu cầu Dedicated"
          orders={orders}
          initialOrderId={initialOrderId}
          fields={[
            { name: "machine", label: "Máy hoặc IP", placeholder: "Tên máy hoặc IPv4", required: dedicatedTotal > 0 },
            { name: "action", label: "Việc cần làm", placeholder: "Khởi động lại, mạng, cài đặt hoặc hỗ trợ phần cứng", required: true },
            { name: "note", label: "Ghi chú", multiline: true },
          ]}
        />
      </section>
      {ticketTotal === 0 ? (
        <PortalEmptyPanel
          title="Chưa có yêu cầu Dedicated Server"
          body="Yêu cầu khởi động lại, mạng hoặc hỗ trợ phần cứng sẽ hiện tại đây cùng trạng thái xử lý."
          links={[{ href: "/support?topic=dedicated", label: "Hỗ trợ kỹ thuật" }]}
        />
      ) : visibleTickets.length === 0 ? (
        <PortalEmptyPanel
          title="Không có yêu cầu Dedicated khớp từ khóa"
          body="Thử lại với tên máy, IP hoặc nội dung yêu cầu khác."
          links={[{ href: "/dedicated", label: "Xem tất cả Dedicated Server" }]}
        />
      ) : (
        <PortalRequestHistory
          title="Yêu cầu Dedicated của tôi"
          tickets={visibleTickets}
          storefront={storefront}
          orders={recorded.map((machine) => ({ id: machine.orderId, code: machine.orderCode, paid: true }))}
        />
      )}
    </div>
  );
}

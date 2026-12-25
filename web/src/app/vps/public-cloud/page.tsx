import { Cloud, Layers, Server } from "lucide-react";
import { requirePortalPage } from "../portal-gate";
import { loadPortalDashboard } from "@/server/cloudops/portal-dashboard";
import { countCustomerCloudServices, countCustomerPublicCloudResources } from "@/server/cloudops/access";
import { countPortalTicketsByPrefix, loadPortalTicketsByPrefix } from "@/server/cloudops/portal-account";
import { PortalFamilyBoard } from "../family-board";
import { PortalEmptyPanel, PortalKpi, PortalPageHeader } from "../portal-ui";
import { CARD_META_CLASS, CARD_TITLE_CLASS } from "@/storefront/typography";
import { CARD_PORTAL } from "@/storefront/effects";
import { PORTAL_SERVICE_TAKE, portalListCapped, portalQueryMatch, portalSafeOrderId } from "@/lib/portal-copy";
import { PortalServiceRequest } from "../service-request";
import { PortalRequestHistory } from "../request-history";

export const dynamic = "force-dynamic";

export default async function VpsPublicCloudPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; order?: string }>;
}) {
  const { session, storefront } = await requirePortalPage();
  const params = await searchParams;
  const query = (params.q ?? "").trim();
  const requestedOrder = portalSafeOrderId(params.order);
  const actor = { id: session.id, email: session.email };
  const [data, publicTotal, publicActive, resourceCount, tickets, ticketTotal] = await Promise.all([
    loadPortalDashboard(actor),
    countCustomerCloudServices(actor, { family: "PUBLIC_CLOUD" }),
    countCustomerCloudServices(actor, { family: "PUBLIC_CLOUD", active: true }),
    countCustomerPublicCloudResources(actor),
    loadPortalTicketsByPrefix(actor, "[Public Cloud]"),
    countPortalTicketsByPrefix(session.id, "[Public Cloud]"),
  ]);
  const recorded = data.machines.filter((machine) => machine.family === "PUBLIC_CLOUD");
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
        icon={Cloud}
        title="Public Cloud"
        lead="Theo dõi dự án, tài nguyên và mức sử dụng Public Cloud đã ghi nhận. Gửi yêu cầu instance, mạng hoặc hỗ trợ dự án trên Cloud Portal."
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <PortalKpi icon={Cloud} tone="bg-sky-50 text-sky-700" label="Dịch vụ đã ghi nhận" value={publicTotal} />
        <PortalKpi icon={Server} tone="bg-emerald-50 text-emerald-700" label="Đang hoạt động" value={publicActive} />
        <PortalKpi icon={Layers} tone="bg-violet-50 text-violet-700" label="Tài nguyên" value={publicTotal === 0 ? "Chưa có" : resourceCount} />
        <PortalKpi icon={Cloud} tone="bg-amber-50 text-amber-700" label="Yêu cầu hỗ trợ" value={ticketTotal} />
      </div>
      <PortalFamilyBoard
        machines={machines}
        emptyTitle={publicTotal === 0 ? "Chưa có dịch vụ Public Cloud" : "Không có dịch vụ khớp từ khóa"}
        emptyBody={
          publicTotal === 0
            ? "Khi dịch vụ Public Cloud được ghi nhận, danh sách sẽ hiện tại đây. Gửi yêu cầu nếu cần tạo tài nguyên hoặc hỗ trợ dự án."
            : "Thử lại với tên dịch vụ, mã gói hoặc mã đơn khác."
        }
        supportHref="/support?topic=public-cloud"
        listHref={publicTotal === 0 ? undefined : "/public-cloud"}
        listCapped={portalListCapped(data.services.length, PORTAL_SERVICE_TAKE)}
      />
      <section id="public-cloud-request" className={CARD_PORTAL}>
        <h2 className={CARD_TITLE_CLASS}>Yêu cầu Public Cloud</h2>
        <p className={`mt-2 ${CARD_META_CLASS}`}>Ghi dự án và tài nguyên cần hỗ trợ. KEYON phản hồi trong giờ làm việc.</p>
        {selectedOrder ? <p className={`mt-2 ${CARD_META_CLASS}`}>Đang gắn yêu cầu với {selectedOrder.label}.</p> : null}
        <PortalServiceRequest
          key={initialOrderId || "public-cloud-request"}
          subjectPrefix="[Public Cloud]"
          defaultSubject="Yêu cầu Public Cloud"
          submitLabel="Gửi yêu cầu Public Cloud"
          orders={orders}
          initialOrderId={initialOrderId}
          fields={[
            { name: "project", label: "Dự án hoặc mã dịch vụ", placeholder: "Tên dự án hoặc mã đơn", required: publicTotal > 0 },
            { name: "action", label: "Việc cần làm", placeholder: "Instance, volume, mạng, IP hoặc hỗ trợ dự án", required: true },
            { name: "note", label: "Ghi chú", multiline: true },
          ]}
        />
      </section>
      {ticketTotal === 0 ? (
        <PortalEmptyPanel
          title="Chưa có yêu cầu Public Cloud"
          body="Yêu cầu instance, mạng hoặc hỗ trợ dự án sẽ hiện tại đây cùng trạng thái xử lý."
          links={[{ href: "/support?topic=public-cloud", label: "Hỗ trợ kỹ thuật" }]}
        />
      ) : visibleTickets.length === 0 ? (
        <PortalEmptyPanel
          title="Không có yêu cầu Public Cloud khớp từ khóa"
          body="Thử lại với tên dự án, mã gói hoặc nội dung yêu cầu khác."
          links={[{ href: "/public-cloud", label: "Xem tất cả Public Cloud" }]}
        />
      ) : (
        <PortalRequestHistory
          title="Yêu cầu Public Cloud của tôi"
          tickets={visibleTickets}
          storefront={storefront}
          orders={recorded.map((machine) => ({ id: machine.orderId, code: machine.orderCode, paid: true }))}
        />
      )}
    </div>
  );
}

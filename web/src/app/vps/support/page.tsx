import Link from "next/link";
import { Cloud, Globe, HardDrive, Headphones, LifeBuoy, Lock, MessageSquare, Network, Server } from "lucide-react";
import { requirePortalPage } from "../portal-gate";
import {
  loadPortalCloudOrders,
  loadPortalDomainPurchases,
  loadPortalHostingPurchases,
  loadPortalSslPurchases,
  countPortalOpenTickets,
  countPortalTickets,
  loadPortalTickets,
} from "@/server/cloudops/portal-account";
import { PORTAL_TICKET_TAKE, portalListCapped, portalListHref, portalQueryMatch, portalSafeOrderId, portalSupportPrefix, portalTicketServiceHref } from "@/lib/portal-copy";
import { CARD_META_CLASS, CARD_TITLE_CLASS, LINK_ACCENT_CLASS, SECTION_LEAD_CLASS, TAB_ACTIVE_CLASS, TAB_CLASS } from "@/storefront/typography";
import { CARD_PORTAL } from "@/storefront/effects";
import { PortalEmptyPanel, PortalKpi, PortalPageHeader, PortalQuickGrid } from "../portal-ui";
import { PortalSupportForm } from "./support-form";

export const dynamic = "force-dynamic";

export default async function VpsSupportPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; topic?: string; order?: string; view?: string }>;
}) {
  const { session, storefront } = await requirePortalPage();
  const params = await searchParams;
  const query = (params.q ?? "").trim();
  const topic = (params.topic ?? "").trim();
  const requestedOrder = portalSafeOrderId(params.order);
  const view = (params.view ?? "").trim();
  const actor = { id: session.id, email: session.email };
  const [allTickets, ticketTotal, openTickets, cloudOrders, hosting, domains, ssl] = await Promise.all([
    loadPortalTickets(actor),
    countPortalTickets(session.id),
    countPortalOpenTickets(session.id),
    loadPortalCloudOrders(actor),
    loadPortalHostingPurchases(actor),
    loadPortalDomainPurchases(actor),
    loadPortalSslPurchases(actor),
  ]);
  const open = openTickets;
  const orderChoices = new Map<string, { code: string; paid: boolean; label: string }>();
  for (const order of cloudOrders) orderChoices.set(order.id, { code: order.code, paid: order.paid, label: `${order.code} · ${order.kind}` });
  for (const row of [...hosting, ...domains, ...ssl]) {
    const existing = orderChoices.get(row.orderId);
    if (!existing) {
      orderChoices.set(row.orderId, {
        code: row.orderCode,
        paid: row.paid,
        label: `${row.orderCode} · ${row.plan} · Mã gói ${row.sku}`,
      });
      continue;
    }
    if (!existing.label.toLowerCase().includes(row.sku.toLowerCase())) {
      existing.label = `${existing.label} · ${row.plan} · Mã gói ${row.sku}`;
    }
  }
  const topicSubject =
    topic === "reinstall"
      ? "Yêu cầu cài lại máy"
      : topic === "dns"
        ? "Yêu cầu cập nhật DNS"
        : topic === "ssl"
          ? "Yêu cầu chứng chỉ SSL"
          : topic === "hosting"
            ? "Yêu cầu Hosting"
            : topic === "vps"
              ? "Yêu cầu hỗ trợ VPS"
              : topic === "dedicated"
                ? "Yêu cầu Dedicated Server"
                : topic === "public-cloud"
                  ? "Yêu cầu Public Cloud"
                  : "";
  const initialOrderId = requestedOrder && orderChoices.has(requestedOrder) ? requestedOrder : "";
  const viewedTickets =
    view === "open"
      ? allTickets.filter((ticket) => ticket.status === "OPEN" || ticket.status === "IN_PROGRESS")
      : view === "done"
        ? allTickets.filter((ticket) => ticket.status === "RESOLVED" || ticket.status === "CLOSED")
        : allTickets;
  const orderTickets = requestedOrder ? viewedTickets.filter((ticket) => ticket.orderId === requestedOrder) : viewedTickets;
  const tickets = orderTickets.filter((ticket) =>
    portalQueryMatch(
      query,
      ticket.subject,
      ticket.body,
      ticket.statusLabel,
      ticket.orderId ? orderChoices.get(ticket.orderId)?.code : "",
      ticket.orderId ? orderChoices.get(ticket.orderId)?.label : "",
    ),
  );
  const subjectPrefix = portalSupportPrefix(topic);
  return (
    <div className="space-y-5">
      <PortalPageHeader
        icon={Headphones}
        title="Hỗ trợ kỹ thuật"
        lead="Gửi yêu cầu hỗ trợ và theo dõi trạng thái ngay trên portal. Đội ngũ KEYON phản hồi trong giờ làm việc."
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <PortalKpi icon={Headphones} tone="bg-sky-50 text-sky-700" label="Yêu cầu đã gửi" value={ticketTotal} href="/support" />
        <PortalKpi icon={MessageSquare} tone="bg-amber-50 text-amber-700" label="Đang mở" value={open} href="/support?view=open" />
        <PortalKpi icon={LifeBuoy} tone="bg-emerald-50 text-emerald-700" label="Thời gian phản hồi" value="Giờ làm việc" />
      </div>
      <section className={CARD_PORTAL}>
        <h2 className={CARD_TITLE_CLASS}>Tạo yêu cầu</h2>
        <p className={`mt-2 ${SECTION_LEAD_CLASS}`}>Mô tả máy chủ, tên miền hoặc lỗi đang gặp. Ghi mã đơn nếu yêu cầu liên quan đến thanh toán.</p>
        <PortalSupportForm
          key={`${topic}:${initialOrderId}`}
          orders={[...orderChoices.entries()].map(([id, order]) => ({ id, code: order.code, label: order.label }))}
          initialSubject={topicSubject ? (subjectPrefix ? `${subjectPrefix} ${topicSubject}` : topicSubject) : ""}
          initialOrderId={initialOrderId}
          subjectPrefix={subjectPrefix}
        />
        {requestedOrder && orderChoices.get(requestedOrder) ? (
          <p className={`mt-3 ${CARD_META_CLASS}`}>Đang xem yêu cầu gắn với đơn {orderChoices.get(requestedOrder)?.code}.</p>
        ) : requestedOrder ? (
          <p className={`mt-3 ${CARD_META_CLASS}`}>Đang xem yêu cầu gắn với đơn đã chọn.</p>
        ) : null}
      </section>
      <div className="flex flex-wrap gap-3">
        <Link href={portalListHref("/support", { q: query, topic, order: requestedOrder })} className={view !== "open" && view !== "done" ? TAB_ACTIVE_CLASS : TAB_CLASS}>
          Tất cả
        </Link>
        <Link href={portalListHref("/support", { view: "open", q: query, topic, order: requestedOrder })} className={view === "open" ? TAB_ACTIVE_CLASS : TAB_CLASS}>
          Đang mở
        </Link>
        <Link href={portalListHref("/support", { view: "done", q: query, topic, order: requestedOrder })} className={view === "done" ? TAB_ACTIVE_CLASS : TAB_CLASS}>
          Đã xử lý
        </Link>
      </div>
      {ticketTotal === 0 ? (
        <PortalEmptyPanel title="Chưa có yêu cầu hỗ trợ" body="Yêu cầu đã gửi sẽ hiện tại đây cùng trạng thái xử lý." />
      ) : tickets.length === 0 ? (
        <PortalEmptyPanel
          title={
            requestedOrder && !query
              ? "Không có yêu cầu gắn với đơn này"
              : view === "open" && !query
                ? "Không có yêu cầu đang mở"
                : view === "done" && !query
                  ? "Không có yêu cầu đã xử lý"
                  : "Không có yêu cầu khớp từ khóa"
          }
          body={
            requestedOrder && !query
              ? "Yêu cầu gắn với đơn đã chọn sẽ hiện tại đây sau khi được gửi."
              : view === "open" && !query
                ? "Yêu cầu đang mở sẽ hiện tại đây khi KEYON còn đang xử lý."
                : view === "done" && !query
                  ? "Yêu cầu đã xử lý hoặc đã đóng sẽ hiện tại đây."
                  : "Thử lại với tiêu đề, nội dung hoặc mã đơn khác."
          }
          links={[{ href: "/support", label: "Xem tất cả yêu cầu" }]}
        />
      ) : (
        <section className={CARD_PORTAL}>
          <h2 className={CARD_TITLE_CLASS}>Yêu cầu của tôi</h2>
          <ul className="mt-4 space-y-4">
            {tickets.map((ticket) => (
              <li key={ticket.id} className="border-b border-border/70 pb-4 last:border-0 last:pb-0">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className={CARD_TITLE_CLASS}>{ticket.subject}</p>
                    {portalTicketServiceHref(ticket.subject) !== "/support" ? (
                      <Link href={portalTicketServiceHref(ticket.subject)} className={`mt-1 inline-flex ${LINK_ACCENT_CLASS}`}>
                        Mở trang dịch vụ
                      </Link>
                    ) : null}
                  </div>
                  <p className={CARD_META_CLASS}>{ticket.statusLabel}</p>
                </div>
                <p className={`mt-2 whitespace-pre-wrap ${SECTION_LEAD_CLASS}`}>{ticket.body}</p>
                <p className={`mt-2 ${CARD_META_CLASS}`}>
                  {ticket.createdLabel}
                  {ticket.updated ? ` · Cập nhật ${ticket.updatedLabel}` : ""}
                  {ticket.orderId && orderChoices.get(ticket.orderId) ? (
                    <>
                      {" · Đơn "}
                      <a
                        href={
                          orderChoices.get(ticket.orderId)?.paid
                            ? `${storefront}/account/orders/${ticket.orderId}`
                            : `${storefront}/checkout/${ticket.orderId}`
                        }
                        className={LINK_ACCENT_CLASS}
                      >
                        {orderChoices.get(ticket.orderId)?.code}
                      </a>
                    </>
                  ) : ticket.orderId ? (
                    " · Đơn liên quan đã ghi nhận"
                  ) : null}
                </p>
                {ticket.adminNote ? <p className={`mt-2 ${CARD_META_CLASS}`}>Phản hồi KEYON: {ticket.adminNote}</p> : null}
              </li>
            ))}
          </ul>
          {portalListCapped(allTickets.length, PORTAL_TICKET_TAKE) ? (
            <p className={`mt-3 ${CARD_META_CLASS}`}>Đang hiện các yêu cầu mới nhất.</p>
          ) : null}
        </section>
      )}
      <PortalQuickGrid
        title="Hỗ trợ theo dịch vụ"
        items={[
          { href: "/servers", label: "Máy chủ VPS", icon: Server },
          { href: "/hosting/websites", label: "Website Hosting", icon: HardDrive },
          { href: "/dns", label: "Quản lý DNS", icon: Network },
          { href: "/ssl", label: "Chứng chỉ SSL", icon: Lock },
          { href: "/dedicated", label: "Dedicated Server", icon: HardDrive },
          { href: "/public-cloud", label: "Public Cloud", icon: Cloud },
          { href: "/console", label: "Console & truy cập", icon: MessageSquare },
          { href: "/domains", label: "Tên miền", icon: Globe },
        ]}
      />
    </div>
  );
}

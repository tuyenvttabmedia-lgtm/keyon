import { Headphones, LifeBuoy, MessageSquare } from "lucide-react";
import { requirePortalPage } from "../portal-gate";
import {
  loadPortalCloudOrders,
  loadPortalDomainPurchases,
  loadPortalHostingPurchases,
  loadPortalSslPurchases,
  loadPortalTickets,
} from "@/server/cloudops/portal-account";
import { portalQueryMatch } from "@/lib/portal-copy";
import { CARD_META_CLASS, CARD_TITLE_CLASS, SECTION_LEAD_CLASS } from "@/storefront/typography";
import { CARD_PORTAL } from "@/storefront/effects";
import { PortalEmptyPanel, PortalKpi, PortalPageHeader, PortalQuickGrid } from "../portal-ui";
import { PortalSupportForm } from "./support-form";

export const dynamic = "force-dynamic";

export default async function VpsSupportPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { session } = await requirePortalPage();
  const query = ((await searchParams).q ?? "").trim();
  const actor = { id: session.id, email: session.email };
  const [allTickets, cloudOrders, hosting, domains, ssl] = await Promise.all([
    loadPortalTickets(actor),
    loadPortalCloudOrders(actor),
    loadPortalHostingPurchases(actor),
    loadPortalDomainPurchases(actor),
    loadPortalSslPurchases(actor),
  ]);
  const open = allTickets.filter((row) => row.status === "OPEN" || row.status === "IN_PROGRESS").length;
  const orderChoices = new Map<string, string>();
  for (const order of cloudOrders) orderChoices.set(order.id, order.code);
  for (const row of [...hosting, ...domains, ...ssl]) {
    if (!orderChoices.has(row.orderId)) orderChoices.set(row.orderId, row.orderCode);
  }
  const tickets = allTickets.filter((ticket) =>
    portalQueryMatch(query, ticket.subject, ticket.body, ticket.statusLabel, ticket.orderId ? orderChoices.get(ticket.orderId) : ""),
  );
  return (
    <div className="space-y-5">
      <PortalPageHeader
        icon={Headphones}
        title="Hỗ trợ kỹ thuật"
        lead="Gửi yêu cầu hỗ trợ và theo dõi trạng thái ngay trên portal. Đội ngũ KEYON phản hồi trong giờ làm việc."
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <PortalKpi icon={Headphones} tone="bg-sky-50 text-sky-700" label="Yêu cầu đã gửi" value={allTickets.length} />
        <PortalKpi icon={MessageSquare} tone="bg-amber-50 text-amber-700" label="Đang mở" value={open} />
        <PortalKpi icon={LifeBuoy} tone="bg-emerald-50 text-emerald-700" label="Thời gian phản hồi" value="Giờ làm việc" />
      </div>
      <section className={CARD_PORTAL}>
        <h2 className={CARD_TITLE_CLASS}>Tạo yêu cầu</h2>
        <p className={`mt-2 ${SECTION_LEAD_CLASS}`}>Mô tả máy chủ, tên miền hoặc lỗi đang gặp. Ghi mã đơn nếu yêu cầu liên quan đến thanh toán.</p>
        <PortalSupportForm orders={[...orderChoices.entries()].map(([id, code]) => ({ id, code }))} />
      </section>
      {allTickets.length === 0 ? (
        <PortalEmptyPanel title="Chưa có yêu cầu hỗ trợ" body="Yêu cầu đã gửi sẽ hiện tại đây cùng trạng thái xử lý." />
      ) : tickets.length === 0 ? (
        <PortalEmptyPanel title="Không có yêu cầu khớp từ khóa" body="Thử lại với tiêu đề, nội dung hoặc mã đơn khác." />
      ) : (
        <section className={CARD_PORTAL}>
          <h2 className={CARD_TITLE_CLASS}>Yêu cầu của tôi</h2>
          <ul className="mt-4 space-y-4">
            {tickets.map((ticket) => (
              <li key={ticket.id} className="border-b border-border/70 pb-4 last:border-0 last:pb-0">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className={CARD_TITLE_CLASS}>{ticket.subject}</p>
                  <p className={CARD_META_CLASS}>{ticket.statusLabel}</p>
                </div>
                <p className={`mt-2 ${SECTION_LEAD_CLASS}`}>{ticket.body}</p>
                <p className={`mt-2 ${CARD_META_CLASS}`}>
                  {ticket.createdLabel}
                  {ticket.orderId && orderChoices.get(ticket.orderId) ? ` · Đơn ${orderChoices.get(ticket.orderId)}` : ""}
                </p>
                {ticket.adminNote ? <p className={`mt-2 ${CARD_META_CLASS}`}>Phản hồi KEYON: {ticket.adminNote}</p> : null}
              </li>
            ))}
          </ul>
        </section>
      )}
      <PortalQuickGrid
        title="Hỗ trợ theo dịch vụ"
        items={[
          { href: "/servers", label: "Máy chủ VPS", icon: LifeBuoy },
          { href: "/hosting", label: "Web Hosting", icon: Headphones },
          { href: "/console", label: "Console & truy cập", icon: MessageSquare },
          { href: "/renewals", label: "Gia hạn dịch vụ", icon: LifeBuoy },
        ]}
      />
    </div>
  );
}

import { CalendarClock, Globe, Headphones, Lock, Network, Shield } from "lucide-react";
import { requirePortalPage } from "../portal-gate";
import {
  countPortalDomainPurchases,
  countPortalTicketsByPrefix,
  loadPortalDomainPurchases,
  loadPortalTicketsByPrefix,
} from "@/server/cloudops/portal-account";
import { CARD_META_CLASS, CARD_TITLE_CLASS } from "@/storefront/typography";
import { CARD_PORTAL } from "@/storefront/effects";
import { portalQueryMatch } from "@/lib/portal-copy";
import { PortalEmptyPanel, PortalKpi, PortalPageHeader, PortalQuickGrid } from "../portal-ui";
import { PortalServiceRequest } from "../service-request";
import { PortalRequestHistory } from "../request-history";

export const dynamic = "force-dynamic";

export default async function VpsDnsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { session } = await requirePortalPage();
  const query = ((await searchParams).q ?? "").trim();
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
  const dnsTickets = tickets.filter((ticket) => portalQueryMatch(query, ticket.subject, ticket.body, ticket.statusLabel));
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
      <section className={CARD_PORTAL}>
        <h2 className={CARD_TITLE_CLASS}>Gửi yêu cầu DNS</h2>
        <p className={`mt-2 ${CARD_META_CLASS}`}>
          Ghi tên miền, loại bản ghi và giá trị cần trỏ. KEYON đối chiếu đơn đã thanh toán trước khi cập nhật.
        </p>
        <PortalServiceRequest
          subjectPrefix="[DNS]"
          defaultSubject="Yêu cầu cập nhật DNS"
          submitLabel="Gửi yêu cầu DNS"
          orders={orders}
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
            { href: "/support", label: "Hỗ trợ kỹ thuật" },
          ]}
        />
      ) : dnsTickets.length === 0 ? (
        <PortalEmptyPanel
          title="Không có yêu cầu DNS khớp từ khóa"
          body="Thử lại với tên miền, loại bản ghi hoặc nội dung khác."
          links={[{ href: "/dns", label: "Xem tất cả yêu cầu DNS" }]}
        />
      ) : (
        <PortalRequestHistory title="Yêu cầu DNS của tôi" tickets={dnsTickets} />
      )}
      <PortalQuickGrid
        title="Liên quan"
        items={[
          { href: "/domains", label: "Tên miền", icon: Globe },
          { href: "/ssl", label: "Chứng chỉ SSL", icon: Lock },
          { href: "/hosting", label: "Web Hosting", icon: Globe },
          { href: "/support", label: "Hỗ trợ kỹ thuật", icon: Headphones },
        ]}
      />
    </div>
  );
}

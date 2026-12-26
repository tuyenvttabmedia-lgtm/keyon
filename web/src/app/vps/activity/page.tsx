import Link from "next/link";
import { Activity, CheckCircle2, Clock3, Headphones } from "lucide-react";
import { requirePortalPage } from "../portal-gate";
import { countCustomerCloudOperations, countCustomerCloudServices, listCustomerCloudOperations } from "@/server/cloudops/access";
import { countPortalTickets, loadPortalTickets } from "@/server/cloudops/portal-account";
import { cloudOperationLabel, cloudOperationStatusLabel } from "@/server/cloudops/portal-view";
import { CARD_META_CLASS, CARD_TITLE_CLASS, LINK_ACCENT_CLASS, SECTION_LEAD_CLASS, TAB_ACTIVE_CLASS, TAB_CLASS, TABLE_CELL_CLASS, TABLE_HEADER_CLASS } from "@/storefront/typography";
import { CARD_PORTAL } from "@/storefront/effects";
import { PortalEmptyPanel, PortalKpi, PortalPageHeader } from "../portal-ui";
import {
  PORTAL_ACTIVITY_TAKE,
  portalCustomerActionError,
  portalListCapped,
  portalListHref,
  portalQueryMatch,
  portalTicketSupportHref,
} from "@/lib/portal-copy";

export const dynamic = "force-dynamic";

export default async function VpsActivityPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; q?: string }>;
}) {
  const { session } = await requirePortalPage();
  const { view, q } = await searchParams;
  const query = (q ?? "").trim();
  const actor = { id: session.id, email: session.email };
  const [operations, operationTotal, openTotal, serviceTotal, tickets, ticketTotal] = await Promise.all([
    listCustomerCloudOperations(actor, PORTAL_ACTIVITY_TAKE),
    countCustomerCloudOperations(actor),
    countCustomerCloudOperations(actor, { open: true }),
    countCustomerCloudServices(actor),
    loadPortalTickets(actor),
    countPortalTickets(session.id),
  ]);
  const visibleTickets = tickets.filter((ticket) => portalQueryMatch(query, ticket.subject, ticket.body, ticket.statusLabel)).slice(0, 8);
  const openStatuses = new Set(["RUNNING", "UNKNOWN", "PENDING"]);
  const grouped =
    view === "open"
      ? operations.filter((row) => openStatuses.has(row.status))
      : view === "failed"
        ? operations.filter((row) => row.status === "FAILED")
        : operations;
  const serviceName = (row: (typeof operations)[number]) => {
    const resource = row.cloudService?.resources[0];
    return resource?.hostname || resource?.providerResourceId || row.cloudService?.osImage || "Dịch vụ cloud";
  };
  const visible = grouped.filter((row) =>
    portalQueryMatch(
      query,
      cloudOperationLabel(row.type),
      cloudOperationStatusLabel(row.status),
      row.cloudService ? serviceName(row) : "",
      row.cloudService?.sku,
      row.cloudService?.resources[0]?.ipv4,
      row.cloudService?.order.code,
      row.safeErrorMessage,
    ),
  );
  return (
    <div className="space-y-5">
      <PortalPageHeader
        icon={Activity}
        title="Lịch sử hoạt động"
        lead="Nhật ký thao tác trên dịch vụ cloud và yêu cầu hỗ trợ của tài khoản."
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <PortalKpi icon={Activity} tone="bg-sky-50 text-sky-700" label="Thao tác đã ghi" value={operationTotal} href="/activity" />
        <PortalKpi icon={Clock3} tone="bg-amber-50 text-amber-700" label="Đang xử lý" value={openTotal} href="/activity?view=open" />
        <PortalKpi icon={CheckCircle2} tone="bg-emerald-50 text-emerald-700" label="Dịch vụ liên quan" value={serviceTotal} href="/servers" />
        <PortalKpi icon={Headphones} tone="bg-violet-50 text-violet-700" label="Yêu cầu hỗ trợ" value={ticketTotal} href="/support" />
      </div>
      <div className="flex flex-wrap gap-3">
        <Link href={portalListHref("/activity", { q: query })} className={view !== "open" && view !== "failed" ? TAB_ACTIVE_CLASS : TAB_CLASS}>Tất cả</Link>
        <Link href={portalListHref("/activity", { view: "open", q: query })} className={view === "open" ? TAB_ACTIVE_CLASS : TAB_CLASS}>Đang xử lý</Link>
        <Link href={portalListHref("/activity", { view: "failed", q: query })} className={view === "failed" ? TAB_ACTIVE_CLASS : TAB_CLASS}>Chưa thành công</Link>
      </div>
      {operationTotal === 0 && ticketTotal === 0 ? (
        <PortalEmptyPanel title="Chưa có hoạt động" body="Thao tác trên dịch vụ cloud và yêu cầu hỗ trợ sẽ hiện tại đây sau khi được ghi nhận." links={[{ href: "/servers", label: "Xem máy chủ VPS" }, { href: "/support", label: "Hỗ trợ kỹ thuật" }]} />
      ) : operationTotal === 0 ? null : visible.length === 0 ? (
        <PortalEmptyPanel
          title={query ? "Không có thao tác khớp từ khóa" : "Không có thao tác trong nhóm này"}
          body={query ? "Thử lại với tên thao tác, tên máy, mã gói hoặc mã đơn khác." : "Chọn Tất cả để xem nhật ký đầy đủ."}
          links={[{ href: "/activity", label: "Xem tất cả" }]}
        />
      ) : (
        <section className={CARD_PORTAL}>
          <div className="overflow-x-auto">
            <table className="min-w-full text-left">
              <thead>
                <tr className="border-b border-border">
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Thao tác</th>
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Dịch vụ</th>
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Trạng thái</th>
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Thời điểm</th>
                  <th className={`py-2 ${TABLE_HEADER_CLASS}`}>Chi tiết</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((row) => (
                  <tr key={row.id} className="border-b border-border/70">
                    <td className={`py-3 pr-3 ${TABLE_CELL_CLASS}`}>{cloudOperationLabel(row.type)}</td>
                    <td className="py-3 pr-3">
                      <p className={CARD_META_CLASS}>{row.cloudService ? serviceName(row) : "—"}</p>
                      {row.cloudService?.sku ? <p className={CARD_META_CLASS}>Mã gói {row.cloudService.sku}</p> : null}
                      {row.cloudService?.order.code ? <p className={CARD_META_CLASS}>Đơn {row.cloudService.order.code}</p> : null}
                    </td>
                    <td className={`py-3 pr-3 ${CARD_META_CLASS}`}>
                      {cloudOperationStatusLabel(row.status)}
                      {row.safeErrorMessage ? ` · ${portalCustomerActionError(row.safeErrorMessage)}` : ""}
                    </td>
                    <td className={`py-3 pr-3 ${CARD_META_CLASS}`}>{row.createdAt.toLocaleString("vi-VN")}</td>
                    <td className="py-3">
                      {row.cloudServiceId ? (
                        <Link href={`/${row.cloudServiceId}`} className={LINK_ACCENT_CLASS}>
                          Mở dịch vụ
                        </Link>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {portalListCapped(operations.length, PORTAL_ACTIVITY_TAKE) ? (
            <p className={`mt-3 ${CARD_META_CLASS}`}>Đang hiện các thao tác mới nhất.</p>
          ) : null}
        </section>
      )}
      {ticketTotal > 0 ? (
        <section className={CARD_PORTAL}>
          <div className="flex items-center justify-between gap-3">
            <h2 className={CARD_TITLE_CLASS}>Yêu cầu hỗ trợ gần đây</h2>
            <Link href="/support" className={LINK_ACCENT_CLASS}>
              Xem tất cả
            </Link>
          </div>
          {visibleTickets.length === 0 ? (
            <p className={`mt-3 ${CARD_META_CLASS}`}>Không có yêu cầu hỗ trợ khớp từ khóa.</p>
          ) : (
            <ul className="mt-4 space-y-4">
              {visibleTickets.map((ticket) => (
                <li key={ticket.id} className="border-b border-border/70 pb-4 last:border-0 last:pb-0">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <Link href={portalTicketSupportHref(ticket.orderId)} className={CARD_TITLE_CLASS}>
                      {ticket.subject}
                    </Link>
                    <p className={CARD_META_CLASS}>{ticket.statusLabel}</p>
                  </div>
                  <p className={`mt-2 whitespace-pre-wrap ${SECTION_LEAD_CLASS}`}>{ticket.body}</p>
                  <p className={`mt-2 ${CARD_META_CLASS}`}>
                    {ticket.createdLabel}
                    {ticket.updated ? ` · Cập nhật ${ticket.updatedLabel}` : ""}
                  </p>
                  {ticket.adminNote ? <p className={`mt-2 ${CARD_META_CLASS}`}>Phản hồi KEYON: {ticket.adminNote}</p> : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}
    </div>
  );
}

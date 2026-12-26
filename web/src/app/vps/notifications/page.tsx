import Link from "next/link";
import { Bell } from "lucide-react";
import { requirePortalPage } from "../portal-gate";
import { countPortalNotifications, countPortalUnreadNotifications, loadPortalNotifications } from "@/server/cloudops/portal-account";
import { PORTAL_NOTIFICATION_TAKE, portalListCapped, portalListHref, portalNotificationTarget, portalQueryMatch } from "@/lib/portal-copy";
import { CARD_META_CLASS, CARD_TITLE_CLASS, LINK_ACCENT_CLASS, SECTION_LEAD_CLASS, TAB_ACTIVE_CLASS, TAB_CLASS } from "@/storefront/typography";
import { CARD_PORTAL } from "@/storefront/effects";
import { PortalEmptyPanel, PortalKpi, PortalPageHeader } from "../portal-ui";
import { NotificationActions } from "./notification-actions";

export const dynamic = "force-dynamic";

export default async function VpsNotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; view?: string }>;
}) {
  const { session, storefront } = await requirePortalPage();
  const { q, view } = await searchParams;
  const query = (q ?? "").trim();
  const [allRows, notificationTotal, unread] = await Promise.all([
    loadPortalNotifications({ id: session.id, email: session.email }),
    countPortalNotifications(session.id),
    countPortalUnreadNotifications(session.id),
  ]);
  const viewed = view === "unread" ? allRows.filter((row) => !row.read) : view === "read" ? allRows.filter((row) => row.read) : allRows;
  const rows = viewed.filter((row) => portalQueryMatch(query, row.title, row.body));
  return (
    <div className="space-y-5">
      <PortalPageHeader icon={Bell} title="Thông báo" lead="Thông báo đơn hàng, dịch vụ và hỗ trợ của tài khoản đang đăng nhập." />
      <div className="grid gap-3 sm:grid-cols-2">
        <PortalKpi icon={Bell} tone="bg-sky-50 text-sky-700" label="Thông báo" value={notificationTotal} href="/notifications" />
        <PortalKpi icon={Bell} tone="bg-amber-50 text-amber-700" label="Chưa đọc" value={unread} href="/notifications?view=unread" />
      </div>
      <div className="flex flex-wrap gap-3">
        <Link href={portalListHref("/notifications", { q: query })} className={view !== "unread" && view !== "read" ? TAB_ACTIVE_CLASS : TAB_CLASS}>
          Tất cả
        </Link>
        <Link href={portalListHref("/notifications", { view: "unread", q: query })} className={view === "unread" ? TAB_ACTIVE_CLASS : TAB_CLASS}>
          Chưa đọc
        </Link>
        <Link href={portalListHref("/notifications", { view: "read", q: query })} className={view === "read" ? TAB_ACTIVE_CLASS : TAB_CLASS}>
          Đã đọc
        </Link>
      </div>
      {unread > 0 ? <NotificationActions all /> : null}
      {notificationTotal === 0 ? (
        <PortalEmptyPanel title="Chưa có thông báo" body="Thông báo mới sẽ hiện tại đây khi có cập nhật đơn hàng hoặc dịch vụ." />
      ) : rows.length === 0 ? (
        <PortalEmptyPanel
          title={query ? "Không có thông báo khớp từ khóa" : view === "unread" ? "Không có thông báo chưa đọc" : view === "read" ? "Không có thông báo đã đọc" : "Không có thông báo"}
          body={query ? "Thử lại với tiêu đề hoặc nội dung khác." : "Chọn Tất cả để xem toàn bộ thông báo đã ghi nhận."}
          links={[{ href: "/notifications", label: "Xem tất cả thông báo" }]}
        />
      ) : (
        <section className={CARD_PORTAL}>
          <ul className="space-y-4">
            {rows.map((row) => {
              const target = portalNotificationTarget(row.href, storefront);
              return (
                <li key={row.id} className="border-b border-border/70 pb-4 last:border-0 last:pb-0">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className={CARD_TITLE_CLASS}>{row.title}</p>
                      <p className={`mt-1 ${SECTION_LEAD_CLASS}`}>{row.body}</p>
                      <p className={`mt-2 ${CARD_META_CLASS}`}>
                        {row.createdLabel}
                        {row.read ? "" : " · Chưa đọc"}
                      </p>
                      {target ? (
                        target.external ? (
                          <a href={target.href} className={`mt-2 inline-flex ${LINK_ACCENT_CLASS}`}>
                            Mở liên kết
                          </a>
                        ) : (
                          <Link href={target.href} className={`mt-2 inline-flex ${LINK_ACCENT_CLASS}`}>
                            Mở liên kết
                          </Link>
                        )
                      ) : null}
                    </div>
                    {row.read ? null : <NotificationActions id={row.id} />}
                  </div>
                </li>
              );
            })}
          </ul>
          {portalListCapped(allRows.length, PORTAL_NOTIFICATION_TAKE) ? (
            <p className={`mt-3 ${CARD_META_CLASS}`}>Đang hiện các thông báo mới nhất.</p>
          ) : null}
        </section>
      )}
    </div>
  );
}

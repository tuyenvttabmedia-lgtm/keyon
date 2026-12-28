import Link from "next/link";
import { CalendarClock, RefreshCw, Server } from "lucide-react";
import { requirePortalPage } from "../portal-gate";
import { loadPortalDashboard } from "@/server/cloudops/portal-dashboard";
import { loadPortalCloudOrders } from "@/server/cloudops/portal-account";
import { countCustomerCloudServices } from "@/server/cloudops/access";
import { CARD_META_CLASS, CARD_TITLE_CLASS, LINK_ACCENT_CLASS, TAB_ACTIVE_CLASS, TAB_CLASS, TABLE_CELL_CLASS, TABLE_HEADER_CLASS } from "@/storefront/typography";
import { CARD_PORTAL } from "@/storefront/effects";
import { PortalEmptyPanel, PortalKpi, PortalPageHeader } from "../portal-ui";
import { PORTAL_CLOUD_ORDER_TAKE, PORTAL_SERVICE_TAKE, portalListCapped, portalListHref, portalQueryMatch } from "@/lib/portal-copy";

export const dynamic = "force-dynamic";

export default async function VpsRenewalsPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; q?: string }>;
}) {
  const { session, storefront } = await requirePortalPage();
  const { view, q } = await searchParams;
  const query = (q ?? "").trim();
  const actor = { id: session.id, email: session.email };
  const [data, cloudOrders, vpsTotal, activeVps, expiring] = await Promise.all([
    loadPortalDashboard(actor),
    loadPortalCloudOrders(actor),
    countCustomerCloudServices(actor, { family: "VPS" }),
    countCustomerCloudServices(actor, { family: "VPS", active: true }),
    countCustomerCloudServices(actor, { family: "VPS", expiringDays: 7 }),
  ]);
  const expired = Math.max(0, vpsTotal - activeVps);
  const unpaidRenewals = cloudOrders.filter(
    (order) =>
      !order.paid &&
      order.status === "PENDING_PAYMENT" &&
      order.kind.startsWith("Gia hạn VPS") &&
      portalQueryMatch(query, order.code, order.kind, order.createdLabel),
  );
  const all = data.machines.filter((machine) => machine.family === "VPS");
  const viewed =
    view === "expiring"
      ? all.filter((machine) => machine.active && machine.daysLeft <= 7)
      : view === "expired"
        ? all.filter((machine) => !machine.active || machine.daysLeft < 0)
        : all;
  const rows = viewed.filter((machine) => portalQueryMatch(query, machine.name, machine.ipv4, machine.plan, machine.sku, machine.orderCode));
  return (
    <div className="space-y-5">
      <PortalPageHeader
        icon={RefreshCw}
        title="Gia hạn dịch vụ"
        lead="Theo dõi hạn dùng VPS và tạo đơn gia hạn trên trang máy. Máy chỉ được gia hạn sau khi thanh toán hợp lệ."
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <PortalKpi icon={Server} tone="bg-sky-50 text-sky-700" label="VPS đã ghi nhận" value={vpsTotal} href="/renewals" />
        <PortalKpi icon={RefreshCw} tone="bg-emerald-50 text-emerald-700" label="Còn hạn" value={activeVps} href="/servers?view=active" />
        <PortalKpi icon={CalendarClock} tone="bg-amber-50 text-amber-700" label="Sắp hết hạn" value={expiring} href="/renewals?view=expiring" />
        <PortalKpi icon={CalendarClock} tone="bg-violet-50 text-violet-700" label="Hết hạn hoặc tạm dừng" value={expired} href="/renewals?view=expired" />
      </div>
      {unpaidRenewals.length > 0 ? (
        <section className={CARD_PORTAL}>
          <h2 className={CARD_TITLE_CLASS}>Đơn gia hạn chờ thanh toán</h2>
          <ul className="mt-4 space-y-3">
            {unpaidRenewals.map((order) => (
              <li key={order.id} className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className={CARD_TITLE_CLASS}>{order.code}</p>
                  <p className={CARD_META_CLASS}>
                    {order.kind} · Chờ thanh toán · {order.createdLabel}
                  </p>
                </div>
                <a href={`${storefront}/checkout/${order.id}`} className={LINK_ACCENT_CLASS}>
                  Thanh toán
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <Link href={portalListHref("/renewals", { q: query })} className={view !== "expiring" && view !== "expired" ? TAB_ACTIVE_CLASS : TAB_CLASS}>Tất cả</Link>
        <Link href={portalListHref("/renewals", { view: "expiring", q: query })} className={view === "expiring" ? TAB_ACTIVE_CLASS : TAB_CLASS}>Sắp hết hạn</Link>
        <Link href={portalListHref("/renewals", { view: "expired", q: query })} className={view === "expired" ? TAB_ACTIVE_CLASS : TAB_CLASS}>Hết hạn</Link>
      </div>
      {vpsTotal === 0 ? (
        <PortalEmptyPanel
          title="Chưa có VPS để gia hạn"
          body="Khi tài khoản có VPS đã ghi nhận, hạn dùng sẽ hiện tại đây."
          links={[
            { href: "/buy", label: "Đặt mua dịch vụ" },
            { href: "/support?topic=vps", label: "Hỗ trợ kỹ thuật" },
          ]}
        />
      ) : rows.length === 0 ? (
        <PortalEmptyPanel
          title={query ? "Không có máy khớp từ khóa" : "Không có máy trong nhóm này"}
          body={query ? "Thử lại với tên máy, IP, mã gói hoặc mã đơn khác." : "Chọn Tất cả để xem toàn bộ VPS đã ghi nhận."}
          links={[{ href: "/renewals", label: "Xem tất cả" }]}
        />
      ) : (
        <section className={CARD_PORTAL}>
          <div className="overflow-x-auto">
            <table className="min-w-full text-left">
              <thead>
                <tr className="border-b border-border">
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Máy chủ</th>
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>IP</th>
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Trạng thái</th>
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Hạn dùng</th>
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Còn lại</th>
                  <th className={`py-2 ${TABLE_HEADER_CLASS}`}>Gia hạn</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((machine) => (
                  <tr key={machine.id} className="border-b border-border/70">
                    <td className="py-3 pr-3">
                      <p className={TABLE_CELL_CLASS}>{machine.name}</p>
                      <p className={CARD_META_CLASS}>{machine.plan}</p>
                      <p className={CARD_META_CLASS}>Mã gói {machine.sku} · Đơn {machine.orderCode}</p>
                    </td>
                    <td className={`py-3 pr-3 ${TABLE_CELL_CLASS}`}>{machine.ipv4}</td>
                    <td className={`py-3 pr-3 ${CARD_META_CLASS}`}>{machine.lifecycleLabel}</td>
                    <td className={`py-3 pr-3 ${TABLE_CELL_CLASS}`}>{machine.expiresLabel}</td>
                    <td className={`py-3 pr-3 ${CARD_META_CLASS}`}>{machine.daysLeft >= 0 ? `${machine.daysLeft} ngày` : "Đã tới hạn"}</td>
                    <td className="py-3">
                      <Link href={`/${machine.id}#renew`} className={LINK_ACCENT_CLASS}>
                        Gia hạn
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {portalListCapped(data.services.length, PORTAL_SERVICE_TAKE) ? (
            <p className={`mt-3 ${CARD_META_CLASS}`}>Đang hiện các máy VPS mới nhất.</p>
          ) : null}
        </section>
      )}
      {portalListCapped(cloudOrders.length, PORTAL_CLOUD_ORDER_TAKE) && unpaidRenewals.length > 0 ? (
        <p className={CARD_META_CLASS}>Đang hiện các đơn gia hạn mới nhất.</p>
      ) : null}
    </div>
  );
}

import Link from "next/link";
import { Activity, CalendarClock, Globe, HardDrive, Headphones, Lock, Play, Server } from "lucide-react";
import { requirePortalPage } from "./portal-gate";
import { loadPortalDashboard } from "@/server/cloudops/portal-dashboard";
import {
  countPortalDomainPurchases,
  countPortalHostingPurchases,
  countPortalOpenTickets,
  countPortalSslPurchases,
  countPortalTicketsByPrefix,
  loadPortalCloudOrders,
  loadPortalDomainPurchases,
  loadPortalHostingPurchases,
  loadPortalSslPurchases,
  loadPortalTickets,
} from "@/server/cloudops/portal-account";
import { countCustomerCloudServices, listCustomerPendingCloudOrders } from "@/server/cloudops/access";
import {
  BADGE_CLASS,
  BODY_CLASS,
  CARD_META_CLASS,
  CARD_TITLE_CLASS,
  CTA_LABEL_CLASS,
  EMPTY_BODY_CLASS,
  EMPTY_TITLE_CLASS,
  LINK_ACCENT_CLASS,
  SECTION_LEAD_CLASS,
  SECTION_TITLE_CLASS,
  STAT_VALUE_CLASS,
  TABLE_CELL_CLASS,
  TABLE_HEADER_CLASS,
} from "@/storefront/typography";
import { CARD_PORTAL, CTA_PRIMARY_EFFECT, ELEVATION_NONE } from "@/storefront/effects";
import { portalPlanLabel } from "@/server/cloudops/portal-view";
import { PORTAL_PENDING_TAKE, PORTAL_PURCHASE_TAKE, PORTAL_SERVICE_TAKE, portalListCapped, portalTicketSupportHref } from "@/lib/portal-copy";
import { VpsPowerActions } from "./[id]/power-actions";

export const dynamic = "force-dynamic";

export default async function VpsPortalHomePage() {
  const { session, storefront } = await requirePortalPage();
  const actor = { id: session.id, email: session.email };
  const [data, hosting, domains, ssl, pending, cloudOrders, vpsTotal, activeVps, expiring, hostingPaid, domainPaid, sslPaid, openTickets, dnsTickets, dedicatedTotal, publicTotal, recentTickets] = await Promise.all([
    loadPortalDashboard(actor),
    loadPortalHostingPurchases(actor),
    loadPortalDomainPurchases(actor),
    loadPortalSslPurchases(actor),
    listCustomerPendingCloudOrders(actor),
    loadPortalCloudOrders(actor),
    countCustomerCloudServices(actor, { family: "VPS" }),
    countCustomerCloudServices(actor, { family: "VPS", active: true }),
    countCustomerCloudServices(actor, { family: "VPS", expiringDays: 7 }),
    countPortalHostingPurchases(actor, true),
    countPortalDomainPurchases(actor, true),
    countPortalSslPurchases(actor, true),
    countPortalOpenTickets(session.id),
    countPortalTicketsByPrefix(session.id, "[DNS]"),
    countCustomerCloudServices(actor, { family: "DEDICATED" }),
    countCustomerCloudServices(actor, { family: "PUBLIC_CLOUD" }),
    loadPortalTickets(actor),
  ]);
  const name = session.name?.trim() || session.email;
  const vps = data.machines.filter((machine) => machine.family === "VPS");
  const preview = vps.slice(0, 5);
  const pendingOrders = pending.filter((item) => !item.cloudService);
  const pendingOther = [...new Map([...hosting, ...domains, ...ssl].filter((row) => !row.paid).map((row) => [row.orderId, row])).values()];
  const pendingOrderIds = new Set([...pendingOrders.map((item) => item.order.id), ...pendingOther.map((row) => row.orderId)]);
  const pendingRenewals = cloudOrders.filter((order) => !order.paid && !pendingOrderIds.has(order.id));
  const recordedOther = hostingPaid + domainPaid + sslPaid;
  const machineNames = new Map(data.machines.map((machine) => [machine.id, machine.name]));
  const ticketPreview = recentTickets.slice(0, 5);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className={SECTION_TITLE_CLASS}>Xin chào, {name}</h1>
          <p className={`mt-2 ${SECTION_LEAD_CLASS}`}>Quản lý VPS Linux, VPS Windows, Dedicated Server và Web Hosting đã mua trên KEYON.</p>
        </div>
        <Link
          href="/buy"
          className={`inline-flex h-11 items-center rounded-xl bg-navy px-4 text-white ${CTA_LABEL_CLASS} ${CTA_PRIMARY_EFFECT}`}
        >
          Đăng ký dịch vụ mới
        </Link>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi href="/servers" icon={Server} tone="bg-sky-50 text-sky-700" label="Tổng số VPS" value={String(vpsTotal)} note={vpsTotal > 0 ? "Theo máy đã ghi nhận" : "Chưa có VPS"} />
        <Kpi href="/servers?view=active" icon={Play} tone="bg-emerald-50 text-emerald-700" label="Đang hoạt động" value={String(activeVps)} note={activeVps > 0 ? "Dịch vụ còn hạn" : "Chưa có máy đang hoạt động"} />
        <Kpi href="/hosting" icon={HardDrive} tone="bg-amber-50 text-amber-700" label="Hosting đã ghi nhận" value={String(hostingPaid)} note={hostingPaid > 0 ? "Theo đơn đã thanh toán" : "Chưa có Hosting"} />
        <Kpi href="/servers?view=expiring" icon={CalendarClock} tone="bg-violet-50 text-violet-700" label="Sắp hết hạn" value={String(expiring)} note="Trong 7 ngày" />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi href="/domains" icon={Globe} tone="bg-sky-50 text-sky-700" label="Tên miền đã thanh toán" value={String(domainPaid)} note={domainPaid > 0 ? "Theo đơn đã thanh toán" : "Chưa có tên miền"} />
        <Kpi href="/ssl" icon={Lock} tone="bg-emerald-50 text-emerald-700" label="SSL đã thanh toán" value={String(sslPaid)} note={sslPaid > 0 ? "Theo đơn đã thanh toán" : "Chưa có chứng chỉ SSL"} />
        <Kpi href="/dns" icon={Globe} tone="bg-amber-50 text-amber-700" label="Yêu cầu DNS" value={String(dnsTickets)} note={dnsTickets > 0 ? "Theo yêu cầu đã gửi" : "Gửi yêu cầu trỏ tên miền"} />
        <Kpi href="/support" icon={Headphones} tone="bg-violet-50 text-violet-700" label="Yêu cầu đang mở" value={String(openTickets)} note={openTickets > 0 ? "KEYON đang xử lý" : "Chưa có yêu cầu mở"} />
      </div>

      {dedicatedTotal > 0 || publicTotal > 0 ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <Kpi href="/dedicated" icon={Server} tone="bg-sky-50 text-sky-700" label="Dedicated Server đã ghi nhận" value={String(dedicatedTotal)} note={dedicatedTotal > 0 ? "Theo dõi máy chủ riêng" : "Chưa có Dedicated Server"} />
          <Kpi href="/public-cloud" icon={Activity} tone="bg-violet-50 text-violet-700" label="Public Cloud đã ghi nhận" value={String(publicTotal)} note={publicTotal > 0 ? "Theo dõi dự án đã ghi nhận" : "Chưa có Public Cloud"} />
        </div>
      ) : null}

      {pendingOrders.length > 0 ? (
        <section className={CARD_PORTAL}>
          <div className="flex items-center justify-between gap-3">
            <h2 className={CARD_TITLE_CLASS}>Đơn cloud đang xử lý</h2>
            <Link href="/billing" className={LINK_ACCENT_CLASS}>
              Xem đơn
            </Link>
          </div>
          <ul className="mt-4 space-y-3">
            {pendingOrders.map((item) => {
              const paid = Boolean(item.order.paidAt) || item.order.status === "PAID" || item.order.status === "FULFILLING";
              return (
                <li key={item.id} className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className={CARD_TITLE_CLASS}>{item.order.code}</p>
                    <p className={CARD_META_CLASS}>
                      {portalPlanLabel(item.variant.product.name, item.variant.name)} · Mã gói {item.variant.sku}
                      {" · "}
                      {paid ? "Đã thanh toán, đang chờ ghi nhận máy" : "Chờ thanh toán"}
                    </p>
                  </div>
                  <a
                    href={paid ? `${storefront}/account/orders/${item.order.id}` : `${storefront}/checkout/${item.order.id}`}
                    className={LINK_ACCENT_CLASS}
                  >
                    {paid ? "Xem đơn" : "Thanh toán"}
                  </a>
                </li>
              );
            })}
          </ul>
          {portalListCapped(pending.length, PORTAL_PENDING_TAKE) ? (
            <p className={`mt-3 ${CARD_META_CLASS}`}>Đang hiện các đơn VPS mới nhất.</p>
          ) : null}
        </section>
      ) : null}

      {pendingOther.length > 0 ? (
        <section className={CARD_PORTAL}>
          <div className="flex items-center justify-between gap-3">
            <h2 className={CARD_TITLE_CLASS}>Đơn Hosting, tên miền hoặc SSL chờ thanh toán</h2>
            <Link href="/billing?view=unpaid" className={LINK_ACCENT_CLASS}>
              Xem đơn
            </Link>
          </div>
          <ul className="mt-4 space-y-3">
            {pendingOther.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className={CARD_TITLE_CLASS}>{row.orderCode}</p>
                  <p className={CARD_META_CLASS}>
                    {row.plan} · Mã gói {row.sku} · {row.statusLabel}
                  </p>
                </div>
                <a href={`${storefront}/checkout/${row.orderId}`} className={LINK_ACCENT_CLASS}>
                  Thanh toán
                </a>
              </li>
            ))}
          </ul>
          {portalListCapped(hosting.length, PORTAL_PURCHASE_TAKE) ||
          portalListCapped(domains.length, PORTAL_PURCHASE_TAKE) ||
          portalListCapped(ssl.length, PORTAL_PURCHASE_TAKE) ? (
            <p className={`mt-3 ${CARD_META_CLASS}`}>Đang hiện các đơn Hosting, tên miền hoặc SSL mới nhất.</p>
          ) : null}
        </section>
      ) : null}

      {pendingRenewals.length > 0 ? (
        <section className={CARD_PORTAL}>
          <div className="flex items-center justify-between gap-3">
            <h2 className={CARD_TITLE_CLASS}>Đơn cloud hoặc gia hạn chờ thanh toán</h2>
            <Link href="/billing?view=unpaid" className={LINK_ACCENT_CLASS}>
              Xem đơn
            </Link>
          </div>
          <ul className="mt-4 space-y-3">
            {pendingRenewals.map((order) => (
              <li key={order.id} className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className={CARD_TITLE_CLASS}>{order.code}</p>
                  <p className={CARD_META_CLASS}>
                    {order.kind} · Chờ thanh toán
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

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(18rem,0.8fr)]">
        <section className={CARD_PORTAL}>
          <div className="flex items-center justify-between gap-3">
            <h2 className={CARD_TITLE_CLASS}>Danh sách máy chủ VPS</h2>
            <Link href="/servers" className={LINK_ACCENT_CLASS}>
              Xem tất cả
            </Link>
          </div>
          {preview.length === 0 ? (
            <div className="mt-6">
              <p className={EMPTY_TITLE_CLASS}>{recordedOther > 0 ? "Chưa có máy chủ VPS" : "Chưa có dịch vụ cloud"}</p>
              <p className={`mt-2 ${EMPTY_BODY_CLASS}`}>
                {recordedOther > 0
                  ? "Máy VPS sẽ hiện ở đây sau khi đơn đã được cấp phát và ghi nhận. Hosting, tên miền hoặc SSL đã thanh toán nằm ở các mục tương ứng."
                  : "Dịch vụ sẽ hiện ở đây sau khi đơn đã được cấp phát và ghi nhận."}
              </p>
              <div className="mt-4 flex flex-wrap gap-4">
                <Link href="/buy" className={LINK_ACCENT_CLASS}>
                  Đặt mua dịch vụ
                </Link>
                <Link href="/hosting" className={LINK_ACCENT_CLASS}>
                  Web Hosting
                </Link>
                <Link href="/dns" className={LINK_ACCENT_CLASS}>
                  Quản lý DNS
                </Link>
                <Link href="/support" className={LINK_ACCENT_CLASS}>
                  Hỗ trợ kỹ thuật
                </Link>
              </div>
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full text-left">
                <thead>
                  <tr className="border-b border-border">
                    <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Tên máy chủ</th>
                    <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Cấu hình</th>
                    <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>IP công cộng</th>
                    <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Trạng thái</th>
                    <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Hết hạn</th>
                    <th className={`py-2 ${TABLE_HEADER_CLASS}`}>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.map((machine) => (
                    <tr key={machine.id} className="border-b border-border/70">
                      <td className="py-3 pr-3">
                        <p className={TABLE_CELL_CLASS}>{machine.name}</p>
                        <p className={CARD_META_CLASS}>{machine.plan}</p>
                        <p className={CARD_META_CLASS}>Mã gói {machine.sku}</p>
                        <p className={CARD_META_CLASS}>Đơn {machine.orderCode}</p>
                      </td>
                      <td className={`py-3 pr-3 ${CARD_META_CLASS}`}>{machine.spec}</td>
                      <td className={`py-3 pr-3 ${TABLE_CELL_CLASS}`}>{machine.ipv4}</td>
                      <td className="py-3 pr-3">
                        <span className={`inline-flex rounded-full px-2 py-1 ${stateTone(machine.stateLabel)} ${BADGE_CLASS}`}>
                          {machine.stateLabel}
                        </span>
                        <p className={`mt-1 ${CARD_META_CLASS}`}>Đồng bộ {machine.lastSyncedLabel}</p>
                      </td>
                      <td className="py-3 pr-3">
                        <p className={TABLE_CELL_CLASS}>{machine.expiresLabel}</p>
                        <p className={CARD_META_CLASS}>{machine.daysLeft >= 0 ? `Còn ${machine.daysLeft} ngày` : "Đã tới hạn"}</p>
                      </td>
                      <td className="py-3">
                        <div className="flex flex-wrap gap-3">
                          <Link href={`/${machine.id}#console`} className={LINK_ACCENT_CLASS}>
                            Console
                          </Link>
                          <Link href={`/${machine.id}#power`} className={LINK_ACCENT_CLASS}>
                            Điều khiển
                          </Link>
                          <Link href={`/${machine.id}`} className={LINK_ACCENT_CLASS}>
                            Quản lý
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {portalListCapped(data.services.length, PORTAL_SERVICE_TAKE) ? (
            <p className={`mt-3 ${CARD_META_CLASS}`}>Đang hiện các dịch vụ cloud mới nhất.</p>
          ) : null}
        </section>

        <section className={CARD_PORTAL}>
          <div className="flex items-center justify-between gap-3">
            <h2 className={CARD_TITLE_CLASS}>{data.focus ? `Cấu hình ${data.focus.name}` : "Cấu hình gói"}</h2>
            {data.focus ? (
              <Link href={`/${data.focus.id}`} className={LINK_ACCENT_CLASS}>
                Chi tiết
              </Link>
            ) : null}
          </div>
          {data.focus ? (
            <dl className="mt-4 space-y-4">
              <Spec label="CPU" value={data.focus.cpu || "Chưa có trên gói đã mua"} />
              <Spec label="RAM" value={data.focus.ram || "Chưa có trên gói đã mua"} />
              <Spec label="Ổ cứng" value={data.focus.storage || "Chưa có trên gói đã mua"} />
              <p className={CARD_META_CLASS}>Cấu hình theo gói đã mua. KEYON chưa ghi nhận mức sử dụng CPU, RAM và ổ cứng theo thời gian thực.</p>
            </dl>
          ) : (
            <p className={`mt-4 ${EMPTY_BODY_CLASS}`}>Chưa có máy để hiện cấu hình gói.</p>
          )}
        </section>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <section className={CARD_PORTAL}>
          <h2 className={CARD_TITLE_CLASS}>Lưu lượng mạng</h2>
          {data.networkUsage.length === 0 ? (
            <p className={`mt-4 ${EMPTY_BODY_CLASS}`}>Lưu lượng mạng hiện khi KEYON đã ghi nhận số liệu đã xác minh trên máy.</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {data.networkUsage.slice(0, 6).map((row) => (
                <li key={row.id}>
                  <p className={BODY_CLASS}>
                    {machineNames.get(row.serviceId) ? `${machineNames.get(row.serviceId)} · ` : ""}
                    {row.quantity} {row.unit}
                  </p>
                  <p className={CARD_META_CLASS}>
                    {row.periodStart.toLocaleDateString("vi-VN")} – {row.periodEnd.toLocaleDateString("vi-VN")}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={CARD_PORTAL}>
          <h2 className={CARD_TITLE_CLASS}>Thao tác nhanh</h2>
          {data.focus?.family === "VPS" ? (
            <div className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <Link href={`/${data.focus.id}`} className={`rounded-xl border border-border px-3 py-3 ${BODY_CLASS} ${ELEVATION_NONE}`}>
                  Quản lý VPS
                </Link>
                <Link href={`/${data.focus.id}#console`} className={`rounded-xl border border-border px-3 py-3 ${BODY_CLASS} ${ELEVATION_NONE}`}>
                  Console
                </Link>
                {data.focus.hasSnapshot ? (
                  <Link href={`/${data.focus.id}#snapshot`} className={`rounded-xl border border-border px-3 py-3 ${BODY_CLASS} ${ELEVATION_NONE}`}>
                    Ảnh chụp
                  </Link>
                ) : null}
                {data.focus.hasBackup ? (
                  <Link href={`/${data.focus.id}#backup`} className={`rounded-xl border border-border px-3 py-3 ${BODY_CLASS} ${ELEVATION_NONE}`}>
                    Sao lưu
                  </Link>
                ) : null}
                <Link href={`/${data.focus.id}#request`} className={`rounded-xl border border-border px-3 py-3 ${BODY_CLASS} ${ELEVATION_NONE}`}>
                  Yêu cầu hỗ trợ
                </Link>
                <Link href={`/${data.focus.id}#renew`} className={`rounded-xl border border-border px-3 py-3 ${BODY_CLASS} ${ELEVATION_NONE}`}>
                  Gia hạn dịch vụ
                </Link>
              </div>
              {vps.find((machine) => machine.id === data.focus?.id)?.active ? (
                <VpsPowerActions serviceId={data.focus.id} providerState={data.focus.providerState} requestHref={`/${data.focus.id}#request`} />
              ) : (
                <p className={CARD_META_CLASS}>Máy chưa còn hạn dùng. Gia hạn để bật, tắt hoặc khởi động lại.</p>
              )}
            </div>
          ) : data.focus ? (
            <Link href={`/${data.focus.id}`} className={`mt-4 inline-flex ${LINK_ACCENT_CLASS}`}>
              Mở dịch vụ đang chọn
            </Link>
          ) : (
            <p className={`mt-4 ${EMPTY_BODY_CLASS}`}>Thao tác máy hiện khi tài khoản đã có VPS được ghi nhận.</p>
          )}
        </section>

        <section className={CARD_PORTAL}>
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-navy" aria-hidden />
              <h2 className={CARD_TITLE_CLASS}>Hoạt động gần đây</h2>
            </div>
            <Link href="/activity" className={LINK_ACCENT_CLASS}>
              Xem tất cả
            </Link>
          </div>
          {data.operations.length === 0 ? (
            <p className={`mt-4 ${EMPTY_BODY_CLASS}`}>Chưa có thao tác trên dịch vụ cloud.</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {data.operations.map((row) => (
                <li key={row.id}>
                  <Link href={`/${row.serviceId}`} className={BODY_CLASS}>
                    {row.label}
                    {machineNames.get(row.serviceId) ? ` · ${machineNames.get(row.serviceId)}` : ""}
                  </Link>
                  <p className={CARD_META_CLASS}>{row.atLabel}</p>
                </li>
              ))}
            </ul>
          )}
          {ticketPreview.length > 0 ? (
            <div className="mt-5 border-t border-border pt-4">
              <div className="flex items-center justify-between gap-3">
                <p className={CARD_TITLE_CLASS}>Yêu cầu hỗ trợ gần đây</p>
                <Link href="/support" className={LINK_ACCENT_CLASS}>
                  Xem tất cả
                </Link>
              </div>
              <ul className="mt-3 space-y-3">
                {ticketPreview.map((ticket) => (
                  <li key={ticket.id}>
                    <Link href={portalTicketSupportHref(ticket.orderId)} className={BODY_CLASS}>
                      {ticket.subject}
                    </Link>
                    <p className={CARD_META_CLASS}>
                      {ticket.statusLabel} · {ticket.createdLabel}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}

function stateTone(label: string) {
  if (label === "Đang chạy") return "bg-emerald-50 text-emerald-700";
  if (label === "Đã dừng") return "bg-amber-50 text-amber-700";
  return "bg-amber-50 text-amber-700";
}

function Kpi({
  href,
  icon: Icon,
  tone,
  label,
  value,
  note,
}: {
  href: string;
  icon: typeof Server;
  tone: string;
  label: string;
  value: string;
  note: string;
}) {
  return (
    <Link href={href} className={`${CARD_PORTAL} block ${ELEVATION_NONE}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className={CARD_META_CLASS}>{label}</p>
          <p className={`mt-2 ${STAT_VALUE_CLASS}`}>{value}</p>
        </div>
        <span className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${tone}`}>
          <Icon className="h-5 w-5" aria-hidden />
        </span>
      </div>
      <p className={`mt-3 ${CARD_META_CLASS}`}>{note}</p>
    </Link>
  );
}

function Spec({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className={CARD_META_CLASS}>{label}</dt>
      <dd className={BODY_CLASS}>{value}</dd>
    </div>
  );
}

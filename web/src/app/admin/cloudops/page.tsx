import Link from "next/link";
import { readSession } from "@/lib/auth";
import { staffHasCapability } from "@/lib/staff-access";
import { prisma } from "@/lib/db";
import { listPendingCloudProvisionJobs } from "@/server/cloudops/provision";
import { listAdminCloudServices } from "@/server/cloudops/access";
import { cloudOpsProviderStateLabel, readCloudOpsConnection } from "@/server/cloudops/sync";
import { cloudServiceLifecycleLabel } from "@/server/cloudops/lifecycle";
import { readLatestCloudFx } from "@/server/cloudops/fx";
import { cloudOpsAutoProvisionEnabled, cloudOpsLiveProvisionEnabled } from "@/server/cloudops/gates";
import { CloudOpsSyncButton } from "./sync-button";
import { CloudOpsProvisionButton } from "./provision-button";
import { CloudOpsCatalogButton } from "./catalog-button";
import { CloudOpsBackfillButton } from "./backfill-button";
import {
  ADMIN_PAGE_TITLE_CLASS,
  BODY_CLASS,
  CARD_META_CLASS,
  LINK_ACCENT_CLASS,
  SECTION_LEAD_CLASS,
  STAT_VALUE_CLASS,
  TABLE_CELL_CLASS,
} from "@/storefront/typography";

export const dynamic = "force-dynamic";

const SECTIONS = [
  ["overview", "Tổng quan"],
  ["orders", "Đơn và giao máy"],
  ["services", "Dịch vụ"],
  ["resources", "Tài nguyên"],
  ["operations", "Thao tác"],
  ["provider", "Nhà cung cấp"],
  ["pricing", "Catalog và giá"],
  ["renewals", "Gia hạn"],
  ["alerts", "Cảnh báo"],
] as const;

function money(value: number) {
  return `${value.toLocaleString("vi-VN")} đ`;
}

export default async function AdminCloudOpsPage({
  searchParams,
}: {
  searchParams: Promise<{ section?: string; q?: string }>;
}) {
  const session = await readSession();
  const params = await searchParams;
  const section = SECTIONS.some(([id]) => id === params.section) ? params.section! : "overview";
  const query = (params.q ?? "").trim().toLowerCase();
  const canOperate = session ? staffHasCapability(session.role, "fulfillment") : false;
  const canSeeCost = session?.role === "ADMIN" || session?.role === "FULFILLMENT";

  const [services, pending, connection, operations, alerts, mappings, catalog, fx, renewals, audits] =
    await Promise.all([
      listAdminCloudServices(),
      listPendingCloudProvisionJobs(),
      readCloudOpsConnection(),
      prisma.cloudOperation.findMany({ orderBy: { createdAt: "desc" }, take: 50 }),
      prisma.cloudOpsAlert.findMany({
        where: { status: { in: ["OPEN", "ACKNOWLEDGED"] } },
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
      prisma.cloudPlanMapping.findMany({ orderBy: { sku: "asc" } }),
      prisma.cloudCatalogPlan.findMany({ orderBy: { duration: "asc" } }),
      readLatestCloudFx(),
      prisma.cloudRenewal.findMany({
        include: { cloudService: { select: { customerEmail: true, expiresAt: true } } },
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
      prisma.auditLog.findMany({
        where: { action: { startsWith: "cloudops." } },
        orderBy: { createdAt: "desc" },
        take: 40,
      }),
    ]);

  const unknownOps = operations.filter((row) => row.status === "UNKNOWN");
  const failedOps = operations.filter((row) => row.status === "FAILED");
  const expiring = services.filter(
    (row) => row.status === "ACTIVE" && row.expiresAt.getTime() - Date.now() <= 7 * 24 * 60 * 60 * 1000,
  );
  const expired = services.filter((row) => row.status === "EXPIRED" || row.expiresAt.getTime() < Date.now());

  const filteredServices = services.filter((row) => {
    if (!query) return true;
    const resource = row.resources[0];
    return [row.order.code, row.customerEmail, row.sku, resource?.providerResourceId, resource?.ipv4]
      .filter(Boolean)
      .some((value) => String(value).toLowerCase().includes(query));
  });

  return (
    <div className="space-y-4">
      <div>
        <h1 className={ADMIN_PAGE_TITLE_CLASS}>CloudOps</h1>
        <p className={SECTION_LEAD_CLASS}>
          Bàn vận hành VPS. Cấp phát live và cấp phát tự động chỉ chạy khi đã được bật riêng. Mật khẩu không hiện ở đây.
        </p>
      </div>

      <nav className="flex flex-wrap gap-2">
        {SECTIONS.map(([id, label]) => (
          <Link
            key={id}
            href={`/admin/cloudops?section=${id}`}
            className={`rounded-xl border px-3 py-2 ${CARD_META_CLASS} ${
              section === id ? "border-navy text-navy" : "border-border"
            }`}
          >
            {label}
          </Link>
        ))}
      </nav>

      {section === "overview" ? (
        <section className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Kpi href="/admin/cloudops?section=services" label="Máy đang ghi nhận" value={String(services.length)} />
            <Kpi href="/admin/cloudops?section=orders" label="Đơn chờ xử lý" value={String(pending.length)} />
            <Kpi href="/admin/cloudops?section=operations" label="Thao tác chưa xác định" value={String(unknownOps.length)} />
            <Kpi href="/admin/cloudops?section=renewals" label="Sắp hết hạn" value={String(expiring.length)} />
          </div>
          <p className={BODY_CLASS}>
            Kết nối OVHcloud: {connection.reachable ? `đọc được, ${connection.providerMachineCount} máy` : "chưa đọc được"}.
            Cấp phát live: {cloudOpsLiveProvisionEnabled() ? "đang bật" : "đang tắt"}.
            Cấp phát tự động: {cloudOpsAutoProvisionEnabled() ? "đang bật" : "đang tắt"}.
          </p>
          <WorkQueue pending={pending.length} unknown={unknownOps.length} failed={failedOps.length} expired={expired.length} />
        </section>
      ) : null}

      {section === "orders" ? (
        <section className="space-y-3">
          <h2 className={SECTION_LEAD_CLASS}>Đơn chờ cấp phát hoặc giao máy</h2>
          {pending.length === 0 ? (
            <Empty text="Không có đơn VPS chờ xử lý." />
          ) : (
            pending.map((job) => (
              <div key={job.id} className="rounded-xl border border-border bg-card px-4 py-3">
                <p className={BODY_CLASS}>
                  <Link href={`/admin/orders/${job.order.id}`} className={LINK_ACCENT_CLASS}>
                    {job.order.code}
                  </Link>
                  {" · "}
                  {job.order.email}
                  {" · "}
                  {job.order.status}
                </p>
                <p className={CARD_META_CLASS}>
                  Timeline: đơn {job.order.status} → việc giao {job.status} → cấp phát{" "}
                  {job.orderItem.cloudProvisionAttempt?.status ?? "chưa có"} → máy{" "}
                  {job.orderItem.cloudService?.resources[0]?.providerResourceId ?? "chưa xác minh"}
                </p>
                {job.orderItem.cloudProvisionAttempt?.errorNote ? (
                  <p className={CARD_META_CLASS}>{job.orderItem.cloudProvisionAttempt.errorNote}</p>
                ) : null}
                {canOperate ? (
                  <div className="mt-2">
                    <CloudOpsProvisionButton jobId={job.id} />
                  </div>
                ) : null}
              </div>
            ))
          )}
        </section>
      ) : null}

      {section === "services" ? (
        <section className="space-y-3">
          <SearchForm section="services" query={params.q ?? ""} />
          <ServiceTable rows={filteredServices} canSeeCost={canSeeCost} />
        </section>
      ) : null}

      {section === "resources" ? (
        <section className="space-y-3">
          {filteredServices.length === 0 ? (
            <Empty text="Chưa có tài nguyên VPS." />
          ) : (
            <div className="overflow-x-auto rounded-xl border border-border bg-card">
              <table className="min-w-full text-left">
                <thead>
                  <tr className={CARD_META_CLASS}>
                    <th className="px-3 py-2 font-medium">Máy provider</th>
                    <th className="px-3 py-2 font-medium">Khách</th>
                    <th className="px-3 py-2 font-medium">IP</th>
                    <th className="px-3 py-2 font-medium">Trạng thái provider</th>
                    <th className="px-3 py-2 font-medium">Trạng thái tài nguyên</th>
                    <th className="px-3 py-2 font-medium">Vòng đời dịch vụ</th>
                    <th className="px-3 py-2 font-medium">Đồng bộ</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredServices.map((row) => {
                    const resource = row.resources[0];
                    return (
                      <tr key={row.id} className="border-t border-border">
                        <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{resource?.providerResourceId ?? "—"}</td>
                        <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{row.customerEmail}</td>
                        <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{resource?.ipv4 ?? "—"}</td>
                        <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>
                          {cloudOpsProviderStateLabel(resource?.providerState) ?? "Chưa đọc"}
                        </td>
                        <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{resource?.status ?? "—"}</td>
                        <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>
                          {cloudServiceLifecycleLabel({
                            status: row.status,
                            expiresAt: row.expiresAt,
                            renewalStatus: row.renewals[0]?.status,
                          })}
                        </td>
                        <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>
                          {resource?.lastSyncedAt ? resource.lastSyncedAt.toLocaleString("vi-VN") : "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}

      {section === "operations" ? (
        <section className="space-y-3">
          {operations.length === 0 ? (
            <Empty text="Chưa có thao tác CloudOps." />
          ) : (
            operations.map((row) => (
              <div key={row.id} className="rounded-xl border border-border bg-card px-4 py-3">
                <p className={BODY_CLASS}>
                  {row.type} · {row.status} · {row.actorSource}
                </p>
                <p className={CARD_META_CLASS}>
                  {row.createdAt.toLocaleString("vi-VN")}
                  {row.providerResourceId ? ` · ${row.providerResourceId}` : ""}
                  {row.safeErrorMessage ? ` · ${row.safeErrorMessage}` : ""}
                  {row.status === "UNKNOWN" ? " · Cần đối soát trước khi gửi lại" : ""}
                </p>
              </div>
            ))
          )}
        </section>
      ) : null}

      {section === "provider" ? (
        <section className="space-y-3">
          <p className={BODY_CLASS}>
            {connection.configured ? "Đã cấu hình khóa OVHcloud." : "Chưa cấu hình khóa OVHcloud."}{" "}
            {connection.reachable
              ? `Tài khoản đọc được, ${connection.providerMachineCount} máy.`
              : "Chưa đọc được tài khoản."}
          </p>
          <p className={CARD_META_CLASS}>
            Phương thức thanh toán OVHcloud và Partner Program vẫn là điều kiện bên ngoài. Thêm phương thức thanh toán không tự bật cấp phát.
          </p>
          {canOperate ? (
            <div className="flex flex-wrap gap-3">
              <CloudOpsSyncButton />
              <CloudOpsCatalogButton />
              <CloudOpsBackfillButton />
            </div>
          ) : null}
        </section>
      ) : null}

      {section === "pricing" ? (
        <section className="space-y-3">
          <p className={BODY_CLASS}>
            Giá bán giữ nguyên. Giá vốn dùng snapshot tỷ giá
            {fx.snapshot ? ` ${fx.snapshot.rateVnd.toLocaleString("vi-VN")} (${fx.snapshot.source})` : " chưa có"}.
            {fx.stale ? " Tỷ giá đã cũ." : ""} Phí Backup Standard chưa xác minh nên margin chưa đầy đủ.
          </p>
          {!canSeeCost ? <p className={CARD_META_CLASS}>Giá vốn chỉ hiện với vai trò vận hành.</p> : null}
          <div className="overflow-x-auto rounded-xl border border-border bg-card">
            <table className="min-w-full text-left">
              <thead>
                <tr className={CARD_META_CLASS}>
                  <th className="px-3 py-2 font-medium">SKU</th>
                  <th className="px-3 py-2 font-medium">Plan</th>
                  <th className="px-3 py-2 font-medium">Region</th>
                  <th className="px-3 py-2 font-medium">Kỳ hạn</th>
                  <th className="px-3 py-2 font-medium">Catalog provider</th>
                </tr>
              </thead>
              <tbody>
                {mappings.map((row) => {
                  const duration = row.durationMonths === 12 ? "P1Y" : row.durationMonths === 6 ? "P6M" : "P1M";
                  const plan = catalog.find((item) => item.planCode === row.planCode && item.duration === duration);
                  return (
                    <tr key={row.id} className="border-t border-border">
                      <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{row.sku}</td>
                      <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{row.planCode}</td>
                      <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{row.datacenter}</td>
                      <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{row.durationMonths} tháng</td>
                      <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>
                        {plan?.priceText ?? "Chưa đồng bộ catalog"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {section === "renewals" ? (
        <section className="space-y-3">
          {renewals.length === 0 && expiring.length === 0 ? (
            <Empty text="Chưa có lần gia hạn hoặc máy sắp hết hạn." />
          ) : (
            <>
              {expiring.map((row) => (
                <p key={row.id} className={BODY_CLASS}>
                  {row.customerEmail} hết hạn {row.expiresAt.toLocaleDateString("vi-VN")}. Việc tiếp theo: khách gia hạn trên KEYON.
                </p>
              ))}
              {renewals.map((row) => (
                <p key={row.id} className={BODY_CLASS}>
                  {row.cloudService.customerEmail} · {row.status} · hạn trước{" "}
                  {row.previousExpiresAt.toLocaleDateString("vi-VN")}
                </p>
              ))}
            </>
          )}
        </section>
      ) : null}

      {section === "alerts" ? (
        <section className="space-y-3">
          {alerts.length === 0 ? <Empty text="Không có cảnh báo CloudOps đang mở." /> : null}
          {alerts.map((row) => (
            <div key={row.id} className="rounded-xl border border-border bg-card px-4 py-3">
              <p className={BODY_CLASS}>
                {row.level} · {row.code} · {row.status}
              </p>
              <p className={CARD_META_CLASS}>
                {row.message} · {row.correlationId}
              </p>
            </div>
          ))}
          <h2 className={SECTION_LEAD_CLASS}>Nhật ký CloudOps</h2>
          {audits.length === 0 ? <Empty text="Chưa có nhật ký CloudOps." /> : null}
          {audits.map((row) => (
            <p key={row.id} className={CARD_META_CLASS}>
              {row.createdAt.toLocaleString("vi-VN")} · {row.action} · {row.entityType}
            </p>
          ))}
        </section>
      ) : null}
    </div>
  );
}

function Kpi({ href, label, value }: { href: string; label: string; value: string }) {
  return (
    <Link href={href} className="rounded-xl border border-border bg-card px-4 py-3">
      <p className={CARD_META_CLASS}>{label}</p>
      <p className={STAT_VALUE_CLASS}>{value}</p>
    </Link>
  );
}

function Empty({ text }: { text: string }) {
  return <p className={`rounded-xl border border-border bg-card px-4 py-6 ${BODY_CLASS}`}>{text}</p>;
}

function SearchForm({ section, query }: { section: string; query: string }) {
  return (
    <form className="flex flex-wrap gap-2" action="/admin/cloudops">
      <input type="hidden" name="section" value={section} />
      <input
        name="q"
        defaultValue={query}
        placeholder="Tìm đơn, khách, máy hoặc IP"
        className={`rounded-xl border border-border px-3 py-2 ${BODY_CLASS}`}
      />
      <button type="submit" className={`rounded-xl border border-border px-3 py-2 ${BODY_CLASS}`}>
        Tìm
      </button>
    </form>
  );
}

function WorkQueue({
  pending,
  unknown,
  failed,
  expired,
}: {
  pending: number;
  unknown: number;
  failed: number;
  expired: number;
}) {
  return (
    <div className="space-y-2">
      <h2 className={SECTION_LEAD_CLASS}>Việc cần làm</h2>
      <p className={BODY_CLASS}>
        <Link href="/admin/cloudops?section=orders" className={LINK_ACCENT_CLASS}>
          {pending} đơn chờ xử lý
        </Link>
      </p>
      <p className={BODY_CLASS}>
        <Link href="/admin/cloudops?section=operations" className={LINK_ACCENT_CLASS}>
          {unknown} thao tác chưa xác định, {failed} thao tác lỗi
        </Link>
      </p>
      <p className={BODY_CLASS}>
        <Link href="/admin/cloudops?section=renewals" className={LINK_ACCENT_CLASS}>
          {expired} máy hết hạn
        </Link>
      </p>
    </div>
  );
}

function ServiceTable({
  rows,
  canSeeCost,
}: {
  rows: Awaited<ReturnType<typeof listAdminCloudServices>>;
  canSeeCost: boolean;
}) {
  if (rows.length === 0) return <Empty text="Chưa có máy VPS đã giao." />;
  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-card">
      <table className="min-w-full text-left">
        <thead>
          <tr className={CARD_META_CLASS}>
            <th className="px-3 py-2 font-medium">Đơn</th>
            <th className="px-3 py-2 font-medium">Khách</th>
            <th className="px-3 py-2 font-medium">SKU</th>
            <th className="px-3 py-2 font-medium">Vòng đời</th>
            <th className="px-3 py-2 font-medium">Hạn dùng</th>
            <th className="px-3 py-2 font-medium">Giá bán</th>
            {canSeeCost ? <th className="px-3 py-2 font-medium">Giá vốn</th> : null}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-t border-border">
              <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>
                <Link href={`/admin/orders/${row.order.id}`} className={LINK_ACCENT_CLASS}>
                  {row.order.code}
                </Link>
              </td>
              <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{row.customerEmail}</td>
              <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{row.sku}</td>
              <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>
                {cloudServiceLifecycleLabel({
                  status: row.status,
                  expiresAt: row.expiresAt,
                  renewalStatus: row.renewals[0]?.status,
                })}
              </td>
              <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{row.expiresAt.toLocaleDateString("vi-VN")}</td>
              <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{money(row.salePriceVnd)}</td>
              {canSeeCost ? <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{money(row.costVnd)}</td> : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

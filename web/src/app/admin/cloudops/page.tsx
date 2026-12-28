import Link from "next/link";
import { readSession } from "@/lib/auth";
import { staffHasCapability } from "@/lib/staff-access";
import { AdminPageHeader } from "@/app/admin/ui/AdminPageHeader";
import { AdminStatCard } from "@/app/admin/ui/AdminStatCard";
import { cloudServiceLifecycleLabel } from "@/server/cloudops/lifecycle";
import { cloudFamilyLabel, cloudFamilyLifecycleLabel, cloudResourceKindLabel } from "@/server/cloudops/family";
import { cloudCapabilityStatusLabel } from "@/server/cloudops/capabilities";
import { cloudOpsProviderStateLabel } from "@/server/cloudops/sync";
import {
  cloudOpsAutoProvisionEnabled,
  cloudOpsLiveLifecycleEnabled,
  cloudOpsLiveProvisionEnabled,
  cloudOpsLiveRenewalEnabled,
  cloudOpsReinstallEnabled,
} from "@/server/cloudops/gates";
import {
  cloudOpsAdminHref,
  loadCloudOpsAlerts,
  loadCloudOpsOperations,
  loadCloudOpsOrders,
  loadCloudOpsOverview,
  loadCloudOpsPricing,
  loadCloudOpsProvider,
  loadCloudOpsRenewals,
  loadCloudOpsResourceFindings,
  loadCloudOpsResources,
  loadCloudOpsServices,
  parseCloudOpsAdminQuery,
} from "@/server/cloudops/admin-query";
import { CloudOpsSyncButton } from "./sync-button";
import { CloudOpsProvisionButton } from "./provision-button";
import { CloudOpsCatalogButton } from "./catalog-button";
import { CloudOpsBackfillButton } from "./backfill-button";
import { CloudOpsAlertAckButton, CloudOpsProvisionReconcileButton, CloudOpsReconcileButton, CloudOpsRenewalActionButton } from "./cloudops-actions";
import { cloudOpsPaymentVerified } from "@/server/cloudops/payment-gate";
import { CloudOpsBackupFeeForm, CloudOpsCostRefreshButton, CloudOpsMappingForm } from "./pricing-forms";
import {
  CloudOpsEmpty,
  CloudOpsError,
  CloudOpsFilterForm,
  CloudOpsPager,
  CloudOpsSectionNav,
  formatWhen,
  moneyVnd,
} from "./cloudops-chrome";
import {
  BODY_CLASS,
  CARD_META_CLASS,
  LINK_ACCENT_CLASS,
  SECTION_LEAD_CLASS,
  TABLE_CELL_CLASS,
} from "@/storefront/typography";

export const dynamic = "force-dynamic";

export default async function AdminCloudOpsPage({
  searchParams,
}: {
  searchParams: Promise<{ section?: string; q?: string; status?: string; type?: string; family?: string; page?: string }>;
}) {
  const session = await readSession();
  const query = parseCloudOpsAdminQuery(await searchParams);
  const canOperate = session ? staffHasCapability(session.role, "fulfillment") : false;
  const canSeeCost = session?.role === "ADMIN" || session?.role === "FULFILLMENT";

  try {
    return (
      <div className="space-y-4">
        <AdminPageHeader
          title="CloudOps"
          lead="Bàn vận hành VPS, Dedicated Server và Public Cloud. Cấp phát live và cấp phát tự động chỉ chạy khi đã được bật riêng. Mật khẩu không hiện ở đây."
          crumbs={[{ label: "CloudOps" }]}
        />
        <CloudOpsSectionNav section={query.section} />
        {query.section === "overview" ? <Overview canSeeCost={canSeeCost} /> : null}
        {query.section === "orders" ? <Orders query={query} canOperate={canOperate} /> : null}
        {query.section === "services" ? <Services query={query} canSeeCost={canSeeCost} /> : null}
        {query.section === "resources" ? <Resources query={query} /> : null}
        {query.section === "operations" ? <Operations query={query} canOperate={canOperate} /> : null}
        {query.section === "provider" ? <Provider canOperate={canOperate} /> : null}
        {query.section === "pricing" ? <Pricing canSeeCost={canSeeCost} /> : null}
        {query.section === "renewals" ? <Renewals query={query} canOperate={canOperate} /> : null}
        {query.section === "alerts" ? <Alerts query={query} canOperate={canOperate} /> : null}
      </div>
    );
  } catch {
    return (
      <div className="space-y-4">
        <AdminPageHeader title="CloudOps" crumbs={[{ label: "CloudOps" }]} />
        <CloudOpsError text="Chưa đọc được dữ liệu CloudOps. Thử tải lại trang." />
      </div>
    );
  }
}

async function Overview({ canSeeCost }: { canSeeCost: boolean }) {
  const data = await loadCloudOpsOverview();
  return (
    <section className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <AdminStatCard label="Tổng dịch vụ" value={data.serviceCount} href={cloudOpsAdminHref("services")} />
        <AdminStatCard label="Đơn chờ xử lý" value={data.pendingJobs} href={cloudOpsAdminHref("orders", { status: "pending" })} warn={data.pendingJobs > 0} />
        <AdminStatCard label="Máy đang chạy" value={data.runningMachines} href={cloudOpsAdminHref("resources")} />
        <AdminStatCard label="Máy gặp lỗi" value={data.failedMachines} href={cloudOpsAdminHref("resources")} warn={data.failedMachines > 0} />
        <AdminStatCard label="Thao tác đang chạy" value={data.runningOps} href={cloudOpsAdminHref("operations", { status: "RUNNING" })} />
        <AdminStatCard label="Thao tác chưa xác định" value={data.unknownOps} href={cloudOpsAdminHref("operations", { status: "UNKNOWN" })} warn={data.unknownOps > 0} />
        <AdminStatCard label="Sắp hết hạn" value={data.expiring} href={cloudOpsAdminHref("renewals")} warn={data.expiring > 0} />
        <AdminStatCard
          label="Doanh thu đã ghi"
          value={data.hasMoney ? moneyVnd(data.saleVnd) : "Chưa có"}
          href={cloudOpsAdminHref("services")}
          hint={data.hasMoney ? "Tổng giá bán của dịch vụ đã tạo" : "Chưa có dịch vụ để tính"}
        />
      </div>
      {canSeeCost ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <AdminStatCard
            label="Giá vốn đã ghi"
            value={data.marginComplete ? moneyVnd(data.costVnd) : "Chưa đủ dữ liệu chi phí"}
            href={cloudOpsAdminHref("pricing")}
          />
          <AdminStatCard
            label="Lợi nhuận tạm tính"
            value={data.marginComplete && data.profitVnd != null ? moneyVnd(data.profitVnd) : "Chưa đủ dữ liệu chi phí"}
            href={cloudOpsAdminHref("pricing")}
            hint={data.marginComplete ? "Đã gồm giá vốn và phí Backup Standard đã xác minh" : "Chỉ hiện khi giá vốn, phí backup và tỷ giá đã đủ"}
          />
        </div>
      ) : (
        <p className={CARD_META_CLASS}>Giá vốn và lợi nhuận chỉ hiện với vai trò vận hành.</p>
      )}
      <p className={BODY_CLASS}>
        Cấp phát live: {cloudOpsLiveProvisionEnabled() ? "đang bật" : "đang tắt"}. Cấp phát tự động:{" "}
        {cloudOpsAutoProvisionEnabled() ? "đang bật" : "đang tắt"}. Gia hạn live:{" "}
        {cloudOpsLiveRenewalEnabled() ? "đang bật" : "đang tắt"}. Vòng đời máy:{" "}
        {cloudOpsLiveLifecycleEnabled() ? "đang bật" : "đang tắt"}. Cài lại máy:{" "}
        {cloudOpsReinstallEnabled() ? "đang bật" : "đang tắt"}. Thời gian gia hạn thêm sau hạn: {data.graceHours} giờ.
      </p>
      <p className={CARD_META_CLASS}>
        Đồng bộ gần nhất: {formatWhen(data.account?.lastSyncAt)}.
        {data.syncStale ? " Đồng bộ đang cũ hoặc lần đọc gần nhất không thành công." : ""}
        {data.fx.stale ? " Tỷ giá dùng cho giá vốn đã cũ." : ""}
      </p>
    </section>
  );
}

async function Orders({
  query,
  canOperate,
}: {
  query: ReturnType<typeof parseCloudOpsAdminQuery>;
  canOperate: boolean;
}) {
  const data = await loadCloudOpsOrders(query);
  return (
    <section className="space-y-3">
      <CloudOpsFilterForm
        query={query}
        statusOptions={[
          ["pending", "Chờ cấp phát"],
          ["running", "Đang cấp phát"],
          ["unknown", "Cần đối soát"],
          ["failed", "Cấp phát thất bại"],
          ["ready", "Đã READY"],
          ["PENDING_PAYMENT", "Chờ thanh toán"],
          ["PAID", "Đã thanh toán"],
          ["FULFILLING", "Đang giao"],
          ["COMPLETED", "Hoàn tất"],
        ]}
      />
      {data.rows.length === 0 ? (
        <CloudOpsEmpty text="Không có đơn CloudOps khớp bộ lọc." />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="min-w-full text-left">
            <thead>
              <tr className={CARD_META_CLASS}>
                <th className="px-3 py-2 font-medium">Đơn</th>
                <th className="px-3 py-2 font-medium">Khách</th>
                <th className="px-3 py-2 font-medium">SKU</th>
                <th className="px-3 py-2 font-medium">Thanh toán</th>
                <th className="px-3 py-2 font-medium">Giao máy</th>
                <th className="px-3 py-2 font-medium">Cấp phát</th>
                <th className="px-3 py-2 font-medium">Máy</th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((row) => {
                const job = row.fulfillmentJobs[0];
                return (
                  <tr key={row.id} className="border-t border-border">
                    <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>
                      <Link href={`/admin/cloudops/orders/${row.id}`} className={LINK_ACCENT_CLASS}>
                        {row.order.code}
                      </Link>
                    </td>
                    <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{row.order.email}</td>
                    <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{row.variant.sku}</td>
                    <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>
                      {row.order.status}
                      {row.order.payments[0] ? ` · ${row.order.payments[0].status}` : ""}
                    </td>
                    <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{job?.status ?? "—"}</td>
                    <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>
                      {row.cloudRenewal ? `Gia hạn ${row.cloudRenewal.status}` : (row.cloudProvisionAttempt?.status ?? "Chưa có")}
                    </td>
                    <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>
                      {row.cloudService?.resources[0]?.providerResourceId ?? "Chưa có"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {canOperate
        ? data.rows
            .filter((row) => {
              const job = row.fulfillmentJobs[0];
              const paid = cloudOpsPaymentVerified({
                status: row.order.status,
                paidAt: row.order.paidAt,
                payments: row.order.payments,
              });
              const attempt = row.cloudProvisionAttempt?.status;
              return paid && job?.status === "WAITING_HUMAN" && !row.cloudRenewal && attempt !== "SUCCEEDED";
            })
            .map((row) => {
              const attempt = row.cloudProvisionAttempt?.status;
              const needsReconcile = attempt === "UNKNOWN" || attempt === "WAITING_MACHINE" || attempt === "RUNNING";
              const liveBlocked = !cloudOpsLiveProvisionEnabled();
              return (
              <div key={`action-${row.id}`} className="rounded-xl border border-border bg-card px-4 py-3">
                <p className={BODY_CLASS}>
                  {row.order.code} · {row.title}
                </p>
                <p className={CARD_META_CLASS}>
                  {row.cloudProvisionAttempt?.errorNote ??
                    (needsReconcile
                      ? "Cấp phát chưa xác định. Đối soát trước khi gửi lại."
                      : liveBlocked
                        ? "Cấp phát live đang tắt."
                        : "Đơn đã thanh toán và đang chờ cấp phát.")}
                </p>
                <div className="mt-2">
                  {needsReconcile ? (
                    <CloudOpsProvisionReconcileButton jobId={row.fulfillmentJobs[0].id} />
                  ) : liveBlocked ? null : (
                    <CloudOpsProvisionButton jobId={row.fulfillmentJobs[0].id} />
                  )}
                </div>
              </div>
              );
            })
        : null}
      <CloudOpsPager query={query} total={data.total} />
    </section>
  );
}

async function Services({
  query,
  canSeeCost,
}: {
  query: ReturnType<typeof parseCloudOpsAdminQuery>;
  canSeeCost: boolean;
}) {
  const data = await loadCloudOpsServices(query);
  return (
    <section className="space-y-3">
      <CloudOpsFilterForm
        query={query}
        statusOptions={[
          ["ACTIVE", "Đang dùng"],
          ["EXPIRED", "Hết hạn"],
          ["CANCELLED", "Đã hủy"],
          ["expiring", "Sắp hết hạn"],
        ]}
      />
      {data.rows.length === 0 ? (
        <CloudOpsEmpty text="Chưa có dịch vụ VPS khớp bộ lọc." />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="min-w-full text-left">
            <thead>
              <tr className={CARD_META_CLASS}>
                <th className="px-3 py-2 font-medium">Dịch vụ</th>
                <th className="px-3 py-2 font-medium">Khách</th>
                <th className="px-3 py-2 font-medium">Dòng</th>
                <th className="px-3 py-2 font-medium">SKU</th>
                <th className="px-3 py-2 font-medium">Vòng đời</th>
                <th className="px-3 py-2 font-medium">Bắt đầu</th>
                <th className="px-3 py-2 font-medium">Hết hạn</th>
                <th className="px-3 py-2 font-medium">Máy</th>
                <th className="px-3 py-2 font-medium">Giá bán</th>
                {canSeeCost ? <th className="px-3 py-2 font-medium">Giá vốn</th> : null}
              </tr>
            </thead>
            <tbody>
              {data.rows.map((row) => (
                <tr key={row.id} className="border-t border-border">
                  <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>
                    <Link href={`/admin/cloudops/services/${row.id}`} className={LINK_ACCENT_CLASS}>
                      {row.order.code}
                    </Link>
                  </td>
                  <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{row.customerEmail}</td>
                  <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{cloudFamilyLabel(row.family)}</td>
                  <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{row.sku}</td>
                  <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>
                    {cloudFamilyLifecycleLabel({
                      family: row.family,
                      status: row.status,
                      lifecyclePhase: row.lifecyclePhase,
                      expiresAt: row.expiresAt,
                    }) ?? cloudServiceLifecycleLabel({
                      status: row.status,
                      expiresAt: row.expiresAt,
                      renewalStatus: row.renewals[0]?.status,
                      resourceState: row.resources[0]?.providerState,
                    })}
                  </td>
                  <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{row.startsAt.toLocaleDateString("vi-VN")}</td>
                  <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{row.expiresAt.toLocaleDateString("vi-VN")}</td>
                  <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{row.resources[0]?.providerResourceId ?? "—"}</td>
                  <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{moneyVnd(row.salePriceVnd)}</td>
                  {canSeeCost ? <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{moneyVnd(row.costVnd)}</td> : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <CloudOpsPager query={query} total={data.total} />
    </section>
  );
}

async function Resources({ query }: { query: ReturnType<typeof parseCloudOpsAdminQuery> }) {
  const data = await loadCloudOpsResources(query);
  const findings = await loadCloudOpsResourceFindings();
  return (
    <section className="space-y-3">
      <p className={CARD_META_CLASS}>
        Dịch vụ chưa gắn máy {findings.unlinked} · máy không thấy trên nhà cung cấp {findings.missing} · chưa đồng bộ gần đây{" "}
        {findings.stale} · mã máy trùng {findings.duplicates}
      </p>
      <CloudOpsFilterForm
        query={query}
        statusOptions={[
          ["RECORDED", "Đã ghi"],
          ["SYNCED", "Đã đồng bộ"],
          ["MISSING", "Không thấy trên nhà cung cấp"],
          ["UNKNOWN", "Chưa xác định"],
        ]}
      />
      {data.rows.length === 0 ? (
        <CloudOpsEmpty text="Chưa có tài nguyên VPS khớp bộ lọc." />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="min-w-full text-left">
            <thead>
              <tr className={CARD_META_CLASS}>
                <th className="px-3 py-2 font-medium">Tài nguyên</th>
                <th className="px-3 py-2 font-medium">Loại</th>
                <th className="px-3 py-2 font-medium">Hostname</th>
                <th className="px-3 py-2 font-medium">IP</th>
                <th className="px-3 py-2 font-medium">Region</th>
                <th className="px-3 py-2 font-medium">Hệ điều hành</th>
                <th className="px-3 py-2 font-medium">Trạng thái máy</th>
                <th className="px-3 py-2 font-medium">Đồng bộ</th>
                <th className="px-3 py-2 font-medium">Dịch vụ</th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((row) => (
                <tr key={row.id} className="border-t border-border">
                  <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>
                    <Link href={`/admin/cloudops/resources/${row.id}`} className={LINK_ACCENT_CLASS}>
                      {row.providerResourceId}
                    </Link>
                  </td>
                  <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{cloudResourceKindLabel(row.kind)}</td>
                  <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{row.hostname ?? "—"}</td>
                  <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{row.ipv4}</td>
                  <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{row.region}</td>
                  <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{row.osImage}</td>
                  <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>
                    {cloudOpsProviderStateLabel(row.providerState) ?? row.status}
                  </td>
                  <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{formatWhen(row.lastSyncedAt)}</td>
                  <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>
                    <Link href={`/admin/cloudops/services/${row.cloudService.id}`} className={LINK_ACCENT_CLASS}>
                      {row.cloudService.customerEmail}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <CloudOpsPager query={query} total={data.total} />
    </section>
  );
}

async function Operations({
  query,
  canOperate,
}: {
  query: ReturnType<typeof parseCloudOpsAdminQuery>;
  canOperate: boolean;
}) {
  const data = await loadCloudOpsOperations(query);
  return (
    <section className="space-y-3">
      <CloudOpsFilterForm
        query={query}
        statusOptions={[
          ["PENDING", "Chờ"],
          ["RUNNING", "Đang chạy"],
          ["SUCCEEDED", "Thành công"],
          ["FAILED", "Lỗi"],
          ["UNKNOWN", "Chưa xác định"],
        ]}
        typeOptions={[
          ["PROVISION", "Cấp phát"],
          ["START", "Bật"],
          ["STOP", "Tắt"],
          ["REBOOT", "Khởi động lại"],
          ["CONSOLE", "Console"],
          ["SNAPSHOT_CREATE", "Tạo ảnh chụp"],
          ["SNAPSHOT_REVERT", "Khôi phục ảnh chụp"],
          ["SNAPSHOT_DELETE", "Xóa ảnh chụp"],
          ["BACKUP_RESTORE", "Khôi phục sao lưu"],
          ["REINSTALL", "Cài lại"],
          ["RENEW", "Gia hạn"],
          ["EXPIRE_STOP", "Dừng khi hết hạn"],
          ["SYNC", "Đồng bộ"],
        ]}
      />
      {data.rows.length === 0 ? (
        <CloudOpsEmpty text="Chưa có thao tác CloudOps khớp bộ lọc." />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="min-w-full text-left">
            <thead>
              <tr className={CARD_META_CLASS}>
                <th className="px-3 py-2 font-medium">Thao tác</th>
                <th className="px-3 py-2 font-medium">Trạng thái</th>
                <th className="px-3 py-2 font-medium">Người thực hiện</th>
                <th className="px-3 py-2 font-medium">Máy</th>
                <th className="px-3 py-2 font-medium">Bắt đầu</th>
                <th className="px-3 py-2 font-medium">Kết thúc</th>
                <th className="px-3 py-2 font-medium">Kết quả</th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((row) => (
                <tr key={row.id} className="border-t border-border">
                  <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>
                    <Link href={`/admin/cloudops/operations/${row.id}`} className={LINK_ACCENT_CLASS}>
                      {row.type}
                    </Link>
                  </td>
                  <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{row.status}</td>
                  <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{row.actor?.email ?? row.actorSource}</td>
                  <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{row.providerResourceId ?? "—"}</td>
                  <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{formatWhen(row.startedAt ?? row.createdAt)}</td>
                  <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{formatWhen(row.finishedAt)}</td>
                  <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>
                    {row.safeErrorMessage ?? row.reconciliationNote ?? "—"}
                    {canOperate && (row.status === "UNKNOWN" || row.status === "RUNNING") ? (
                      <div className="mt-2">
                        <CloudOpsReconcileButton operationId={row.id} />
                      </div>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <CloudOpsPager query={query} total={data.total} />
    </section>
  );
}

async function Provider({ canOperate }: { canOperate: boolean }) {
  const data = await loadCloudOpsProvider();
  return (
    <section className="space-y-3">
      <p className={SECTION_LEAD_CLASS}>
        Khóa nhà cung cấp được lưu mã hóa. Màn hình này không hiện secret. Thêm phương thức thanh toán không tự bật cấp phát.
      </p>
      {data.accounts.length === 0 ? <CloudOpsEmpty text="Chưa có tài khoản nhà cung cấp." /> : null}
      {data.accounts.map((account) => (
        <div key={account.id} className="rounded-xl border border-border bg-card px-4 py-3">
          <p className={BODY_CLASS}>
            {account.label} · {account.provider} · {account.subsidiary}
            {account.active ? "" : " · chưa kích hoạt"}
          </p>
          <p className={CARD_META_CLASS}>Điểm API: {account.apiEndpoint}</p>
          <p className={CARD_META_CLASS}>
            Khóa:{" "}
            {account.credential
              ? `đã lưu, cập nhật ${formatWhen(account.credential.updatedAt)}`
              : account.secrets[0]
                ? `đã lưu (${account.secrets[0].mode === "LIVE" ? "thật" : "sandbox"}), cập nhật ${formatWhen(account.secrets[0].updatedAt)}`
                : "chưa lưu"}
          </p>
          <p className={CARD_META_CLASS}>
            Đồng bộ máy: {formatWhen(account.lastSyncAt)} · {account.lastSyncOk === false ? "lỗi" : account.lastSyncOk ? "ổn" : "chưa đọc"}
            {account.lastSyncNote ? ` · ${account.lastSyncNote}` : ""}
          </p>
          <p className={CARD_META_CLASS}>
            Đồng bộ catalog: {formatWhen(account.lastCatalogSyncAt)}
            {account.lastCatalogSyncNote ? ` · ${account.lastCatalogSyncNote}` : ""}
          </p>
        </div>
      ))}
      {canOperate ? (
        <div className="flex flex-wrap gap-3">
          <CloudOpsSyncButton />
          <CloudOpsCatalogButton />
          <CloudOpsBackfillButton />
        </div>
      ) : null}
      <h2 className={SECTION_LEAD_CLASS}>Lịch sử đồng bộ</h2>
      {data.syncOps.length === 0 ? <CloudOpsEmpty text="Chưa có lần đồng bộ được ghi lại." /> : null}
      {data.syncOps.map((row) => (
        <p key={row.id} className={CARD_META_CLASS}>
          <Link href={`/admin/cloudops/operations/${row.id}`} className={LINK_ACCENT_CLASS}>
            {row.type}
          </Link>
          {" · "}
          {row.status} · {formatWhen(row.createdAt)}
          {row.safeErrorMessage ? ` · ${row.safeErrorMessage}` : ""}
        </p>
      ))}
    </section>
  );
}

async function Pricing({ canSeeCost }: { canSeeCost: boolean }) {
  const data = await loadCloudOpsPricing();
  const backupUnknown = data.backupFees.some((row) => row.status !== "RECORDED" || row.amountCents == null);
  return (
    <section className="space-y-4">
      <p className={BODY_CLASS}>
        Giá bán KEYON giữ nguyên. Tỷ giá giá vốn:{" "}
        {data.fx.snapshot
          ? `${data.fx.snapshot.rateVnd.toLocaleString("vi-VN")} · ${data.fx.snapshot.source} · ${formatWhen(data.fx.snapshot.capturedAt)}`
          : "chưa có snapshot"}
        . {data.fx.stale ? "Tỷ giá đã cũ." : ""} {data.fxProvider.note}
      </p>
      {!canSeeCost ? <p className={CARD_META_CLASS}>Chi phí nhà cung cấp chỉ hiện với vai trò vận hành.</p> : null}
      {canSeeCost ? <CloudOpsCostRefreshButton /> : null}

      <h2 className={SECTION_LEAD_CLASS}>Catalog KEYON</h2>
      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="min-w-full text-left">
          <thead>
            <tr className={CARD_META_CLASS}>
              <th className="px-3 py-2 font-medium">SKU</th>
              <th className="px-3 py-2 font-medium">Tên</th>
              <th className="px-3 py-2 font-medium">Giá bán</th>
              <th className="px-3 py-2 font-medium">Đang bán</th>
            </tr>
          </thead>
          <tbody>
            {data.variants.map((row) => (
              <tr key={row.sku} className="border-t border-border">
                <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{row.sku}</td>
                <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{row.name}</td>
                <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{moneyVnd(row.priceVnd)}</td>
                <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{row.active ? "Có" : "Không"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className={SECTION_LEAD_CLASS}>Capability theo dòng sản phẩm</h2>
      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="min-w-full text-left">
          <thead>
            <tr className={CARD_META_CLASS}>
              <th className="px-3 py-2 font-medium">Dòng</th>
              <th className="px-3 py-2 font-medium">Capability</th>
              <th className="px-3 py-2 font-medium">Trạng thái</th>
              <th className="px-3 py-2 font-medium">Ghi chú</th>
            </tr>
          </thead>
          <tbody>
            {data.capabilities.map((row) => (
              <tr key={`${row.family}-${row.id}`} className="border-t border-border">
                <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{cloudFamilyLabel(row.family)}</td>
                <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{row.label}</td>
                <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{cloudCapabilityStatusLabel(row.status)}</td>
                <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{row.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className={SECTION_LEAD_CLASS}>Catalog provider</h2>
      {data.catalog.length === 0 ? <CloudOpsEmpty text="Chưa đồng bộ catalog OVHcloud." /> : null}
      {data.catalog.length > 0 ? (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="min-w-full text-left">
            <thead>
              <tr className={CARD_META_CLASS}>
                <th className="px-3 py-2 font-medium">Plan</th>
                <th className="px-3 py-2 font-medium">Region</th>
                <th className="px-3 py-2 font-medium">Kỳ hạn</th>
                <th className="px-3 py-2 font-medium">Giá catalog</th>
                <th className="px-3 py-2 font-medium">Hệ điều hành catalog</th>
                <th className="px-3 py-2 font-medium">Đồng bộ</th>
              </tr>
            </thead>
            <tbody>
              {data.catalog.map((row) => (
                <tr key={row.id} className="border-t border-border">
                  <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{row.planCode}</td>
                  <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{row.datacenter}</td>
                  <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{row.duration}</td>
                  <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{canSeeCost ? (row.priceText ?? "—") : "Ẩn"}</td>
                  <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>
                    {Array.isArray(row.osImages) ? `${row.osImages.length} hệ điều hành` : "Catalog chưa trả danh sách"}
                  </td>
                  <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{formatWhen(row.syncedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      <h2 className={SECTION_LEAD_CLASS}>Mapping và margin</h2>
      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="min-w-full text-left">
          <thead>
            <tr className={CARD_META_CLASS}>
                <th className="px-3 py-2 font-medium">SKU</th>
              <th className="px-3 py-2 font-medium">Dòng</th>
              <th className="px-3 py-2 font-medium">Plan</th>
              <th className="px-3 py-2 font-medium">Region</th>
              <th className="px-3 py-2 font-medium">Kỳ hạn</th>
              <th className="px-3 py-2 font-medium">OS</th>
              <th className="px-3 py-2 font-medium">Giá bán</th>
              {canSeeCost ? <th className="px-3 py-2 font-medium">Giá catalog</th> : null}
              {canSeeCost ? <th className="px-3 py-2 font-medium">Margin</th> : null}
            </tr>
          </thead>
          <tbody>
            {data.mappings.map((row) => {
              const duration = row.durationMonths === 12 ? "P1Y" : row.durationMonths === 6 ? "P6M" : "P1M";
              const plan = data.catalog.find((item) => item.planCode === row.planCode && item.duration === duration);
              const variant = data.variants.find((item) => item.sku === row.sku);
              const latest = data.snapshots.find((item) => item.sku === row.sku);
              const marginComplete = Boolean(latest?.marginComplete && latest.estimatedCostVnd != null && variant);
              return (
                <tr key={row.id} className="border-t border-border">
                  <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{row.sku}</td>
                  <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>
                    {cloudFamilyLabel(row.family)}
                    {row.enabled ? "" : " · tắt"}
                  </td>
                  <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{row.planCode}</td>
                  <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{row.datacenter}</td>
                  <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{row.durationMonths} tháng</td>
                  <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{row.osImages.length} hệ điều hành</td>
                  <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{variant ? moneyVnd(variant.priceVnd) : "—"}</td>
                  {canSeeCost ? (
                    <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{plan?.priceText ?? "Chưa đồng bộ catalog"}</td>
                  ) : null}
                  {canSeeCost ? (
                    <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>
                      {marginComplete && variant && latest?.estimatedCostVnd != null
                        ? moneyVnd(variant.priceVnd - latest.estimatedCostVnd)
                        : "Chưa đủ chi phí"}
                    </td>
                  ) : null}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {canSeeCost ? (
        <div className="grid gap-3 lg:grid-cols-3">
          {data.mappings.filter((row) => row.family === "VPS").map((row) => (
            <CloudOpsMappingForm
              key={row.id}
              sku={row.sku}
              planCode={row.planCode}
              datacenter={row.datacenter}
              durationMonths={row.durationMonths}
              osImages={row.osImages}
            />
          ))}
        </div>
      ) : null}

      <h2 className={SECTION_LEAD_CLASS}>Phí Backup Standard</h2>
      <p className={CARD_META_CLASS}>
        {backupUnknown
          ? "Phí Backup Standard chưa xác minh. Không điền phí giả và không dùng margin như số đã chốt."
          : "Phí backup đã được ghi từ nguồn xác minh."}
      </p>
      {data.backupFees.map((row) => (
        <div key={row.id} className="space-y-2 rounded-xl border border-border bg-card px-4 py-3">
          <p className={BODY_CLASS}>
            {row.sku} · {row.status === "RECORDED" && row.amountCents != null ? `${row.amountCents} ${row.currency ?? ""}` : "chưa xác minh"}
          </p>
          <p className={CARD_META_CLASS}>
            {row.source ? `Nguồn ${row.source}` : "Chưa có nguồn"}
            {row.capturedAt ? ` · ${formatWhen(row.capturedAt)}` : ""}
            {row.note ? ` · ${row.note}` : ""}
          </p>
          {canSeeCost ? <CloudOpsBackupFeeForm sku={row.sku} /> : null}
        </div>
      ))}

      <h2 className={SECTION_LEAD_CLASS}>Lịch sử giá vốn</h2>
      {data.snapshots.length === 0 ? <CloudOpsEmpty text="Chưa có snapshot giá vốn." /> : null}
      {data.snapshots.map((row) => (
        <p key={row.id} className={CARD_META_CLASS}>
          {formatWhen(row.createdAt)} · {row.sku} · bán {moneyVnd(row.salePriceVnd)}
          {canSeeCost && row.estimatedCostVnd != null ? ` · vốn ${moneyVnd(row.estimatedCostVnd)}` : ""}
          {row.fxRateVnd ? ` · tỷ giá ${row.fxRateVnd.toLocaleString("vi-VN")}` : ""}
          {row.fxSource ? ` · ${row.fxSource}` : ""}
          {` · backup ${row.backupFeeStatus}`}
          {row.marginComplete ? "" : " · margin chưa đầy đủ"}
        </p>
      ))}
    </section>
  );
}

async function Renewals({
  query,
  canOperate,
}: {
  query: ReturnType<typeof parseCloudOpsAdminQuery>;
  canOperate: boolean;
}) {
  const data = await loadCloudOpsRenewals(query);
  return (
    <section className="space-y-3">
      <p className={BODY_CLASS}>
        Thời gian gia hạn thêm sau hạn đang là {data.graceHours} giờ. Máy không bị xóa khi hết hạn. Gia hạn nhà cung cấp chỉ chạy sau khi thanh toán hợp lệ.
      </p>
      <CloudOpsFilterForm
        query={query}
        statusOptions={[
          ["PENDING_PAYMENT", "Chờ thanh toán"],
          ["PAID", "Đã thanh toán"],
          ["RENEWING", "Đang gia hạn"],
          ["SUCCEEDED", "Đã gia hạn"],
          ["FAILED", "Lỗi"],
          ["UNKNOWN", "Chưa xác định"],
        ]}
      />
      <h2 className={SECTION_LEAD_CLASS}>Sắp hết hạn</h2>
      {data.expiring.length === 0 ? <CloudOpsEmpty text="Không có dịch vụ sắp hết hạn." /> : null}
      {data.expiring.map((row) => (
        <p key={row.id} className={BODY_CLASS}>
          <Link href={`/admin/cloudops/services/${row.id}`} className={LINK_ACCENT_CLASS}>
            {row.order.code}
          </Link>
          {" · "}
          {row.customerEmail} · hạn {row.expiresAt.toLocaleDateString("vi-VN")}
          {row.renewals[0] ? ` · gia hạn ${row.renewals[0].status}` : " · chưa có đơn gia hạn"}
        </p>
      ))}
      <h2 className={SECTION_LEAD_CLASS}>Đang trong thời hạn gia hạn thêm</h2>
      {data.graceHours <= 0 ? (
        <CloudOpsEmpty text="Thời hạn gia hạn thêm hiện là 0 giờ theo cấu hình." />
      ) : data.grace.length === 0 ? (
        <CloudOpsEmpty text="Không có dịch vụ trong thời hạn gia hạn thêm." />
      ) : null}
      {data.grace.map((row) => (
        <p key={row.id} className={BODY_CLASS}>
          <Link href={`/admin/cloudops/services/${row.id}`} className={LINK_ACCENT_CLASS}>
            {row.order.code}
          </Link>
          {" · "}
          {row.customerEmail} · hạn {row.expiresAt.toLocaleDateString("vi-VN")}
        </p>
      ))}
      <h2 className={SECTION_LEAD_CLASS}>Đã hết hạn</h2>
      {data.expired.length === 0 ? <CloudOpsEmpty text="Không có dịch vụ đã hết hạn." /> : null}
      {data.expired.map((row) => (
        <p key={row.id} className={BODY_CLASS}>
          <Link href={`/admin/cloudops/services/${row.id}`} className={LINK_ACCENT_CLASS}>
            {row.order.code}
          </Link>
          {" · "}
          {row.customerEmail} · hạn {row.expiresAt.toLocaleDateString("vi-VN")}
          {row.renewals[0] ? ` · gia hạn ${row.renewals[0].status}` : " · có thể khôi phục sau khi thanh toán gia hạn"}
        </p>
      ))}
      <h2 className={SECTION_LEAD_CLASS}>Hàng đợi gia hạn</h2>
      {data.rows.length === 0 ? <CloudOpsEmpty text="Chưa có lần gia hạn khớp bộ lọc." /> : null}
      {data.rows.map((row) => (
        <div key={row.id} className="space-y-2 rounded-xl border border-border bg-card px-4 py-3">
          <p className={BODY_CLASS}>
            <Link href={`/admin/cloudops/services/${row.cloudService.id}`} className={LINK_ACCENT_CLASS}>
              {row.orderItem.order.code}
            </Link>
            {" · "}
            {row.cloudService.customerEmail} · {row.status}
          </p>
          <p className={CARD_META_CLASS}>
            Thanh toán đơn: {row.orderItem.order.status}
            {row.orderItem.order.payments[0] ? ` · ${row.orderItem.order.payments[0].status}` : ""}
            {" · "}hạn trước {row.previousExpiresAt.toLocaleDateString("vi-VN")}
            {row.renewedUntil ? ` · hạn mới ${row.renewedUntil.toLocaleDateString("vi-VN")}` : ""}
            {row.status === "PAID" || row.status === "SUCCEEDED"
              ? " · có thể khôi phục dịch vụ sau khi hạn nhà cung cấp được xác nhận"
              : ""}
            {row.errorNote ? ` · ${row.errorNote}` : ""}
          </p>
          {canOperate && (row.status === "UNKNOWN" || row.status === "RENEWING") ? (
            <CloudOpsRenewalActionButton renewalId={row.id} action="reconcile" />
          ) : null}
          {canOperate && row.status === "FAILED" ? (
            <CloudOpsRenewalActionButton renewalId={row.id} action="retry" />
          ) : null}
        </div>
      ))}
      <CloudOpsPager query={query} total={data.total} />
    </section>
  );
}

async function Alerts({
  query,
  canOperate,
}: {
  query: ReturnType<typeof parseCloudOpsAdminQuery>;
  canOperate: boolean;
}) {
  const data = await loadCloudOpsAlerts(query);
  return (
    <section className="space-y-3">
      <CloudOpsFilterForm
        query={query}
        statusOptions={[
          ["", "Đang mở"],
          ["RESOLVED", "Đã đóng"],
        ]}
      />
      {data.alerts.length === 0 ? <CloudOpsEmpty text="Không có cảnh báo CloudOps khớp bộ lọc." /> : null}
      {data.alerts.map((row) => (
        <div key={row.id} className="rounded-xl border border-border bg-card px-4 py-3">
          <p className={BODY_CLASS}>
            {row.level} · {row.code} · {row.status}
          </p>
          <p className={CARD_META_CLASS}>
            {row.message} · {formatWhen(row.createdAt)}
            {row.operationId ? (
              <>
                {" · "}
                <Link href={`/admin/cloudops/operations/${row.operationId}`} className={LINK_ACCENT_CLASS}>
                  Xem thao tác
                </Link>
              </>
            ) : null}
          </p>
          {canOperate && row.status === "OPEN" ? (
            <div className="mt-2">
              <CloudOpsAlertAckButton alertId={row.id} />
            </div>
          ) : null}
        </div>
      ))}
      <h2 className={SECTION_LEAD_CLASS}>Nhật ký CloudOps</h2>
      {data.audits.length === 0 ? <CloudOpsEmpty text="Chưa có nhật ký CloudOps." /> : null}
      {data.audits.map((row) => (
        <p key={row.id} className={CARD_META_CLASS}>
          {formatWhen(row.createdAt)} · {row.action} · {row.actor?.email ?? "hệ thống"} · {row.entityType}
        </p>
      ))}
    </section>
  );
}

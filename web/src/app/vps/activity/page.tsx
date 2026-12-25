import Link from "next/link";
import { Activity, CheckCircle2, Clock3 } from "lucide-react";
import { requirePortalPage } from "../portal-gate";
import { listCustomerCloudServices } from "@/server/cloudops/access";
import { listCloudOperations } from "@/server/cloudops/operations";
import { loadPortalDashboard } from "@/server/cloudops/portal-dashboard";
import { cloudOperationLabel, cloudOperationStatusLabel } from "@/server/cloudops/portal-view";
import { CARD_META_CLASS, LINK_ACCENT_CLASS, TAB_ACTIVE_CLASS, TAB_CLASS, TABLE_CELL_CLASS, TABLE_HEADER_CLASS } from "@/storefront/typography";
import { CARD_PORTAL } from "@/storefront/effects";
import { PortalEmptyPanel, PortalKpi, PortalPageHeader } from "../portal-ui";
import {
  PORTAL_ACTIVITY_TAKE,
  portalCustomerActionError,
  portalListCapped,
  portalListHref,
  portalQueryMatch,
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
  const [services, data] = await Promise.all([listCustomerCloudServices(actor), loadPortalDashboard(actor)]);
  const names = new Map(data.machines.map((machine) => [machine.id, machine.name]));
  const machines = new Map(data.machines.map((machine) => [machine.id, machine]));
  const ids = services.map((service) => service.id);
  const operations = ids.length === 0 ? [] : await listCloudOperations({ cloudServiceId: { in: ids } }, PORTAL_ACTIVITY_TAKE);
  const openStatuses = new Set(["RUNNING", "UNKNOWN", "PENDING"]);
  const grouped =
    view === "open"
      ? operations.filter((row) => openStatuses.has(row.status))
      : view === "failed"
        ? operations.filter((row) => row.status === "FAILED")
        : operations;
  const visible = grouped.filter((row) =>
    portalQueryMatch(
      query,
      cloudOperationLabel(row.type),
      cloudOperationStatusLabel(row.status),
      row.cloudServiceId ? names.get(row.cloudServiceId) : "",
      row.cloudServiceId ? machines.get(row.cloudServiceId)?.sku : "",
      row.cloudServiceId ? machines.get(row.cloudServiceId)?.ipv4 : "",
      row.cloudServiceId ? machines.get(row.cloudServiceId)?.orderCode : "",
      row.safeErrorMessage,
    ),
  );
  const open = operations.filter((row) => openStatuses.has(row.status)).length;
  return (
    <div className="space-y-5">
      <PortalPageHeader
        icon={Activity}
        title="Lịch sử hoạt động"
        lead="Nhật ký thao tác và sự kiện trên dịch vụ cloud của tài khoản."
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <PortalKpi icon={Activity} tone="bg-sky-50 text-sky-700" label="Thao tác đã ghi" value={operations.length} />
        <PortalKpi icon={Clock3} tone="bg-amber-50 text-amber-700" label="Đang xử lý" value={open} />
        <PortalKpi icon={CheckCircle2} tone="bg-emerald-50 text-emerald-700" label="Dịch vụ liên quan" value={services.length} />
      </div>
      <div className="flex flex-wrap gap-3">
        <Link href={portalListHref("/activity", { q: query })} className={view !== "open" && view !== "failed" ? TAB_ACTIVE_CLASS : TAB_CLASS}>Tất cả</Link>
        <Link href={portalListHref("/activity", { view: "open", q: query })} className={view === "open" ? TAB_ACTIVE_CLASS : TAB_CLASS}>Đang xử lý</Link>
        <Link href={portalListHref("/activity", { view: "failed", q: query })} className={view === "failed" ? TAB_ACTIVE_CLASS : TAB_CLASS}>Chưa thành công</Link>
      </div>
      {operations.length === 0 ? (
        <PortalEmptyPanel title="Chưa có hoạt động" body="Thao tác trên dịch vụ cloud sẽ hiện tại đây sau khi được ghi nhận." links={[{ href: "/servers", label: "Xem máy chủ VPS" }, { href: "/support", label: "Hỗ trợ kỹ thuật" }]} />
      ) : visible.length === 0 ? (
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
                      <p className={CARD_META_CLASS}>{row.cloudServiceId ? names.get(row.cloudServiceId) || "Dịch vụ cloud" : "—"}</p>
                      {row.cloudServiceId && machines.get(row.cloudServiceId)?.sku ? (
                        <p className={CARD_META_CLASS}>Mã gói {machines.get(row.cloudServiceId)?.sku}</p>
                      ) : null}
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
    </div>
  );
}

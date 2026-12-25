import Link from "next/link";
import { Activity, CheckCircle2, Clock3 } from "lucide-react";
import { requirePortalPage } from "../portal-gate";
import { listCustomerCloudServices } from "@/server/cloudops/access";
import { listCloudOperations } from "@/server/cloudops/operations";
import { cloudOperationLabel, cloudOperationStatusLabel } from "@/server/cloudops/portal-view";
import { CARD_META_CLASS, LINK_ACCENT_CLASS, TABLE_CELL_CLASS, TABLE_HEADER_CLASS } from "@/storefront/typography";
import { CARD_PORTAL } from "@/storefront/effects";
import { PortalEmptyPanel, PortalKpi, PortalPageHeader } from "../portal-ui";

export const dynamic = "force-dynamic";

export default async function VpsActivityPage() {
  const { session } = await requirePortalPage();
  const services = await listCustomerCloudServices({ id: session.id, email: session.email });
  const ids = services.map((service) => service.id);
  const operations = ids.length === 0 ? [] : await listCloudOperations({ cloudServiceId: { in: ids } }, 50);
  const open = operations.filter((row) => row.status === "RUNNING" || row.status === "UNKNOWN" || row.status === "PENDING").length;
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
      {operations.length === 0 ? (
        <PortalEmptyPanel title="Chưa có hoạt động" body="Thao tác trên VPS sẽ hiện tại đây sau khi được ghi nhận." links={[{ href: "/servers", label: "Xem máy chủ VPS" }]} />
      ) : (
        <section className={CARD_PORTAL}>
          <div className="overflow-x-auto">
            <table className="min-w-full text-left">
              <thead>
                <tr className="border-b border-border">
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Thao tác</th>
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Trạng thái</th>
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Thời điểm</th>
                  <th className={`py-2 ${TABLE_HEADER_CLASS}`}>Dịch vụ</th>
                </tr>
              </thead>
              <tbody>
                {operations.map((row) => (
                  <tr key={row.id} className="border-b border-border/70">
                    <td className={`py-3 pr-3 ${TABLE_CELL_CLASS}`}>{cloudOperationLabel(row.type)}</td>
                    <td className={`py-3 pr-3 ${CARD_META_CLASS}`}>{cloudOperationStatusLabel(row.status)}</td>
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
        </section>
      )}
    </div>
  );
}

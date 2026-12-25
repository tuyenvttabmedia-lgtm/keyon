import Link from "next/link";
import { requirePortalPage } from "../portal-gate";
import { listCustomerCloudServices } from "@/server/cloudops/access";
import { listCloudOperations } from "@/server/cloudops/operations";
import { cloudOperationLabel, cloudOperationStatusLabel } from "@/server/cloudops/portal-view";
import { CARD_META_CLASS, EMPTY_BODY_CLASS, EMPTY_TITLE_CLASS, LINK_ACCENT_CLASS, SECTION_LEAD_CLASS, SECTION_TITLE_CLASS, TABLE_CELL_CLASS, TABLE_HEADER_CLASS } from "@/storefront/typography";
import { CARD_PORTAL } from "@/storefront/effects";

export const dynamic = "force-dynamic";

export default async function VpsActivityPage() {
  const { session } = await requirePortalPage();
  const services = await listCustomerCloudServices({ id: session.id, email: session.email });
  const ids = services.map((service) => service.id);
  const operations =
    ids.length === 0
      ? []
      : await listCloudOperations({ cloudServiceId: { in: ids } }, 50);

  return (
    <div className="space-y-6">
      <div>
        <h1 className={SECTION_TITLE_CLASS}>Lịch sử hoạt động</h1>
        <p className={`mt-2 ${SECTION_LEAD_CLASS}`}>Nhật ký thao tác và sự kiện trên dịch vụ cloud của tài khoản.</p>
      </div>
      <section className={CARD_PORTAL}>
        {operations.length === 0 ? (
          <>
            <p className={EMPTY_TITLE_CLASS}>Chưa có hoạt động</p>
            <p className={`mt-2 ${EMPTY_BODY_CLASS}`}>Thao tác trên VPS sẽ hiện tại đây sau khi được ghi nhận.</p>
          </>
        ) : (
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
        )}
      </section>
    </div>
  );
}

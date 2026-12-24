import Link from "next/link";
import { backfillCloudOpsHandoffs } from "@/server/cloudops/handoff";
import { listAdminCloudServices } from "@/server/cloudops/access";
import {
  ADMIN_PAGE_TITLE_CLASS,
  BODY_CLASS,
  CARD_META_CLASS,
  LINK_ACCENT_CLASS,
  SECTION_LEAD_CLASS,
  TABLE_CELL_CLASS,
} from "@/storefront/typography";

export const dynamic = "force-dynamic";

function statusLabel(status: string) {
  if (status === "EXPIRED") return "Hết hạn";
  if (status === "CANCELLED") return "Đã hủy";
  return "Đang dùng";
}

export default async function AdminCloudOpsPage() {
  await backfillCloudOpsHandoffs();
  const rows = await listAdminCloudServices();

  return (
    <div className="space-y-3">
      <div>
        <h1 className={ADMIN_PAGE_TITLE_CLASS}>CloudOps</h1>
        <p className={SECTION_LEAD_CLASS}>
          Máy VPS đã ghi nhận sau khi giao. Mật khẩu không hiện trên danh sách này.
        </p>
      </div>

      {rows.length === 0 ? (
        <p className={`rounded-xl border border-border bg-card px-4 py-8 ${BODY_CLASS}`}>
          Chưa có máy VPS đã giao.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="min-w-full text-left">
            <thead>
              <tr className={CARD_META_CLASS}>
                <th className="px-3 py-2 font-medium">Đơn</th>
                <th className="px-3 py-2 font-medium">Khách</th>
                <th className="px-3 py-2 font-medium">IPv4</th>
                <th className="px-3 py-2 font-medium">Hệ điều hành</th>
                <th className="px-3 py-2 font-medium">Hạn dùng</th>
                <th className="px-3 py-2 font-medium">Giá bán</th>
                <th className="px-3 py-2 font-medium">Giá vốn</th>
                <th className="px-3 py-2 font-medium">Trạng thái</th>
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
                  <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>
                    {row.resources[0]?.ipv4 ?? "—"}
                  </td>
                  <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{row.osImage}</td>
                  <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>
                    {row.expiresAt.toLocaleDateString("vi-VN")}
                  </td>
                  <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>
                    {row.salePriceVnd.toLocaleString("vi-VN")} đ
                  </td>
                  <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>
                    {row.costVnd.toLocaleString("vi-VN")} đ
                  </td>
                  <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{statusLabel(row.status)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

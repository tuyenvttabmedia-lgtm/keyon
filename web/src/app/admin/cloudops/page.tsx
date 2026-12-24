import Link from "next/link";
import { readSession } from "@/lib/auth";
import { staffHasCapability } from "@/lib/staff-access";
import { backfillCloudOpsHandoffs } from "@/server/cloudops/handoff";
import { listAdminCloudServices } from "@/server/cloudops/access";
import {
  cloudOpsProviderStateLabel,
  readCloudOpsConnection,
} from "@/server/cloudops/sync";
import { CloudOpsSyncButton } from "./sync-button";
import { CloudOpsProvisionButton } from "./provision-button";
import { listPendingCloudProvisionJobs } from "@/server/cloudops/provision";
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

function renewalLabel(status: string | undefined) {
  if (status === "PENDING_PAYMENT") return "Chờ thanh toán";
  if (status === "PAID") return "Đã thanh toán";
  if (status === "RENEWING") return "Đang gia hạn";
  if (status === "SUCCEEDED") return "Đã gia hạn";
  if (status === "FAILED") return "Gia hạn lỗi";
  if (status === "UNKNOWN") return "Cần đối soát";
  return "—";
}

function resourceLabel(status: string, providerState: string | null) {
  if (status === "MISSING") return "Không thấy trên OVHcloud";
  if (status === "UNKNOWN") return "Chưa xác định";
  return cloudOpsProviderStateLabel(providerState) ?? (status === "SYNCED" ? "Đã đồng bộ" : "Đã ghi nhận");
}

export default async function AdminCloudOpsPage() {
  const session = await readSession();
  await backfillCloudOpsHandoffs();
  const [rows, connection, pending] = await Promise.all([
    listAdminCloudServices(),
    readCloudOpsConnection(),
    listPendingCloudProvisionJobs(),
  ]);
  const canSync = session ? staffHasCapability(session.role, "fulfillment") : false;

  const connectionText = !connection.configured
    ? "Chưa cấu hình kết nối OVHcloud."
    : !connection.reachable
      ? "Chưa đọc được tài khoản OVHcloud."
      : `Đã kết nối OVHcloud. Tài khoản có ${connection.providerMachineCount} máy.`;

  return (
    <div className="space-y-3">
      <div>
        <h1 className={ADMIN_PAGE_TITLE_CLASS}>CloudOps</h1>
        <p className={SECTION_LEAD_CLASS}>
          Đơn VPS pilot đã thanh toán được cấp phát tự động. Gia hạn chỉ chạy sau khi khách thanh toán đơn gia hạn. Máy quá hạn bị dừng. Mật khẩu không hiện ở đây.
        </p>
        <p className={`mt-2 ${CARD_META_CLASS}`}>{connectionText}</p>
      </div>

      {canSync ? <CloudOpsSyncButton /> : null}

      <section className="space-y-2">
        <h2 className={SECTION_LEAD_CLASS}>Đơn chờ cấp phát</h2>
        {pending.length === 0 ? (
          <p className={`rounded-xl border border-border bg-card px-4 py-6 ${BODY_CLASS}`}>
            Không có đơn VPS chờ cấp phát. Đơn mới sẽ được cấp phát sau khi thanh toán.
          </p>
        ) : (
          <div className="space-y-3">
            {pending.map((job) => {
              const attempt = job.orderItem.cloudProvisionAttempt;
              const resource = job.orderItem.cloudService?.resources[0];
              return (
                <div key={job.id} className="rounded-xl border border-border bg-card px-4 py-3">
                  <p className={BODY_CLASS}>
                    <Link href={`/admin/orders/${job.order.id}`} className={LINK_ACCENT_CLASS}>
                      {job.order.code}
                    </Link>
                    {" · "}
                    {job.order.email}
                  </p>
                  <p className={CARD_META_CLASS}>
                    {attempt?.status ?? "Chưa cấp phát"}
                    {attempt?.errorNote ? ` · ${attempt.errorNote}` : ""}
                    {resource?.ipv4 ? ` · ${resource.ipv4}` : ""}
                  </p>
                  {canSync ? <div className="mt-2"><CloudOpsProvisionButton jobId={job.id} /></div> : null}
                </div>
              );
            })}
          </div>
        )}
      </section>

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
                <th className="px-3 py-2 font-medium">Đối soát</th>
                <th className="px-3 py-2 font-medium">Gia hạn</th>
                <th className="px-3 py-2 font-medium">Giá bán</th>
                <th className="px-3 py-2 font-medium">Giá vốn</th>
                <th className="px-3 py-2 font-medium">Máy</th>
                <th className="px-3 py-2 font-medium">Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const resource = row.resources[0];
                return (
                  <tr key={row.id} className="border-t border-border">
                    <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>
                      <Link href={`/admin/orders/${row.order.id}`} className={LINK_ACCENT_CLASS}>
                        {row.order.code}
                      </Link>
                    </td>
                    <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{row.customerEmail}</td>
                    <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>
                      {resource?.ipv4 ?? "—"}
                    </td>
                    <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{row.osImage}</td>
                    <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>
                      {row.expiresAt.toLocaleDateString("vi-VN")}
                    </td>
                    <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>
                      {resource?.syncNote === "Hạn OVHcloud lệch hạn KEYON"
                        ? "Hạn OVHcloud lệch hạn KEYON"
                        : resource?.providerExpiresAt
                          ? resource.providerExpiresAt.toLocaleDateString("vi-VN")
                          : "—"}
                    </td>
                    <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>
                      {renewalLabel(row.renewals[0]?.status)}
                    </td>
                    <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>
                      {row.salePriceVnd.toLocaleString("vi-VN")} đ
                    </td>
                    <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>
                      {row.costVnd.toLocaleString("vi-VN")} đ
                    </td>
                    <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>
                      {resourceLabel(resource?.status ?? "RECORDED", resource?.providerState ?? null)}
                    </td>
                    <td className={`px-3 py-2 ${TABLE_CELL_CLASS}`}>{statusLabel(row.status)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

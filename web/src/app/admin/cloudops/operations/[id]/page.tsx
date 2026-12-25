import Link from "next/link";
import { notFound } from "next/navigation";
import { readSession } from "@/lib/auth";
import { staffHasCapability } from "@/lib/staff-access";
import { AdminPageHeader } from "@/app/admin/ui/AdminPageHeader";
import { loadCloudOpsOperationDetail } from "@/server/cloudops/admin-query";
import { CloudOpsReconcileButton } from "../../cloudops-actions";
import { formatWhen } from "../../cloudops-chrome";
import { BODY_CLASS, CARD_META_CLASS, LINK_ACCENT_CLASS } from "@/storefront/typography";

export const dynamic = "force-dynamic";

export default async function CloudOpsOperationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await readSession();
  const canOperate = session ? staffHasCapability(session.role, "fulfillment") : false;
  const operation = await loadCloudOpsOperationDetail(id);
  if (!operation) notFound();

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title={`${operation.type} · ${operation.status}`}
        lead="Đối soát chỉ đọc trạng thái. Không gửi lại lệnh khi kết quả chưa xác định."
        crumbs={[
          { label: "CloudOps", href: "/admin/cloudops?section=operations" },
          { label: operation.type },
        ]}
      />
      <section className="rounded-xl border border-border bg-card px-4 py-3 space-y-1">
        <p className={BODY_CLASS}>Người thực hiện {operation.actor?.email ?? operation.actorSource}</p>
        <p className={CARD_META_CLASS}>Bắt đầu {formatWhen(operation.startedAt ?? operation.createdAt)}</p>
        <p className={CARD_META_CLASS}>Kết thúc {formatWhen(operation.finishedAt)}</p>
        <p className={CARD_META_CLASS}>Máy {operation.providerResourceId ?? "—"}</p>
        <p className={CARD_META_CLASS}>Mã nhà cung cấp {operation.providerReference ?? "—"}</p>
        <p className={CARD_META_CLASS}>Số lần thử {operation.attemptCount}</p>
        {operation.safeErrorMessage ? <p className={CARD_META_CLASS}>{operation.safeErrorMessage}</p> : null}
        {operation.reconciliationNote ? <p className={CARD_META_CLASS}>{operation.reconciliationNote}</p> : null}
        <p className={CARD_META_CLASS}>
          Gửi lại: {operation.retryEligible ? "được phép sau khi đối soát an toàn" : "chưa được phép"}
        </p>
        {operation.cloudService ? (
          <p className={CARD_META_CLASS}>
            Dịch vụ{" "}
            <Link href={`/admin/cloudops/services/${operation.cloudService.id}`} className={LINK_ACCENT_CLASS}>
              {operation.cloudService.order.code}
            </Link>
            {" · "}
            {operation.cloudService.customerEmail}
          </p>
        ) : null}
        {operation.orderId ? (
          <p className={CARD_META_CLASS}>
            <Link href={`/admin/orders/${operation.orderId}`} className={LINK_ACCENT_CLASS}>
              Mở đơn hàng
            </Link>
          </p>
        ) : null}
      </section>
      {canOperate && (operation.status === "UNKNOWN" || operation.status === "RUNNING") ? (
        <CloudOpsReconcileButton operationId={operation.id} />
      ) : null}
      {operation.status === "FAILED" && operation.retryEligible && operation.type === "PROVISION" ? (
        <p className={BODY_CLASS}>Cấp phát lỗi và đã xác định an toàn để xử lý lại từ danh sách đơn chờ.</p>
      ) : null}
    </div>
  );
}

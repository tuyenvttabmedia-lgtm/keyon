import Link from "next/link";
import { notFound } from "next/navigation";
import { readSession } from "@/lib/auth";
import { staffHasCapability } from "@/lib/staff-access";
import { AdminPageHeader } from "@/app/admin/ui/AdminPageHeader";
import { loadCloudOpsOrderDetail } from "@/server/cloudops/admin-query";
import { CloudOpsProvisionButton } from "../../provision-button";
import { formatWhen, moneyVnd } from "../../cloudops-chrome";
import { BODY_CLASS, CARD_META_CLASS, LINK_ACCENT_CLASS, SECTION_LEAD_CLASS } from "@/storefront/typography";

export const dynamic = "force-dynamic";

export default async function CloudOpsOrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await readSession();
  const canOperate = session ? staffHasCapability(session.role, "fulfillment") : false;
  const item = await loadCloudOpsOrderDetail(id);
  if (!item || !item.variant.sku.startsWith("KYN-CS-")) notFound();
  const job = item.fulfillmentJobs[0];

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title={item.order.code}
        lead={`${item.order.email} · ${item.variant.sku}`}
        crumbs={[
          { label: "CloudOps", href: "/admin/cloudops?section=orders" },
          { label: item.order.code },
        ]}
      />
      <section className="rounded-xl border border-border bg-card px-4 py-3 space-y-1">
        <p className={BODY_CLASS}>{item.title}</p>
        <p className={CARD_META_CLASS}>Thanh toán đơn {item.order.status}</p>
        <p className={CARD_META_CLASS}>Giá dòng hàng {moneyVnd(item.unitPriceVnd)}</p>
        <p className={CARD_META_CLASS}>Tạo đơn {formatWhen(item.order.createdAt)}</p>
        <p className={CARD_META_CLASS}>Thanh toán lúc {formatWhen(item.order.paidAt)}</p>
        <p className={CARD_META_CLASS}>
          <Link href={`/admin/orders/${item.order.id}`} className={LINK_ACCENT_CLASS}>
            Mở đơn hàng
          </Link>
        </p>
      </section>
      <section className="space-y-2">
        <h2 className={SECTION_LEAD_CLASS}>Thanh toán</h2>
        {item.order.payments.length === 0 ? <p className={BODY_CLASS}>Chưa có lần thanh toán.</p> : null}
        {item.order.payments.map((payment, index) => (
          <p key={`${payment.createdAt.toISOString()}-${index}`} className={CARD_META_CLASS}>
            {payment.provider} · {payment.status} · {formatWhen(payment.createdAt)}
          </p>
        ))}
      </section>
      <section className="space-y-2">
        <h2 className={SECTION_LEAD_CLASS}>Giao máy</h2>
        {item.fulfillmentJobs.map((row) => (
          <p key={row.id} className={CARD_META_CLASS}>
            {row.status} · {row.strategy} · {formatWhen(row.updatedAt)}
            {row.notes ? ` · ${row.notes}` : ""}
          </p>
        ))}
      </section>
      <section className="space-y-2">
        <h2 className={SECTION_LEAD_CLASS}>Cấp phát</h2>
        {item.cloudRenewal ? (
          <p className={BODY_CLASS}>Đây là đơn gia hạn · {item.cloudRenewal.status}</p>
        ) : item.cloudProvisionAttempt ? (
          <>
            <p className={BODY_CLASS}>{item.cloudProvisionAttempt.status}</p>
            <p className={CARD_META_CLASS}>Đơn nhà cung cấp {item.cloudProvisionAttempt.providerOrderId ?? "—"}</p>
            <p className={CARD_META_CLASS}>Máy {item.cloudProvisionAttempt.serviceName ?? "—"}</p>
            {item.cloudProvisionAttempt.errorNote ? (
              <p className={CARD_META_CLASS}>{item.cloudProvisionAttempt.errorNote}</p>
            ) : null}
            {item.cloudProvisionAttempt.cost ? (
              <p className={CARD_META_CLASS}>Phí đã ghi {item.cloudProvisionAttempt.cost.priceText}</p>
            ) : (
              <p className={CARD_META_CLASS}>Chưa có báo giá OVHcloud trên lần cấp phát này.</p>
            )}
          </>
        ) : (
          <p className={BODY_CLASS}>Chưa có lần cấp phát.</p>
        )}
      </section>
      {item.cloudService ? (
        <p className={BODY_CLASS}>
          Dịch vụ{" "}
          <Link href={`/admin/cloudops/services/${item.cloudService.id}`} className={LINK_ACCENT_CLASS}>
            {item.cloudService.resources[0]?.providerResourceId ?? item.cloudService.id}
          </Link>
        </p>
      ) : null}
      {canOperate &&
      job?.status === "WAITING_HUMAN" &&
      !item.cloudRenewal &&
      (item.order.status === "PAID" || item.order.status === "FULFILLING") &&
      item.cloudProvisionAttempt?.status !== "SUCCEEDED" ? (
        <CloudOpsProvisionButton jobId={job.id} />
      ) : null}
      {job?.status === "WAITING_HUMAN" && item.cloudProvisionAttempt?.status === "SUCCEEDED" ? (
        <p className={BODY_CLASS}>
          Máy đã được cấp phát. Ghi thông tin giao hàng trên{" "}
          <Link href="/admin/inbox" className={LINK_ACCENT_CLASS}>
            Inbox
          </Link>
          .
        </p>
      ) : null}
      <p className={CARD_META_CLASS}>Mật khẩu máy được ghi trên Inbox sau khi máy đã sẵn sàng. Màn hình này không hiện mật khẩu.</p>
    </div>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { readSession } from "@/lib/auth";
import { staffHasCapability } from "@/lib/staff-access";
import { AdminPageHeader } from "@/app/admin/ui/AdminPageHeader";
import { cloudServiceLifecycleLabel } from "@/server/cloudops/lifecycle";
import { loadCloudOpsServiceDetail } from "@/server/cloudops/admin-query";
import { formatWhen, moneyVnd } from "../../cloudops-chrome";
import { CloudOpsRenewalActionButton } from "../../cloudops-actions";
import { BODY_CLASS, CARD_META_CLASS, LINK_ACCENT_CLASS, SECTION_LEAD_CLASS } from "@/storefront/typography";

export const dynamic = "force-dynamic";

export default async function CloudOpsServiceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await readSession();
  const canSeeCost = session?.role === "ADMIN" || session?.role === "FULFILLMENT";
  const canOperate = session ? staffHasCapability(session.role, "fulfillment") : false;
  const service = await loadCloudOpsServiceDetail(id);
  if (!service) notFound();
  const resource = service.resources[0];

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title={service.order.code}
        lead={`${service.customerEmail} · ${service.sku}`}
        crumbs={[
          { label: "CloudOps", href: "/admin/cloudops?section=services" },
          { label: service.order.code },
        ]}
      />
      <section className="rounded-xl border border-border bg-card px-4 py-3 space-y-1">
        <p className={BODY_CLASS}>
          {cloudServiceLifecycleLabel({
            status: service.status,
            expiresAt: service.expiresAt,
            renewalStatus: service.renewals[0]?.status,
            resourceState: resource?.providerState,
          })}
        </p>
        <p className={CARD_META_CLASS}>Bắt đầu {formatWhen(service.startsAt)}</p>
        <p className={CARD_META_CLASS}>Hết hạn {formatWhen(service.expiresAt)}</p>
        <p className={CARD_META_CLASS}>
          Plan {service.planCode} · {service.datacenter} · {service.osImage}
        </p>
        <p className={CARD_META_CLASS}>Giá bán {moneyVnd(service.salePriceVnd)}</p>
        {canSeeCost ? <p className={CARD_META_CLASS}>Giá vốn đã ghi {moneyVnd(service.costVnd)}</p> : null}
        <p className={CARD_META_CLASS}>
          Đơn{" "}
          <Link href={`/admin/orders/${service.order.id}`} className={LINK_ACCENT_CLASS}>
            {service.order.code}
          </Link>
          {" · "}
          {service.order.status}
        </p>
      </section>
      <section className="space-y-2">
        <h2 className={SECTION_LEAD_CLASS}>Tài nguyên</h2>
        {resource ? (
          <p className={BODY_CLASS}>
            <Link href={`/admin/cloudops/resources/${resource.id}`} className={LINK_ACCENT_CLASS}>
              {resource.providerResourceId}
            </Link>
            {" · "}
            {resource.ipv4} · {resource.hostname ?? "chưa có hostname"} · {resource.providerState ?? resource.status}
          </p>
        ) : (
          <p className={BODY_CLASS}>Chưa gắn máy.</p>
        )}
      </section>
      <section className="space-y-2">
        <h2 className={SECTION_LEAD_CLASS}>Gia hạn</h2>
        {service.renewals.length === 0 ? <p className={BODY_CLASS}>Chưa có lần gia hạn.</p> : null}
        {service.renewals.map((row) => (
          <div key={row.id} className="space-y-2">
            <p className={CARD_META_CLASS}>
              {row.orderItem.order.code} · {row.status} · thanh toán {row.orderItem.order.status}
              {row.orderItem.order.payments[0] ? ` · ${row.orderItem.order.payments[0].status}` : ""}
              {" · "}hạn trước {row.previousExpiresAt.toLocaleDateString("vi-VN")}
              {row.renewedUntil ? ` · hạn mới ${row.renewedUntil.toLocaleDateString("vi-VN")}` : ""}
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
      </section>
      <section className="space-y-2">
        <h2 className={SECTION_LEAD_CLASS}>Thông báo gia hạn</h2>
        {service.notices.length === 0 ? <p className={BODY_CLASS}>Chưa gửi thông báo gia hạn.</p> : null}
        {service.notices.map((row) => (
          <p key={row.id} className={CARD_META_CLASS}>
            {row.kind} · {formatWhen(row.sentAt)}
          </p>
        ))}
      </section>
      <section className="space-y-2">
        <h2 className={SECTION_LEAD_CLASS}>Thao tác</h2>
        {service.operations.length === 0 ? <p className={BODY_CLASS}>Chưa có thao tác.</p> : null}
        {service.operations.map((row) => (
          <p key={row.id} className={CARD_META_CLASS}>
            <Link href={`/admin/cloudops/operations/${row.id}`} className={LINK_ACCENT_CLASS}>
              {row.type}
            </Link>
            {" · "}
            {row.status} · {row.actor?.email ?? row.actorSource} · {formatWhen(row.createdAt)}
          </p>
        ))}
      </section>
    </div>
  );
}

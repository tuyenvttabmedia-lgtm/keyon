import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminPageHeader } from "@/app/admin/ui/AdminPageHeader";
import { cloudOpsProviderStateLabel } from "@/server/cloudops/sync";
import { loadCloudOpsResourceDetail } from "@/server/cloudops/admin-query";
import { cloudServiceSpecs, cloudOperationLabel, cloudOperationStatusLabel } from "@/server/cloudops/portal-view";
import { readCustomerCloudIpv6 } from "@/server/cloudops/portal-view";
import { formatWhen } from "../../cloudops-chrome";
import { BODY_CLASS, CARD_META_CLASS, LINK_ACCENT_CLASS } from "@/storefront/typography";

export const dynamic = "force-dynamic";

export default async function CloudOpsResourceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const resource = await loadCloudOpsResourceDetail(id);
  if (!resource) notFound();
  const specs = cloudServiceSpecs(resource.cloudService.orderItem.variant.planSpecs);
  const ipv6 = await readCustomerCloudIpv6(resource.providerResourceId, resource.providerAccountId);
  const openOps = resource.cloudService.operations.filter((row) =>
    ["PENDING", "RUNNING", "UNKNOWN"].includes(row.status),
  );

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title={resource.providerResourceId}
        lead={`${resource.providerAccount.provider} · ${resource.providerAccount.label}`}
        crumbs={[
          { label: "CloudOps", href: "/admin/cloudops?section=resources" },
          { label: resource.providerResourceId },
        ]}
      />
      <section className="rounded-xl border border-border bg-card px-4 py-3 space-y-1">
        <p className={BODY_CLASS}>Mã máy nhà cung cấp {resource.providerResourceId}</p>
        <p className={CARD_META_CLASS}>IPv4 {resource.ipv4 || "chưa có"}</p>
        <p className={CARD_META_CLASS}>IPv6 {ipv6 || "nhà cung cấp chưa trả IPv6"}</p>
        <p className={CARD_META_CLASS}>Hostname {resource.hostname ?? "chưa có"}</p>
        <p className={CARD_META_CLASS}>Region {resource.region}</p>
        <p className={CARD_META_CLASS}>Hệ điều hành nhà cung cấp {resource.osImage}</p>
        <p className={CARD_META_CLASS}>Hệ điều hành KEYON {resource.cloudService.osImage}</p>
        <p className={CARD_META_CLASS}>Gói {resource.cloudService.planCode}</p>
        <p className={CARD_META_CLASS}>CPU {specs.cpu || "chưa có trên gói đã mua"}</p>
        <p className={CARD_META_CLASS}>RAM {specs.ram || "chưa có trên gói đã mua"}</p>
        <p className={CARD_META_CLASS}>Ổ cứng {specs.storage || "chưa có trên gói đã mua"}</p>
        <p className={CARD_META_CLASS}>
          Trạng thái máy {cloudOpsProviderStateLabel(resource.providerState) ?? "chưa đọc"}
        </p>
        <p className={CARD_META_CLASS}>Trạng thái dịch vụ KEYON {resource.cloudService.status}</p>
        <p className={CARD_META_CLASS}>Trạng thái đồng bộ {resource.status}</p>
        <p className={CARD_META_CLASS}>Đồng bộ gần nhất {formatWhen(resource.lastSyncedAt)}</p>
        {resource.syncNote ? <p className={CARD_META_CLASS}>{resource.syncNote}</p> : null}
        <p className={CARD_META_CLASS}>Ngày tạo {formatWhen(resource.createdAt)}</p>
        <p className={CARD_META_CLASS}>Hạn KEYON {formatWhen(resource.cloudService.expiresAt)}</p>
        <p className={CARD_META_CLASS}>Hạn nhà cung cấp {formatWhen(resource.providerExpiresAt)}</p>
        <p className={CARD_META_CLASS}>
          Chủ sở hữu {resource.cloudService.customerEmail}
        </p>
        <p className={CARD_META_CLASS}>
          Dịch vụ{" "}
          <Link href={`/admin/cloudops/services/${resource.cloudService.id}`} className={LINK_ACCENT_CLASS}>
            {resource.cloudService.order.code}
          </Link>
        </p>
        <p className={CARD_META_CLASS}>
          <Link
            href={`/admin/cloudops?section=operations&q=${encodeURIComponent(resource.providerResourceId)}`}
            className={LINK_ACCENT_CLASS}
          >
            Xem thao tác của máy này
          </Link>
        </p>
        {resource.status === "MISSING" ? (
          <p className={CARD_META_CLASS}>Máy không còn thấy trên nhà cung cấp. Lịch sử vẫn được giữ.</p>
        ) : null}
        {resource.osImage !== resource.cloudService.osImage ? (
          <p className={CARD_META_CLASS}>Hệ điều hành nhà cung cấp khác dữ liệu KEYON. Hai nguồn không bị ghi đè lên nhau.</p>
        ) : null}
        {openOps.length > 0 ? (
          <p className={CARD_META_CLASS}>Máy đang có thao tác chưa xong: {openOps.map((row) => row.type).join(", ")}</p>
        ) : null}
      </section>
      <section className="rounded-xl border border-border bg-card px-4 py-3 space-y-1">
        <p className={BODY_CLASS}>Lịch sử thay đổi</p>
        {resource.cloudService.operations.length === 0 ? (
          <p className={CARD_META_CLASS}>Chưa có thao tác trên máy này.</p>
        ) : (
          resource.cloudService.operations.map((row) => (
            <p key={row.id} className={CARD_META_CLASS}>
              <Link href={`/admin/cloudops/operations/${row.id}`} className={LINK_ACCENT_CLASS}>
                {cloudOperationLabel(row.type)}
              </Link>
              {" · "}
              {cloudOperationStatusLabel(row.status)}
              {" · "}
              {row.actor?.email ?? row.actorSource}
              {row.safeErrorMessage ? ` · ${row.safeErrorMessage}` : ""}
            </p>
          ))
        )}
      </section>
    </div>
  );
}

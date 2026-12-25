import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminPageHeader } from "@/app/admin/ui/AdminPageHeader";
import { cloudOpsProviderStateLabel } from "@/server/cloudops/sync";
import { loadCloudOpsResourceDetail } from "@/server/cloudops/admin-query";
import { formatWhen } from "../../cloudops-chrome";
import { BODY_CLASS, CARD_META_CLASS, LINK_ACCENT_CLASS } from "@/storefront/typography";

export const dynamic = "force-dynamic";

export default async function CloudOpsResourceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const resource = await loadCloudOpsResourceDetail(id);
  if (!resource) notFound();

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
        <p className={BODY_CLASS}>IP {resource.ipv4}</p>
        <p className={CARD_META_CLASS}>Hostname {resource.hostname ?? "chưa có"}</p>
        <p className={CARD_META_CLASS}>Region {resource.region}</p>
        <p className={CARD_META_CLASS}>Hệ điều hành {resource.osImage}</p>
        <p className={CARD_META_CLASS}>
          Trạng thái máy {cloudOpsProviderStateLabel(resource.providerState) ?? "chưa đọc"}
        </p>
        <p className={CARD_META_CLASS}>Trạng thái đồng bộ {resource.status}</p>
        <p className={CARD_META_CLASS}>Đồng bộ gần nhất {formatWhen(resource.lastSyncedAt)}</p>
        {resource.syncNote ? <p className={CARD_META_CLASS}>{resource.syncNote}</p> : null}
        <p className={CARD_META_CLASS}>Hạn nhà cung cấp {formatWhen(resource.providerExpiresAt)}</p>
        <p className={CARD_META_CLASS}>
          Dịch vụ{" "}
          <Link href={`/admin/cloudops/services/${resource.cloudService.id}`} className={LINK_ACCENT_CLASS}>
            {resource.cloudService.order.code}
          </Link>
          {" · "}
          {resource.cloudService.customerEmail}
        </p>
      </section>
    </div>
  );
}

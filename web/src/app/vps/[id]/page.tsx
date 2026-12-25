import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { cloudOpsStorefrontOrigin } from "@/lib/cloudops-portal";
import { getCustomerCloudService } from "@/server/cloudops/access";
import { readPortalSession } from "@/server/cloudops/portal-session";
import { cloudOpsProviderStateLabel } from "@/server/cloudops/sync";
import { readCustomerCloudRecovery } from "@/server/cloudops/recovery";
import { listCloudOperations } from "@/server/cloudops/operations";
import { cloudServiceLifecycleLabel } from "@/server/cloudops/lifecycle";
import {
  cloudOperationLabel,
  cloudOperationStatusLabel,
  cloudServiceSpecs,
  readCustomerCloudIpv6,
} from "@/server/cloudops/portal-view";
import { VpsPowerActions } from "./power-actions";
import { VpsRecoveryActions } from "./recovery-actions";
import {
  BODY_CLASS,
  CARD_META_CLASS,
  FIELD_VALUE_CLASS,
  FORM_LABEL_CLASS,
  LINK_ACCENT_CLASS,
  PAGE_TITLE_CLASS,
  SECTION_LEAD_CLASS,
} from "@/storefront/typography";
import { CARD_PORTAL } from "@/storefront/effects";

export const dynamic = "force-dynamic";

export default async function VpsPortalDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await readPortalSession();
  if (!session) {
    redirect(`${cloudOpsStorefrontOrigin()}/login?next=${encodeURIComponent("/portal/vps")}`);
  }
  const { id } = await params;
  const actor = { id: session.id, email: session.email };
  const service = await getCustomerCloudService(actor, id);
  if (!service) notFound();
  const resource = service.resources[0];
  const recovery = resource ? await readCustomerCloudRecovery(actor, service.id) : null;
  const operations = await listCloudOperations({ cloudServiceId: service.id }, 8);
  const specs = cloudServiceSpecs(service.orderItem.variant.planSpecs);
  const ipv6 = resource?.providerResourceId ? await readCustomerCloudIpv6(resource.providerResourceId) : null;
  const usable = service.status === "ACTIVE" && service.expiresAt.getTime() >= Date.now();

  return (
    <div className="space-y-6">
      <div>
        <Link href="/" className={LINK_ACCENT_CLASS}>
          Tất cả máy
        </Link>
        <h1 className={`mt-3 ${PAGE_TITLE_CLASS}`}>{service.osImage}</h1>
        <p className={`mt-2 ${SECTION_LEAD_CLASS}`}>Đơn {service.order.code}</p>
      </div>
      <section className={CARD_PORTAL}>
        <dl className="grid gap-4 sm:grid-cols-2">
          <div>
            <dt className={FORM_LABEL_CLASS}>IPv4</dt>
            <dd className={FIELD_VALUE_CLASS}>{resource?.ipv4 || "Đang cấp"}</dd>
          </div>
          <div>
            <dt className={FORM_LABEL_CLASS}>IPv6</dt>
            <dd className={FIELD_VALUE_CLASS}>{ipv6 || "OVHcloud chưa trả IPv6"}</dd>
          </div>
          <div>
            <dt className={FORM_LABEL_CLASS}>CPU</dt>
            <dd className={FIELD_VALUE_CLASS}>{specs.cpu || "Chưa có trên gói đã mua"}</dd>
          </div>
          <div>
            <dt className={FORM_LABEL_CLASS}>RAM</dt>
            <dd className={FIELD_VALUE_CLASS}>{specs.ram || "Chưa có trên gói đã mua"}</dd>
          </div>
          <div>
            <dt className={FORM_LABEL_CLASS}>Ổ cứng</dt>
            <dd className={FIELD_VALUE_CLASS}>{specs.storage || "Chưa có trên gói đã mua"}</dd>
          </div>
          <div>
            <dt className={FORM_LABEL_CLASS}>Ngày tạo</dt>
            <dd className={FIELD_VALUE_CLASS}>{service.startsAt.toLocaleDateString("vi-VN")}</dd>
          </div>
          <div>
            <dt className={FORM_LABEL_CLASS}>Trạng thái tài nguyên</dt>
            <dd className={FIELD_VALUE_CLASS}>{resource?.status ?? "Chưa gắn máy"}</dd>
          </div>
          <div>
            <dt className={FORM_LABEL_CLASS}>Hostname</dt>
            <dd className={FIELD_VALUE_CLASS}>{resource?.hostname || resource?.providerResourceId || "Đang cấp"}</dd>
          </div>
          <div>
            <dt className={FORM_LABEL_CLASS}>Gói</dt>
            <dd className={FIELD_VALUE_CLASS}>{service.planCode}</dd>
          </div>
          <div>
            <dt className={FORM_LABEL_CLASS}>Khu vực</dt>
            <dd className={FIELD_VALUE_CLASS}>{service.datacenter}</dd>
          </div>
          <div>
            <dt className={FORM_LABEL_CLASS}>Trạng thái</dt>
            <dd className={FIELD_VALUE_CLASS}>
              {cloudOpsProviderStateLabel(resource?.providerState) ?? "Đã ghi nhận"}
              {" · "}
              {cloudServiceLifecycleLabel({ status: service.status, expiresAt: service.expiresAt })}
            </dd>
          </div>
          <div>
            <dt className={FORM_LABEL_CLASS}>Hệ điều hành</dt>
            <dd className={FIELD_VALUE_CLASS}>{service.osImage}</dd>
          </div>
          <div>
            <dt className={FORM_LABEL_CLASS}>Hạn dùng</dt>
            <dd className={FIELD_VALUE_CLASS}>{service.expiresAt.toLocaleDateString("vi-VN")}</dd>
          </div>
        </dl>
        <p className={`mt-4 ${CARD_META_CLASS}`}>
          Tài khoản và mật khẩu xem trong Tài khoản KEYON sau khi email đã xác thực.
        </p>
        <p className={`mt-3 ${CARD_META_CLASS}`}>
          {service.status === "EXPIRED" || service.expiresAt.getTime() < Date.now()
            ? "Máy đã hết hạn và được dừng. "
            : ""}
          Gia hạn tại{" "}
          <a href={`${cloudOpsStorefrontOrigin()}/account/assets`} className={LINK_ACCENT_CLASS}>
            Tài khoản KEYON
          </a>
          .
        </p>
      </section>
      {usable ? (
        <section className={CARD_PORTAL}>
          <h2 className={BODY_CLASS}>Điều khiển máy</h2>
          <div className="mt-3">
            <VpsPowerActions serviceId={service.id} />
          </div>
        </section>
      ) : null}
      {operations.length > 0 ? (
        <section className={CARD_PORTAL}>
          <h2 className={BODY_CLASS}>Thao tác gần đây</h2>
          <ul className="mt-3 space-y-2">
            {operations.map((row) => (
              <li key={row.id} className={CARD_META_CLASS}>
                {cloudOperationLabel(row.type)} · {cloudOperationStatusLabel(row.status)}
                {row.status === "UNKNOWN" ? " · Đang đối soát, chưa gửi lại" : ""}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {recovery ? (
        <VpsRecoveryActions
          serviceId={service.id}
          usable={usable}
          readable={recovery.readable}
          snapshot={recovery.snapshot}
          backupState={recovery.backupState}
          restorePoints={recovery.restorePoints}
        />
      ) : null}
    </div>
  );
}

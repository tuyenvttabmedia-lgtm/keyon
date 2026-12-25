import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { cloudOpsStorefrontOrigin } from "@/lib/cloudops-portal";
import { getCustomerCloudService } from "@/server/cloudops/access";
import { readPortalSession } from "@/server/cloudops/portal-session";
import { cloudOpsProviderStateLabel } from "@/server/cloudops/sync";
import { readCustomerCloudRecovery } from "@/server/cloudops/recovery";
import { listCloudOperations } from "@/server/cloudops/operations";
import { cloudRenewalEligible, cloudServiceInGrace, cloudServiceLifecycleLabel } from "@/server/cloudops/lifecycle";
import { cloudOpsBillingCycleLabel } from "@/lib/cloudops-renewal";
import { cloudOpsGraceHours } from "@/server/cloudops/gates";
import { cloudOrderPaymentLabel, cloudRenewalStatusLabel, cloudResourceStatusLabel } from "@/lib/cloudops-labels";
import { readCloudBackupFee } from "@/server/cloudops/pricing";
import {
  cloudOperationLabel,
  cloudOperationStatusLabel,
  cloudServiceSpecs,
  readCustomerCloudIpv6,
} from "@/server/cloudops/portal-view";
import { VpsPowerActions } from "./power-actions";
import { VpsRecoveryActions } from "./recovery-actions";
import { VpsRenewActions } from "./renew-actions";
import { CloudFamilyDetail } from "./family-detail";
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
import { VpsDetailNav } from "./detail-nav";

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
  if (service.family !== "VPS") {
    const operations = await listCloudOperations({ cloudServiceId: service.id }, 8);
    return (
      <CloudFamilyDetail
        family={service.family}
        orderCode={service.order.code}
        sku={service.sku}
        planCode={service.planCode}
        datacenter={service.datacenter}
        osImage={service.osImage}
        status={service.status}
        lifecyclePhase={service.lifecyclePhase}
        expiresAt={service.expiresAt}
        startsAt={service.startsAt}
        skuCycle={service.sku}
        projectRef={service.projectRef}
        tenantRef={service.tenantRef}
        resources={service.resources}
        usageRecords={service.usageRecords}
        operations={operations}
      />
    );
  }
  const resource = service.resources.find((row) => row.kind === "VPS") ?? service.resources[0];
  const recovery = resource ? await readCustomerCloudRecovery(actor, service.id) : null;
  const operations = await listCloudOperations({ cloudServiceId: service.id }, 8);
  const specs = cloudServiceSpecs(service.orderItem.variant.planSpecs);
  const ipv6 = resource?.providerResourceId ? await readCustomerCloudIpv6(resource.providerResourceId) : null;
  const usable = service.status === "ACTIVE" && service.expiresAt.getTime() >= Date.now();
  const latestRenewal = service.renewals[0];
  const graceHours = cloudOpsGraceHours();
  const canRenew = cloudRenewalEligible({ status: service.status, renewalStatus: latestRenewal?.status });
  const backupFee = await readCloudBackupFee(service.sku);
  const snapshotHistory = operations
    .filter((row) => row.type === "SNAPSHOT_CREATE" || row.type === "SNAPSHOT_REVERT" || row.type === "SNAPSHOT_DELETE")
    .map((row) => `${cloudOperationLabel(row.type)} · ${cloudOperationStatusLabel(row.status)}`);

  return (
    <div className="space-y-6">
      <div>
        <Link href="/servers" className={LINK_ACCENT_CLASS}>
          Tất cả máy
        </Link>
        <h1 className={`mt-3 ${PAGE_TITLE_CLASS}`}>{service.osImage}</h1>
        <p className={`mt-2 ${SECTION_LEAD_CLASS}`}>Đơn {service.order.code}</p>
      </div>
      <VpsDetailNav />
      <section id="overview" className={CARD_PORTAL}>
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
            <dd className={FIELD_VALUE_CLASS}>{cloudResourceStatusLabel(resource?.status)}</dd>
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
              {cloudServiceLifecycleLabel({
                status: service.status,
                expiresAt: service.expiresAt,
                renewalStatus: latestRenewal?.status,
                resourceState: resource?.providerState,
              })}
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
          <div>
            <dt className={FORM_LABEL_CLASS}>Chu kỳ thanh toán</dt>
            <dd className={FIELD_VALUE_CLASS}>{cloudOpsBillingCycleLabel(latestRenewal?.sku ?? service.sku)}</dd>
          </div>
          <div>
            <dt className={FORM_LABEL_CLASS}>Trạng thái gia hạn</dt>
            <dd className={FIELD_VALUE_CLASS}>{cloudRenewalStatusLabel(latestRenewal?.status)}</dd>
          </div>
          <div>
            <dt className={FORM_LABEL_CLASS}>Thanh toán</dt>
            <dd className={FIELD_VALUE_CLASS}>
              {latestRenewal
                ? latestRenewal.orderItem.order.payments[0]?.status === "SUCCEEDED" || latestRenewal.orderItem.order.paidAt
                  ? `Đơn ${latestRenewal.orderItem.order.code} đã thanh toán`
                  : `Đơn ${latestRenewal.orderItem.order.code} ${cloudOrderPaymentLabel(latestRenewal.orderItem.order.status, latestRenewal.orderItem.order.paidAt)}`
                : cloudOrderPaymentLabel(service.order.status)}
            </dd>
          </div>
          {graceHours > 0 ? (
            <div>
              <dt className={FORM_LABEL_CLASS}>Thời hạn gia hạn thêm</dt>
              <dd className={FIELD_VALUE_CLASS}>
                {cloudServiceInGrace({ status: service.status, expiresAt: service.expiresAt })
                  ? `Đang áp dụng ${graceHours} giờ sau hạn dùng`
                  : `${graceHours} giờ sau hạn dùng`}
              </dd>
            </div>
          ) : null}
        </dl>
        <p className={`mt-4 ${CARD_META_CLASS}`}>
          Tài khoản và mật khẩu xem trong Tài khoản KEYON sau khi email đã xác thực.
        </p>
        <p className={`mt-3 ${CARD_META_CLASS}`}>
          {service.status === "EXPIRED"
            ? "Máy đã hết hạn và được dừng. Thanh toán gia hạn để khôi phục dịch vụ. "
            : service.expiresAt.getTime() - Date.now() <= 7 * 24 * 60 * 60 * 1000
              ? "Máy sắp hết hạn. "
              : ""}
          Thanh toán gia hạn trên KEYON. Máy chỉ được gia hạn sau khi thanh toán hợp lệ.
        </p>
        {latestRenewal?.status === "PENDING_PAYMENT" ? (
          <p className={`mt-2 ${CARD_META_CLASS}`}>
            Đơn gia hạn chưa thanh toán.{" "}
            <a
              href={`${cloudOpsStorefrontOrigin()}/checkout/${latestRenewal.orderItem.order.id}`}
              className={LINK_ACCENT_CLASS}
            >
              Tiếp tục thanh toán
            </a>
          </p>
        ) : null}
        {canRenew ? (
          <div id="renew" className="mt-4">
            <VpsRenewActions serviceId={service.id} />
          </div>
        ) : (
          <div id="renew" />
        )}
      </section>
      {service.renewals.length > 0 ? (
        <section className={CARD_PORTAL}>
          <h2 className={BODY_CLASS}>Lịch sử gia hạn</h2>
          <ul className="mt-3 space-y-2">
            {service.renewals.map((row) => (
              <li key={row.id} className={CARD_META_CLASS}>
                {row.orderItem.order.code} · {cloudRenewalStatusLabel(row.status)} · hạn trước {row.previousExpiresAt.toLocaleDateString("vi-VN")}
                {row.renewedUntil ? ` · hạn mới ${row.renewedUntil.toLocaleDateString("vi-VN")}` : ""}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {usable ? (
        <section id="power" className={CARD_PORTAL}>
          <h2 className={BODY_CLASS}>Điều khiển máy</h2>
          <div className="mt-3">
            <VpsPowerActions serviceId={service.id} providerState={resource?.providerState ?? null} />
          </div>
        </section>
      ) : null}
      <section className={CARD_PORTAL}>
        <h2 className={BODY_CLASS}>Thao tác gần đây</h2>
        {operations.length === 0 ? (
          <p className={`mt-2 ${CARD_META_CLASS}`}>Chưa có thao tác trên máy này.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {operations.map((row) => (
              <li key={row.id} className={CARD_META_CLASS}>
                {cloudOperationLabel(row.type)} · {cloudOperationStatusLabel(row.status)}
                {row.status === "UNKNOWN" || row.status === "RUNNING" ? " · Đang xử lý, chưa gửi lại" : ""}
                {row.safeErrorMessage ? ` · ${row.safeErrorMessage}` : ""}
              </li>
            ))}
          </ul>
        )}
      </section>
      {recovery ? (
        <VpsRecoveryActions
          serviceId={service.id}
          usable={usable}
          readable={recovery.readable}
          snapshot={recovery.snapshot}
          backupState={recovery.backupState}
          restorePoints={recovery.restorePoints}
          backupRetention={recovery.backupRetention}
          backupFeeNote={
            backupFee.status === "RECORDED"
              ? "Phí sao lưu đã có số liệu xác minh."
              : "Phí sao lưu chưa có số liệu xác minh."
          }
          snapshotHistory={snapshotHistory}
        />
      ) : null}
    </div>
  );
}

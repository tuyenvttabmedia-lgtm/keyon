import Link from "next/link";
import { notFound } from "next/navigation";
import { getCustomerCloudService } from "@/server/cloudops/access";
import { requirePortalPage } from "../portal-gate";
import { loadPortalRelatedTickets } from "@/server/cloudops/portal-account";
import { PortalRequestHistory } from "../request-history";
import { PortalServiceRequest } from "../service-request";
import { CopyValue } from "../copy-value";
import { cloudRenewalOffers } from "@/server/cloudops/renewal";
import { cloudOpsDatacenterLabel } from "@/server/cloudops/sellable";
import { CLOUDOPS_CLOUDNEST_ACCOUNT_ID } from "@/lib/cloudops-providers";
import { cloudOpsVnDesktopUser, cloudOpsVnOsFor, parseCloudOpsVnSku } from "@/lib/cloudops-vn";
import { cloudVnBackupLabel, cloudVnBackupRetention, cloudVnEffectiveResources, cloudVnRegionLabel } from "@/lib/cloudops-vn-addons";
import { cloudVnOsChoices, readCloudVnOrderConfig } from "@/server/cloudops/cloudnest/addons";
import { cloudNestGateOpen, cloudNestProvider, vnDateLabel } from "@/server/cloudops/cloudnest/common";
import { readCloudNestDetail, refreshCloudNestService } from "@/server/cloudops/cloudnest/lifecycle";
import { readMappedVnPlan } from "@/server/cloudops/providers";
import { cloudNestDeleteAfter } from "@/server/cloudops/cloudnest/renewal";
import { VnBackup, VnConsole, VnMetrics, VnOperationWatcher, VnPasswordReset, VnReinstall, type VnBackupView } from "./vn-actions";
import { cloudOpsProviderStateLabel } from "@/server/cloudops/sync";
import { readCustomerCloudRecovery } from "@/server/cloudops/recovery";
import { listCloudOperations } from "@/server/cloudops/operations";
import { cloudRenewalEligible, cloudServiceInGrace, cloudServiceLifecycleLabel } from "@/server/cloudops/lifecycle";
import { cloudOpsBillingCycleLabel, cloudOpsDurationLabel } from "@/lib/cloudops-renewal";
import { cloudOpsGraceHours } from "@/server/cloudops/gates";
import { cloudOrderPaymentLabel, cloudRenewalStatusLabel, cloudResourceStatusLabel } from "@/lib/cloudops-labels";
import { portalOperationMessage, portalTicketRelatedToService } from "@/lib/portal-copy";
import {
  cloudOperationLabel,
  cloudOperationStatusLabel,
  cloudServiceSpecs,
  portalPlanLabel,
  readCustomerCloudIpv6,
} from "@/server/cloudops/portal-view";
import { VpsPowerActions } from "./power-actions";
import { VpsRecoveryActions } from "./recovery-actions";
import { VpsRenewActions } from "./renew-actions";
import { CloudFamilyDetail } from "./family-detail";
import {
  BADGE_CLASS,
  CARD_META_CLASS,
  CARD_TITLE_CLASS,
  FIELD_VALUE_CLASS,
  FORM_LABEL_CLASS,
  LINK_ACCENT_CLASS,
  SECTION_LEAD_CLASS,
  SECTION_TITLE_CLASS,
} from "@/storefront/typography";
import { CARD_PORTAL } from "@/storefront/effects";
import { VpsDetailNav } from "./detail-nav";

export const dynamic = "force-dynamic";

function vnTime(date: Date | null | undefined) {
  return date ? date.toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" }) : "";
}

export default async function VpsPortalDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { session, storefront } = await requirePortalPage();
  const { id } = await params;
  const actor = { id: session.id, email: session.email };
  let service = await getCustomerCloudService(actor, id);
  if (!service) notFound();
  const vn = service.providerAccountId === CLOUDOPS_CLOUDNEST_ACCOUNT_ID;
  const vnKnown = vn ? await refreshCloudNestService(service.id) : null;
  if (vn) {
    service = (await getCustomerCloudService(actor, id)) ?? service;
  }
  if (service.family !== "VPS") {
    const prefix = service.family === "DEDICATED" ? "[Dedicated]" : service.family === "HOSTING" ? "[Hosting]" : "[Public Cloud]";
    const [operations, tickets] = await Promise.all([
      listCloudOperations({ cloudServiceId: service.id }, 8),
      loadPortalRelatedTickets(actor, { orderId: service.order.id, prefix }),
    ]);
    const relatedTickets = tickets.filter(
      (ticket) =>
        ticket.orderId === service.order.id ||
        (ticket.subject.startsWith(prefix) &&
          portalTicketRelatedToService(ticket, {
            orderId: service.order.id,
            name: service.resources[0]?.hostname || service.resources[0]?.providerResourceId || service.sku,
            sku: service.sku,
          })),
    );
    return (
      <CloudFamilyDetail
        family={service.family}
        orderId={service.order.id}
        orderCode={service.order.code}
        orderPaid={Boolean(service.order.paidAt) || service.order.status === "PAID" || service.order.status === "COMPLETED" || service.order.status === "FULFILLING"}
        storefront={storefront}
        sku={service.sku}
        planLabel={portalPlanLabel(service.orderItem.variant.product.name, service.orderItem.variant.name)}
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
        operations={operations.map((row) => ({
          id: row.id,
          type: row.type,
          status: row.status,
          createdAt: row.createdAt,
          safeErrorMessage: portalOperationMessage(row),
        }))}
        tickets={relatedTickets}
      />
    );
  }
  const resource = service.resources.find((row) => row.kind === "VPS") ?? service.resources[0];
  const recovery = resource && !vn ? await readCustomerCloudRecovery(actor, service.id) : null;
  const [operations, vpsTickets] = await Promise.all([
    listCloudOperations({ cloudServiceId: service.id }, 8),
    loadPortalRelatedTickets(actor, { orderId: service.order.id, prefix: "[VPS]" }),
  ]);
  const relatedVpsTickets = vpsTickets.filter(
    (ticket) =>
      ticket.orderId === service.order.id ||
      (ticket.subject.startsWith("[VPS]") &&
        portalTicketRelatedToService(ticket, {
          orderId: service.order.id,
          name: service.resources.find((row) => row.kind === "VPS")?.hostname || service.resources[0]?.hostname || service.sku,
          sku: service.sku,
        })),
  );
  const specs = cloudServiceSpecs(service.orderItem.variant.planSpecs);
  const vnPlan = vn ? parseCloudOpsVnSku(service.sku) : null;
  const vnAddons = vn ? await readCloudVnOrderConfig(service.orderItemId) : null;
  const vnResources = vnPlan && vnAddons ? cloudVnEffectiveResources(vnPlan.plan, vnAddons) : null;
  const ipv6 = resource?.providerResourceId ? await readCustomerCloudIpv6(resource.providerResourceId, resource.providerAccountId) : null;
  const usable = service.status === "ACTIVE" && service.expiresAt.getTime() >= Date.now();
  const latestRenewal = service.renewals[0];
  const graceHours = vn ? 0 : cloudOpsGraceHours();
  const canRenew = cloudRenewalEligible({ status: service.status, renewalStatus: latestRenewal?.status });
  const vnProvider = vn ? await cloudNestProvider() : null;
  const vnLifecycle = Boolean(vnProvider && cloudNestGateOpen(vnProvider, "lifecycle"));
  const vnReinstall = Boolean(vnProvider && cloudNestGateOpen(vnProvider, "reinstall"));
  const vnBusy = vn && operations.some((row) => row.status === "RUNNING" || row.status === "UNKNOWN" || row.status === "PENDING");
  const vnMapping = vn ? await readMappedVnPlan(service.sku) : null;
  const vnOffered = vnMapping && vnAddons ? cloudVnOsChoices(service.sku, vnMapping.osImages, vnAddons) : [];
  const vnOsFit = vnPlan && vnResources ? cloudOpsVnOsFor(vnResources, vnPlan.family).filter((os) => vnOffered.includes(os.label)) : [];
  const vnDetail = vn && vnAddons ? await readCloudNestDetail(service, { machine: vnAddons.addIp > 0, backup: Boolean(vnAddons.backup) && usable }, vnKnown) : null;
  const vnDesktop = vn ? vnDetail?.machine?.desktopUser || cloudOpsVnDesktopUser(service.osImage) : "";
  const vnIps = vnDetail?.machine?.extraIps ?? [];
  const vnBackup = vnDetail?.backup ?? null;
  const vnJob = vnBackup?.jobs.find((job) => job.status === "queued" || job.status === "running");
  const vnBackupView: VnBackupView | null =
    vnAddons?.backup && usable
      ? {
          plan: cloudVnBackupLabel(vnAddons.backup),
          retention: cloudVnBackupRetention(vnAddons.backup),
          readable: Boolean(vnBackup),
          active: Boolean(vnBackup && vnBackup.status !== "off"),
          failing: vnBackup?.failing ?? false,
          working: vnBackup?.busy || vnJob
            ? `${(vnJob?.op ?? vnBackup?.busyOp) === "restore" ? "Đang khôi phục bản sao lưu" : "Đang sao lưu"}${vnJob?.percent ? ` (${vnJob.percent}%)` : ""}…`
            : "",
          schedule: vnBackup?.hour != null ? `Hằng ngày, khoảng ${String(vnBackup.hour).padStart(2, "0")}:00` : "Hằng ngày",
          lastOk: vnTime(vnBackup?.lastOkAt),
          nextRun: vnTime(vnBackup?.nextRunAt),
          points: (vnBackup?.versions ?? []).map((row) => ({ id: row.name, at: vnTime(row.createdAt) || row.name, os: row.os, manual: row.manual, restorable: row.restorable })),
        }
      : null;
  const vnOsGroups = vnPlan
    ? [...new Set(vnOsFit.map((os) => os.group))].map((group) => ({
        group,
        items: vnOsFit.filter((os) => os.group === group).map((os) => os.label),
      }))
    : [];
  const vnNav: Array<readonly [string, string]> = [
    ["#overview", "Tổng quan & trạng thái"],
    ["#power", "Điều khiển máy chủ"],
    ...(usable ? ([["#metrics", "Tài nguyên"]] as const) : []),
    ...(vnBackupView ? ([["#backup", "Sao lưu & khôi phục"]] as const) : []),
    ...(usable && vnLifecycle ? ([["#console", "Console"], ["#password", "Đổi mật khẩu"]] as const) : []),
    ...(usable && vnReinstall ? ([["#reinstall", "Cài lại máy"]] as const) : []),
    ["#renew", "Gia hạn & thời hạn"],
    ["#request", "Yêu cầu hỗ trợ"],
  ];
  const snapshotHistory = operations
    .filter((row) => row.type === "SNAPSHOT_CREATE" || row.type === "SNAPSHOT_REVERT" || row.type === "SNAPSHOT_DELETE")
    .map((row) => `${cloudOperationLabel(row.type)} · ${cloudOperationStatusLabel(row.status)} · ${row.createdAt.toLocaleString("vi-VN")}`);
  const renewPlans = canRenew ? await cloudRenewalOffers(service) : [];
  const renewSkus = renewPlans.map((plan) => plan.sku);
  const renewPrices: Partial<Record<string, number>> = Object.fromEntries(renewPlans.map((plan) => [plan.sku, plan.priceVnd]));
  const daysLeft = Math.ceil((service.expiresAt.getTime() - Date.now()) / (24 * 60 * 60 * 1000));
  const planLabel = portalPlanLabel(service.orderItem.variant.product.name, service.orderItem.variant.name);

  const machineName = resource?.hostname || resource?.providerResourceId || service.osImage;
  const stateLabel = cloudOpsProviderStateLabel(resource?.providerState) ?? "Đã ghi nhận";
  const orderPaid = Boolean(service.order.paidAt) || service.order.status === "PAID" || service.order.status === "COMPLETED" || service.order.status === "FULFILLING";

  return (
    <div className="space-y-6">
      <div>
        <Link href="/servers" className={LINK_ACCENT_CLASS}>
          Tất cả máy chủ VPS
        </Link>
        <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className={SECTION_TITLE_CLASS}>{machineName}</h1>
            <p className={`mt-2 ${SECTION_LEAD_CLASS}`}>
              Đơn{" "}
              <a href={orderPaid ? `${storefront}/account/orders/${service.order.id}` : `${storefront}/checkout/${service.order.id}`} className={LINK_ACCENT_CLASS}>
                {service.order.code}
              </a>
              {" · "}
              {planLabel} · {service.osImage}
              {daysLeft >= 0 ? ` · Còn ${daysLeft} ngày` : " · Đã tới hạn"}
            </p>
          </div>
          <span className={`inline-flex rounded-full bg-sky-50 px-2 py-1 text-sky-700 ${BADGE_CLASS}`}>{stateLabel}</span>
        </div>
      </div>
      {vn ? <VpsDetailNav items={vnNav} /> : <VpsDetailNav />}
      {vn ? <VnOperationWatcher active={vnBusy} /> : null}
      <section id="overview" className={CARD_PORTAL}>
        <h2 className={CARD_TITLE_CLASS}>Tổng quan máy chủ</h2>
        <dl className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <dt className={FORM_LABEL_CLASS}>IPv4</dt>
            <dd>
              <CopyValue value={resource?.ipv4 || "Đang cấp"} label="IPv4" />
            </dd>
          </div>
          {vn ? null : (
            <div>
              <dt className={FORM_LABEL_CLASS}>IPv6</dt>
              <dd>{ipv6 ? <CopyValue value={ipv6} label="IPv6" /> : <span className={FIELD_VALUE_CLASS}>IPv6 chưa ghi nhận trên máy</span>}</dd>
            </div>
          )}
          <div>
            <dt className={FORM_LABEL_CLASS}>CPU</dt>
            <dd className={FIELD_VALUE_CLASS}>{vnResources ? `${vnResources.vcpu} vCPU` : specs.cpu || "Chưa có trên gói đã mua"}</dd>
          </div>
          <div>
            <dt className={FORM_LABEL_CLASS}>RAM</dt>
            <dd className={FIELD_VALUE_CLASS}>{vnResources ? `${vnResources.ramGb} GB` : specs.ram || "Chưa có trên gói đã mua"}</dd>
          </div>
          <div>
            <dt className={FORM_LABEL_CLASS}>Ổ cứng</dt>
            <dd className={FIELD_VALUE_CLASS}>{vnResources ? `${vnResources.diskGb} GB` : specs.storage || "Chưa có trên gói đã mua"}</dd>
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
            <dt className={FORM_LABEL_CLASS}>Tên máy</dt>
            <dd>
              <CopyValue value={resource?.hostname || resource?.providerResourceId || "Đang cấp"} label="tên máy" />
            </dd>
          </div>
          <div>
            <dt className={FORM_LABEL_CLASS}>Gói</dt>
            <dd className={FIELD_VALUE_CLASS}>{planLabel}</dd>
          </div>
          <div>
            <dt className={FORM_LABEL_CLASS}>Mã gói</dt>
            <dd>
              <CopyValue value={service.sku} label="mã gói" />
            </dd>
          </div>
          <div>
            <dt className={FORM_LABEL_CLASS}>Khu vực</dt>
            <dd className={FIELD_VALUE_CLASS}>{vn ? cloudVnRegionLabel(service.datacenter) : cloudOpsDatacenterLabel(service.datacenter) || service.datacenter}</dd>
          </div>
          <div>
            <dt className={FORM_LABEL_CLASS}>Trạng thái</dt>
            <dd className={FIELD_VALUE_CLASS}>
              {stateLabel}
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
          {vnAddons?.backup ? (
            <div>
              <dt className={FORM_LABEL_CLASS}>Sao lưu</dt>
              <dd className={FIELD_VALUE_CLASS}>{cloudVnBackupRetention(vnAddons.backup)}</dd>
            </div>
          ) : null}
          {vnDesktop ? (
            <div>
              <dt className={FORM_LABEL_CLASS}>Remote Desktop</dt>
              <dd>
                <CopyValue value={vnDesktop} label="tài khoản Remote Desktop" />
                <span className={`block ${CARD_META_CLASS}`}>Cổng 3389, dùng chung mật khẩu với root. Tài khoản root dùng cho SSH.</span>
              </dd>
            </div>
          ) : null}
          {vnDetail?.machine?.remotePort ? (
            <div>
              <dt className={FORM_LABEL_CLASS}>{vnPlan?.family === "windows" ? "Cổng Remote Desktop" : "Cổng SSH"}</dt>
              <dd className={FIELD_VALUE_CLASS}>{vnDetail.machine.remotePort}</dd>
            </div>
          ) : null}
          {vnAddons?.addIp || vnIps.length ? (
            <div>
              <dt className={FORM_LABEL_CLASS}>IPv4 thêm</dt>
              <dd className={FIELD_VALUE_CLASS}>
                {vnIps.map((row) => (
                  <div key={row.ip} className="mb-1">
                    <CopyValue value={row.ip} label={`IPv4 ${row.ip}`} />
                    {row.configured ? null : (
                      <span className={`block ${CARD_META_CLASS}`}>
                        Chưa cấu hình trong máy{row.prefix != null ? ` · /${row.prefix}` : ""}{row.gateway ? ` · Gateway ${row.gateway}` : ""}
                      </span>
                    )}
                  </div>
                ))}
                {(vnAddons?.addIp ?? 0) > vnIps.length ? (
                  <span className={`block ${CARD_META_CLASS}`}>
                    {vnDetail?.machine ? `Đang cấp ${(vnAddons?.addIp ?? 0) - vnIps.length} IPv4` : `${vnAddons?.addIp} IPv4. Chưa tải được địa chỉ, tải lại trang sau ít phút.`}
                  </span>
                ) : null}
              </dd>
            </div>
          ) : null}
          <div>
            <dt className={FORM_LABEL_CLASS}>Đồng bộ gần nhất</dt>
            <dd className={FIELD_VALUE_CLASS}>
              {resource?.lastSyncedAt ? resource.lastSyncedAt.toLocaleString("vi-VN") : "Chưa đồng bộ trạng thái máy"}
            </dd>
          </div>
          {resource?.providerExpiresAt ? (
            <div>
              <dt className={FORM_LABEL_CLASS}>Hạn ghi nhận trên máy</dt>
              <dd className={FIELD_VALUE_CLASS}>{resource.providerExpiresAt.toLocaleDateString("vi-VN")}</dd>
            </div>
          ) : null}
          <div>
            <dt className={FORM_LABEL_CLASS}>Hạn dùng</dt>
            <dd className={FIELD_VALUE_CLASS}>
              {service.expiresAt.toLocaleDateString("vi-VN")}
              {daysLeft >= 0 ? ` · Còn ${daysLeft} ngày` : " · Đã tới hạn"}
            </dd>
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
              {latestRenewal ? (
                <>
                  Đơn gốc{" "}
                  <a
                    href={orderPaid ? `${storefront}/account/orders/${service.order.id}` : `${storefront}/checkout/${service.order.id}`}
                    className={LINK_ACCENT_CLASS}
                  >
                    {service.order.code}
                  </a>
                  {` · ${cloudOrderPaymentLabel(service.order.status, service.order.paidAt)}. `}
                  Đơn gia hạn{" "}
                  <a
                    href={
                      latestRenewal.orderItem.order.payments[0]?.status === "SUCCEEDED" || latestRenewal.orderItem.order.paidAt
                        ? `${storefront}/account/orders/${latestRenewal.orderItem.order.id}`
                        : `${storefront}/checkout/${latestRenewal.orderItem.order.id}`
                    }
                    className={LINK_ACCENT_CLASS}
                  >
                    {latestRenewal.orderItem.order.code}
                  </a>{" "}
                  {latestRenewal.orderItem.order.payments[0]?.status === "SUCCEEDED" || latestRenewal.orderItem.order.paidAt
                    ? "đã thanh toán"
                    : cloudOrderPaymentLabel(latestRenewal.orderItem.order.status, latestRenewal.orderItem.order.paidAt)}
                </>
              ) : (
                <>
                  Đơn{" "}
                  <a
                    href={orderPaid ? `${storefront}/account/orders/${service.order.id}` : `${storefront}/checkout/${service.order.id}`}
                    className={LINK_ACCENT_CLASS}
                  >
                    {service.order.code}
                  </a>{" "}
                  {cloudOrderPaymentLabel(service.order.status, service.order.paidAt)}
                </>
              )}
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
          Tài khoản và mật khẩu xem trong{" "}
          <a href={`${storefront}/account/assets`} className={LINK_ACCENT_CLASS}>
            Tài khoản KEYON
          </a>{" "}
          sau khi email đã xác thực.
        </p>
        <p className={`mt-3 ${CARD_META_CLASS}`}>
          {vn && service.status === "CANCELLED"
            ? "Máy đã bị xóa. "
            : vn && service.expiresAt.getTime() < Date.now()
              ? `Máy đã hết hạn và đang tạm ngưng. Máy cùng dữ liệu sẽ bị xóa vào khoảng ngày ${vnDateLabel(cloudNestDeleteAfter(service.expiresAt))} nếu chưa gia hạn. `
              : service.status === "EXPIRED"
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
              href={`${storefront}/checkout/${latestRenewal.orderItem.order.id}`}
              className={LINK_ACCENT_CLASS}
            >
              Tiếp tục thanh toán
            </a>
          </p>
        ) : null}
        <div id="renew" className="mt-4">
          {canRenew && renewSkus.length === 0 ? (
            <p className={CARD_META_CLASS}>
              Gia hạn trực tuyến cho máy này tạm thời chưa mở.{" "}
              <a href="#request" className={LINK_ACCENT_CLASS}>
                Liên hệ hỗ trợ
              </a>
            </p>
          ) : canRenew ? (
            <VpsRenewActions
              serviceId={service.id}
              renewSkus={renewSkus}
              prices={renewPrices}
              supportHref={`/support?order=${service.order.id}`}
            />
          ) : (
            <p className={CARD_META_CLASS}>
              {service.status === "CANCELLED"
                ? "Máy đã hủy, không gia hạn được."
                : latestRenewal?.status === "PENDING_PAYMENT"
                  ? "Đơn gia hạn đang chờ thanh toán."
                  : "Máy đang có một lần gia hạn chưa xong."}
            </p>
          )}
        </div>
      </section>
      {vn ? null : (
      <section id="network" className={CARD_PORTAL}>
        <h2 className={CARD_TITLE_CLASS}>Mạng & IP</h2>
        <dl className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <dt className={FORM_LABEL_CLASS}>IPv4</dt>
            <dd>
              <CopyValue value={resource?.ipv4 || "Đang cấp"} label="IPv4" />
            </dd>
          </div>
          <div>
            <dt className={FORM_LABEL_CLASS}>IPv6</dt>
            <dd>{ipv6 ? <CopyValue value={ipv6} label="IPv6" /> : <span className={FIELD_VALUE_CLASS}>IPv6 chưa ghi nhận trên máy</span>}</dd>
          </div>
        </dl>
        <p className={`mt-4 ${CARD_META_CLASS}`}>
          Reverse DNS, tường lửa IP và chế độ cứu hộ chưa mở thao tác trực tiếp trên Cloud Portal. Gửi yêu cầu để KEYON xử lý trên máy trong giờ làm việc.
        </p>
        <div className="mt-3 flex flex-wrap gap-4">
          <a href="#request" className={LINK_ACCENT_CLASS}>
            Gửi yêu cầu mạng
          </a>
          <Link href="/dns" className={LINK_ACCENT_CLASS}>
            Quản lý DNS
          </Link>
        </div>
      </section>
      )}
      {service.renewals.length > 0 ? (
        <section className={CARD_PORTAL}>
          <h2 className={CARD_TITLE_CLASS}>Lịch sử gia hạn</h2>
          <ul className="mt-3 space-y-2">
            {service.renewals.map((row) => (
              <li key={row.id} className={CARD_META_CLASS}>
                <a
                  href={
                    row.status === "PENDING_PAYMENT"
                      ? `${storefront}/checkout/${row.orderItem.order.id}`
                      : `${storefront}/account/orders/${row.orderItem.order.id}`
                  }
                  className={LINK_ACCENT_CLASS}
                >
                  {row.orderItem.order.code}
                </a>
                {" · "}
                {cloudRenewalStatusLabel(row.status)} · Mã gói {row.sku} · {cloudOpsDurationLabel(row.duration, row.sku)} · hạn trước {row.previousExpiresAt.toLocaleDateString("vi-VN")}
                {row.renewedUntil ? ` · hạn mới ${row.renewedUntil.toLocaleDateString("vi-VN")}` : ""}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <section id="power" className={CARD_PORTAL}>
        <h2 className={CARD_TITLE_CLASS}>Điều khiển máy</h2>
        {usable && vn && !vnLifecycle ? (
          <p className={`mt-2 ${CARD_META_CLASS}`}>Thao tác trên máy đang do KEYON hỗ trợ. Gửi yêu cầu bên dưới khi cần.</p>
        ) : usable ? (
          <div className="mt-3">
            <VpsPowerActions serviceId={service.id} providerState={resource?.providerState ?? null} requestHref="#request" />
          </div>
        ) : (
          <p className={`mt-2 ${CARD_META_CLASS}`}>Máy chưa còn hạn dùng. Gia hạn để bật, tắt hoặc khởi động lại.</p>
        )}
        <p className={`mt-3 ${CARD_META_CLASS}`}>
          Bật máy khi máy đã dừng. Tắt máy và khởi động lại khi máy đang chạy. Console chỉ mở khi máy đang chạy. Nếu thao tác chưa thực hiện được, KEYON hỗ trợ trong giờ làm việc.
        </p>
      </section>
      <section className={CARD_PORTAL}>
        <h2 className={CARD_TITLE_CLASS}>Thao tác gần đây</h2>
        {operations.length === 0 ? (
          <p className={`mt-2 ${CARD_META_CLASS}`}>Chưa có thao tác trên máy này.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {operations.map((row) => (
              <li key={row.id} className={CARD_META_CLASS}>
                {row.createdAt.toLocaleString("vi-VN")} · {cloudOperationLabel(row.type)} · {cloudOperationStatusLabel(row.status)}
                {row.status === "UNKNOWN" || row.status === "RUNNING" ? " · Đang xử lý, chưa gửi lại" : ""}
                {portalOperationMessage(row) ? ` · ${portalOperationMessage(row)}` : ""}
              </li>
            ))}
          </ul>
        )}
      </section>
      {vn ? (
        usable ? (
          <>
            <VnMetrics serviceId={service.id} />
            {vnBackupView ? <VnBackup serviceId={service.id} view={vnBackupView} canRestore={vnLifecycle} disabled={vnBusy} /> : null}
            {vnLifecycle ? <VnConsole serviceId={service.id} disabled={vnBusy || resource?.providerState !== "running"} /> : null}
            {vnLifecycle ? <VnPasswordReset serviceId={service.id} disabled={vnBusy} /> : null}
            {vnReinstall ? <VnReinstall serviceId={service.id} current={service.osImage} groups={vnOsGroups} disabled={vnBusy} /> : null}
          </>
        ) : null
      ) : (
      <VpsRecoveryActions
        serviceId={service.id}
        usable={usable}
        providerState={resource?.providerState ?? null}
        readable={recovery?.readable ?? false}
        snapshot={recovery?.snapshot ?? null}
        backupState={recovery?.backupState ?? "unknown"}
        restorePoints={recovery?.restorePoints ?? []}
        backupRetention={recovery?.backupRetention ?? null}
        snapshotAvailable={recovery?.snapshotAvailable ?? true}
        backupFeeNote="Sao lưu tự động đi kèm gói VPS."
        snapshotHistory={snapshotHistory}
      />
      )}
      <section id="request" className={CARD_PORTAL}>
        <h2 className={CARD_TITLE_CLASS}>Yêu cầu hỗ trợ máy</h2>
        <p className={`mt-2 ${CARD_META_CLASS}`}>
          {vn
            ? "Ghi việc cần KEYON hỗ trợ trên máy này, ví dụ kết nối, gia hạn hoặc cấu hình."
            : "Ghi việc cần KEYON xử lý trên máy này, gồm console, ảnh chụp, sao lưu, reverse DNS, tường lửa, chế độ cứu hộ hoặc cài lại hệ điều hành. Cài lại máy sẽ xóa dữ liệu và cần KEYON xác nhận trước khi thực hiện."}
        </p>
        <PortalServiceRequest
          subjectPrefix="[VPS]"
          defaultSubject={`Yêu cầu VPS ${service.sku}`}
          submitLabel="Gửi yêu cầu hỗ trợ máy"
          orders={[{ id: service.order.id, label: `${service.order.code} · ${planLabel} · Mã gói ${service.sku}` }]}
          fields={[
            { name: "machine", label: "Máy", placeholder: machineName, defaultValue: machineName, required: true },
            { name: "action", label: "Việc cần làm", placeholder: vn ? "Mô tả ngắn việc cần hỗ trợ" : "Console, ảnh chụp, sao lưu, reverse DNS, tường lửa, cứu hộ hoặc cài lại hệ điều hành", required: true },
            { name: "note", label: "Ghi chú", multiline: true },
          ]}
        />
      </section>
      {relatedVpsTickets.length > 0 ? (
        <PortalRequestHistory
          title="Yêu cầu hỗ trợ máy của tôi"
          tickets={relatedVpsTickets}
          storefront={storefront}
          orders={[{ id: service.order.id, code: service.order.code, paid: orderPaid }]}
        />
      ) : (
        <p className={CARD_META_CLASS}>Chưa có yêu cầu hỗ trợ gắn với máy này. Gửi yêu cầu ở khung bên trên khi cần KEYON xử lý.</p>
      )}
    </div>
  );
}

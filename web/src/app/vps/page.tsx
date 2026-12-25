import Link from "next/link";
import { redirect } from "next/navigation";
import { cloudOpsStorefrontOrigin } from "@/lib/cloudops-portal";
import { listCustomerCloudServices } from "@/server/cloudops/access";
import { readPortalSession } from "@/server/cloudops/portal-session";
import { cloudOpsProviderStateLabel } from "@/server/cloudops/sync";
import { cloudServiceLifecycleLabel } from "@/server/cloudops/lifecycle";
import { cloudOpsBillingCycleLabel } from "@/lib/cloudops-renewal";
import { cloudFamilyLabel, cloudFamilyLifecycleLabel } from "@/server/cloudops/family";
import {
  BODY_CLASS,
  CARD_META_CLASS,
  CARD_TITLE_CLASS,
  EMPTY_BODY_CLASS,
  EMPTY_TITLE_CLASS,
  LINK_ACCENT_CLASS,
  PAGE_TITLE_CLASS,
  SECTION_LEAD_CLASS,
} from "@/storefront/typography";
import { CARD_PORTAL, ELEVATION_NONE } from "@/storefront/effects";

export const dynamic = "force-dynamic";

export default async function VpsPortalHomePage() {
  const session = await readPortalSession();
  if (!session) {
    redirect(`${cloudOpsStorefrontOrigin()}/login?next=${encodeURIComponent("/portal/vps")}`);
  }
  const services = await listCustomerCloudServices({ id: session.id, email: session.email });
  const storefront = cloudOpsStorefrontOrigin();

  return (
    <div className="space-y-6">
      <div>
        <h1 className={PAGE_TITLE_CLASS}>Dịch vụ cloud</h1>
        <p className={`mt-2 ${SECTION_LEAD_CLASS}`}>
          Xem VPS, Dedicated Server và Public Cloud thuộc tài khoản của bạn.
        </p>
      </div>
      {services.length === 0 ? (
        <div className={`rounded-2xl border border-dashed border-border bg-white px-6 py-16 text-center ${ELEVATION_NONE}`}>
          <p className={EMPTY_TITLE_CLASS}>Chưa có dịch vụ cloud</p>
          <p className={`mt-2 ${EMPTY_BODY_CLASS}`}>Dịch vụ hiện ở đây sau khi đơn đã được cấp phát và ghi nhận.</p>
          <a href={`${storefront}/products/cloud-server`} className={`mt-4 inline-flex ${LINK_ACCENT_CLASS}`}>
            Xem gói VPS Linux
          </a>
        </div>
      ) : (
        <div className="space-y-3">
          {services.map((service) => {
            const resource = service.resources.find((row) => row.kind === "VPS" || row.kind === "DEDICATED_SERVER" || row.kind === "PROJECT") ?? service.resources[0];
            if (service.family !== "VPS") {
              return (
                <Link key={service.id} href={`/${service.id}`} className={`block ${CARD_PORTAL}`}>
                  <p className={CARD_TITLE_CLASS}>{cloudFamilyLabel(service.family)}</p>
                  <p className={`mt-1 ${BODY_CLASS}`}>{resource?.hostname || resource?.providerResourceId || service.planCode}</p>
                  <p className={CARD_META_CLASS}>
                    {service.sku} · {service.datacenter} · bắt đầu {service.startsAt.toLocaleDateString("vi-VN")} · hạn {service.expiresAt.toLocaleDateString("vi-VN")}
                  </p>
                  <p className={CARD_META_CLASS}>
                    {cloudFamilyLifecycleLabel({
                      family: service.family,
                      status: service.status,
                      lifecyclePhase: service.lifecyclePhase,
                      expiresAt: service.expiresAt,
                    })}
                  </p>
                </Link>
              );
            }
            return (
              <Link key={service.id} href={`/${service.id}`} className={`block ${CARD_PORTAL}`}>
                <p className={CARD_TITLE_CLASS}>{resource?.hostname || service.osImage}</p>
                <p className={`mt-1 ${BODY_CLASS}`}>IPv4: {resource?.ipv4 || "Đang cấp"}</p>
                <p className={CARD_META_CLASS}>
                  {service.osImage} · {service.datacenter}
                </p>
                <p className={CARD_META_CLASS}>
                  {cloudOpsProviderStateLabel(resource?.providerState) ?? "Đã ghi nhận"}
                  {" · "}
                  {cloudServiceLifecycleLabel({
                    status: service.status,
                    expiresAt: service.expiresAt,
                    renewalStatus: service.renewals[0]?.status,
                    resourceState: resource?.providerState,
                  })}
                  {" · "}
                  {service.order.status === "COMPLETED" || service.order.status === "PAID" || service.order.status === "FULFILLING"
                    ? "Đã thanh toán"
                    : service.order.status === "PENDING_PAYMENT"
                      ? "Chờ thanh toán"
                      : "Đang theo dõi thanh toán"}
                  {" · "}
                  Chu kỳ {cloudOpsBillingCycleLabel(service.renewals[0]?.sku ?? service.sku)}
                  {" · "}
                  Hạn dùng {service.expiresAt.toLocaleDateString("vi-VN")}
                </p>
                {service.expiresAt.getTime() - Date.now() <= 7 * 24 * 60 * 60 * 1000 ? (
                  <p className={CARD_META_CLASS}>Máy sắp hết hạn hoặc đã tới hạn. Gia hạn trên KEYON sau khi mở chi tiết máy.</p>
                ) : null}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

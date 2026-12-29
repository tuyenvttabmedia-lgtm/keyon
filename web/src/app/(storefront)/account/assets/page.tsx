import { storefrontProductHref } from "@/lib/cloud-product-pages";
import { redirect } from "next/navigation";
import type { DeliverableType } from "@prisma/client";
import { readSession } from "@/lib/auth";
import { decryptPayload } from "@/lib/crypto";
import { prisma } from "@/lib/db";
import { defaultCmsAccount, readJsonFile } from "@/server/cms/store";
import { resolveAccountCopy } from "@/storefront/lib/account-cms";
import {
  LicensesView,
  type LicenseListItem,
  type LicenseListStatus,
} from "@/storefront/components/account/LicensesView";
import { receiveFromDeliverable } from "@/storefront/lib/customer-labels";
import { parseStringList } from "@/storefront/lib/product-cms";
import { CATEGORY_LABELS } from "@/storefront/components/shop/shop-utils";
import type { ShopCategoryId } from "@/storefront/components/shop/types";
import { customerOrderWhere } from "@/server/org/customer-order-access";
import {
  cloudOpsCustomerExpiryLabel,
  isCloudOpsManualPayload,
  presentCloudCustomerDelivery,
  presentCustomerDelivery,
} from "@/lib/cloudops-manual-delivery";
import { cloudRenewalOffers } from "@/server/cloudops/renewal";
import {
  cloudOpsSkuExpiryDate,
  isCloudOpsCustomerSku,
  isCloudOpsDedicatedSku,
  isCloudOpsHostingSku,
  isCloudOpsLiveSku,
} from "@/lib/cloudops-order";
import { customerHasCloudPortalAccess, listCustomerCloudServices, listCustomerPendingCloudOrders } from "@/server/cloudops/access";
import {
  cloudCustomerMayRevealAccess,
  cloudCustomerProvisionLabel,
  cloudCustomerResourceVerified,
} from "@/server/cloudops/provision-view";
import { cloudOpsPaymentVerified } from "@/server/cloudops/payment-gate";
import { CloudRenewPanel } from "./renew-panel";
import { CloudServicesPanel } from "./cloud-services-panel";
import { cloudFamilyLabel, cloudFamilyLifecycleLabel } from "@/server/cloudops/family";
import { cloudOperationLabel, cloudOperationStatusLabel } from "@/server/cloudops/portal-view";
import {
  cloudOrderPaymentLabel,
  cloudRenewalStatusLabel,
  cloudResourceStatusLabel,
} from "@/lib/cloudops-labels";
import { cloudOpsProviderStateLabel } from "@/server/cloudops/sync";
import { cloudOpsBillingCycleLabel } from "@/lib/cloudops-renewal";
import { cloudRenewalEligible, cloudServiceInGrace, cloudServiceLifecycleLabel } from "@/server/cloudops/lifecycle";
import { cloudOpsGraceHours } from "@/server/cloudops/gates";
import { LINK_ACCENT_CLASS, SECTION_LEAD_CLASS } from "@/storefront/typography";

export const dynamic = "force-dynamic";

function resolveStatus(
  type: DeliverableType,
  expiresAt: Date | null,
): LicenseListStatus {
  if (expiresAt && expiresAt.getTime() < Date.now()) return "expired";
  if (type === "EXTERNAL_PORTAL" || type === "SUBSCRIPTION") return "pending";
  return "active";
}

function categoryLabel(key: string | null | undefined) {
  if (key && key in CATEGORY_LABELS) {
    return CATEGORY_LABELS[key as ShopCategoryId];
  }
  return key || "License";
}

export default async function AssetsPage() {
  const session = await readSession();
  if (!session) redirect("/login");

  const orderWhere = await customerOrderWhere({
    id: session.id,
    email: session.email,
  });

  const [cmsRaw, cloudServices, pendingCloudOrders, cloudPortal, deliveries] = await Promise.all([
    readJsonFile("account.json", defaultCmsAccount),
    listCustomerCloudServices({ id: session.id, email: session.email }),
    listCustomerPendingCloudOrders({ id: session.id, email: session.email }),
    customerHasCloudPortalAccess({ id: session.id, email: session.email }),
    prisma.delivery.findMany({
      where: {
        orderItem: {
          order: orderWhere,
        },
      },
      orderBy: { createdAt: "desc" },
      include: {
        orderItem: {
          include: {
            order: true,
            cloudRenewal: { select: { id: true, renewedUntil: true } },
            variant: { include: { product: { include: { brand: true } } } },
            consumedLicenses: {
              orderBy: { consumedAt: "desc" },
              take: 1,
              select: { expiresAt: true, disabledAt: true },
            },
          },
        },
      },
      take: 100,
    }),
  ]);

  const cms = resolveAccountCopy(cmsRaw);

  const user = await prisma.user.findUnique({
    where: { id: session.id },
    select: { emailVerifiedAt: true },
  });
  const emailVerified = Boolean(user?.emailVerifiedAt);

  const cloudByItem = new Map(
    cloudServices.map((service) => [service.orderItemId, service]),
  );

  const renewableServices = cloudServices.filter((service) => service.family === "VPS");
  const renewOffers = new Map(
    await Promise.all(
      renewableServices.map(async (service) => [
        service.id,
        cloudRenewalEligible({ status: service.status, renewalStatus: service.renewals[0]?.status })
          ? await cloudRenewalOffers(service)
          : [],
      ] as const),
    ),
  );

  const items: LicenseListItem[] = deliveries.map((d) => {
    const product = d.orderItem.variant.product;
    const gallery = parseStringList(product.galleryUrls);
    const licenseMeta = d.orderItem.consumedLicenses[0];
    const expiresAt = licenseMeta?.expiresAt ?? null;
    let status = resolveStatus(d.deliverableType, expiresAt);
    if (licenseMeta?.disabledAt) status = "expired";

    let rawPayload: string | null = null;
    if (emailVerified) {
      try {
        rawPayload = decryptPayload(d.payloadEnc);
      } catch {
        rawPayload = null;
      }
    }
    const cloud = cloudByItem.get(d.orderItemId);
    const liveSku = isCloudOpsLiveSku(d.orderItem.variant.sku);
    const vps = isCloudOpsCustomerSku(d.orderItem.variant.sku) || Boolean(rawPayload && isCloudOpsManualPayload(rawPayload));
    const payloadPlain =
      rawPayload &&
      cloudCustomerMayRevealAccess({
        pilot: liveSku,
        hasDelivery: true,
        resourceReady: cloudCustomerResourceVerified(cloud?.resources[0]),
        renewal: Boolean(d.orderItem.cloudRenewal),
      })
        ? vps
          ? presentCloudCustomerDelivery(rawPayload)
          : presentCustomerDelivery(rawPayload)
        : vps && liveSku
          ? null
          : rawPayload
            ? presentCustomerDelivery(rawPayload)
            : null;
    const legacyExpiry = !cloud && vps
      ? d.orderItem.cloudRenewal?.renewedUntil ?? cloudOpsSkuExpiryDate(d.orderItem.variant.sku, d.orderItem.order.paidAt ?? d.createdAt)
      : null;
    const vpsExpiry = cloud
      ? cloud.expiresAt.toLocaleDateString("vi-VN")
      : cloudOpsCustomerExpiryLabel(rawPayload) ?? (legacyExpiry ? legacyExpiry.toLocaleDateString("vi-VN") : null);
    if (cloud && cloud.expiresAt.getTime() < Date.now()) status = "expired";
    else if (legacyExpiry && legacyExpiry.getTime() < Date.now()) status = "expired";
    else if (vpsExpiry && !cloud) {
      const [day, month, year] = vpsExpiry.split("/");
      const end = Date.parse(`${year}-${month}-${day}T23:59:59Z`);
      if (!Number.isNaN(end) && end < Date.now()) status = "expired";
    }

    const receive = receiveFromDeliverable(d.deliverableType);

    return {
      id: d.id,
      title: d.orderItem.title,
      brandName: product.brand.name,
      categoryLabel: categoryLabel(product.categoryKey),
      imageUrl: gallery[0] ?? product.ogImageUrl ?? null,
      quantity: d.orderItem.quantity,
      status,
      payloadPlain,
      receiveLabel: vps ? "Thông tin truy cập" : receive.label,
      secretLabel: vps ? "Thông tin truy cập" : undefined,
      quantityLabel: vps
        ? isCloudOpsHostingSku(d.orderItem.variant.sku) ? "Hosting" : isCloudOpsDedicatedSku(d.orderItem.variant.sku) ? "Máy chủ" : "VPS"
        : undefined,
      activatedLabel: vps ? "Nhận thông tin" : undefined,
      lockedText: vps
        ? "Thông tin truy cập đã giao — xác thực email để xem."
        : undefined,
      cloudIp: cloud?.resources[0]?.ipv4 ?? null,
      cloudState: cloudOpsProviderStateLabel(cloud?.resources[0]?.providerState),
      purchasedAtLabel: d.createdAt.toLocaleDateString("vi-VN"),
      expiryLabel: vpsExpiry
        ? vpsExpiry
        : expiresAt
          ? expiresAt.toLocaleDateString("vi-VN")
          : cms.licensesLifetimeValue,
      activatedAtLabel: d.createdAt.toLocaleString("vi-VN"),
      orderId: d.orderItem.order.id,
      orderCode: d.orderItem.order.code,
      customerNote: vps ? null : d.customerNote,
      guideHref: storefrontProductHref(product.slug),
      locked: !emailVerified,
    };
  });

  return (
    <div className="space-y-4">
      {pendingCloudOrders.length > 0 ? (
        <section className="space-y-2">
          <p className={SECTION_LEAD_CLASS}>Đơn cloud đang xử lý</p>
          {pendingCloudOrders.map((item) => (
            <p key={item.id} className={SECTION_LEAD_CLASS}>
              <a href={`/account/orders/${item.order.id}`} className={LINK_ACCENT_CLASS}>
                {item.order.code}
              </a>
              {" · "}
              {cloudCustomerProvisionLabel({
                orderStatus: item.order.status,
                paid: cloudOpsPaymentVerified({
                  status: item.order.status,
                  paidAt: item.order.paidAt,
                  payments: item.order.payments,
                }),
                jobStatus: item.fulfillmentJobs[0]?.status,
                attemptStatus: item.cloudProvisionAttempt?.status,
                hasService: Boolean(item.cloudService),
                hasDelivery: false,
                resourceReady: cloudCustomerResourceVerified(item.cloudService?.resources[0]),
              })}
              {cloudOpsPaymentVerified({
                status: item.order.status,
                paidAt: item.order.paidAt,
                payments: item.order.payments,
              }) ? (
                <>
                  {" · "}
                  <a href="/portal/vps" className={LINK_ACCENT_CLASS}>
                    Mở Cloud Portal
                  </a>
                </>
              ) : null}
            </p>
          ))}
        </section>
      ) : null}
      {cloudPortal ? (
      <CloudServicesPanel
        services={cloudServices.map((service) => {
          const resource =
            service.resources.find((row) => row.kind === "VPS" || row.kind === "DEDICATED_SERVER" || row.kind === "PROJECT") ??
            service.resources[0];
          const latest = service.renewals[0];
          const soon = service.expiresAt.getTime() - Date.now() <= 7 * 24 * 60 * 60 * 1000;
          return {
            id: service.id,
            familyLabel: cloudFamilyLabel(service.family),
            title: service.family === "HOSTING"
              ? service.osImage || resource?.hostname || service.sku
              : resource?.hostname || resource?.ipv4 || service.osImage || service.planCode,
            resourceLabel: cloudResourceStatusLabel(resource?.status),
            lifecycleLabel:
              service.family === "VPS"
                ? cloudServiceLifecycleLabel({
                    status: service.status,
                    expiresAt: service.expiresAt,
                    renewalStatus: latest?.status,
                    resourceState: resource?.providerState,
                  })
                : cloudFamilyLifecycleLabel({
                    family: service.family,
                    status: service.status,
                    lifecyclePhase: service.lifecyclePhase,
                    expiresAt: service.expiresAt,
                  }) ?? "Đã ghi nhận",
            startedLabel: service.startsAt.toLocaleDateString("vi-VN"),
            expiresLabel: service.expiresAt.toLocaleDateString("vi-VN"),
            cycleLabel: cloudOpsBillingCycleLabel(latest?.sku ?? service.sku),
            renewalLabel: cloudRenewalStatusLabel(latest?.status),
            paymentLabel: latest
              ? cloudOrderPaymentLabel(latest.orderItem.order.status, latest.orderItem.order.paidAt)
              : cloudOrderPaymentLabel(service.order.status, service.order.paidAt),
            expiryNotice: soon
              ? service.family === "VPS"
                ? "Dịch vụ sắp hết hạn hoặc đã tới hạn. Gia hạn trên KEYON trước khi máy bị dừng."
                : "Dịch vụ sắp hết hạn hoặc đã tới hạn. Liên hệ hỗ trợ KEYON để gia hạn."
              : null,
            operations: service.operations.map(
              (row) => `${cloudOperationLabel(row.type)} · ${cloudOperationStatusLabel(row.status)}`,
            ),
            renewals: service.renewals.map(
              (row) =>
                `${row.orderItem.order.code} · ${cloudRenewalStatusLabel(row.status)} · hạn trước ${row.previousExpiresAt.toLocaleDateString("vi-VN")}${
                  row.renewedUntil ? ` · hạn mới ${row.renewedUntil.toLocaleDateString("vi-VN")}` : ""
                }`,
            ),
          };
        })}
      />
      ) : null}
      {renewableServices.length > 0 ? (
        <CloudRenewPanel
          services={renewableServices.map((service) => {
            const latest = service.renewals[0];
            const graceHours = cloudOpsGraceHours();
            const inGrace = cloudServiceInGrace({ status: service.status, expiresAt: service.expiresAt });
            return {
              id: service.id,
              osImage: service.osImage,
              ipv4: service.resources[0]?.ipv4 ?? "",
              expiresLabel: service.expiresAt.toLocaleDateString("vi-VN"),
              cycleLabel: cloudOpsBillingCycleLabel(latest?.sku ?? service.sku),
              lifecycleLabel: cloudServiceLifecycleLabel({
                status: service.status,
                expiresAt: service.expiresAt,
                renewalStatus: latest?.status,
                resourceState: service.resources[0]?.providerState,
              }),
              paymentLabel: latest
                ? latest.orderItem.order.status === "PENDING_PAYMENT"
                  ? "Đơn gia hạn chưa thanh toán"
                  : latest.orderItem.order.paidAt
                    ? "Đơn gia hạn đã thanh toán"
                    : cloudOrderPaymentLabel(latest.orderItem.order.status, latest.orderItem.order.paidAt)
                : cloudOrderPaymentLabel(service.order.status, service.order.paidAt),
              graceLabel: inGrace
                ? `Đang trong thời hạn gia hạn thêm ${graceHours} giờ sau hạn dùng.`
                : graceHours > 0
                  ? `Thời hạn gia hạn thêm sau hạn dùng: ${graceHours} giờ.`
                  : null,
              canRenew: cloudRenewalEligible({ status: service.status, renewalStatus: latest?.status }),
              renewSkus: (renewOffers.get(service.id) ?? []).map((offer) => offer.sku),
              renewPrices: Object.fromEntries((renewOffers.get(service.id) ?? []).map((offer) => [offer.sku, offer.priceVnd])),
              pendingOrderId:
                latest?.status === "PENDING_PAYMENT" && latest.orderItem.order.status === "PENDING_PAYMENT"
                  ? latest.orderItem.order.id
                  : null,
              history: service.renewals.map((row) => ({
                id: row.id,
                label: `${row.orderItem.order.code} · ${cloudRenewalStatusLabel(row.status)} · hạn trước ${row.previousExpiresAt.toLocaleDateString("vi-VN")}${
                  row.renewedUntil ? ` · hạn mới ${row.renewedUntil.toLocaleDateString("vi-VN")}` : ""
                }`,
              })),
            };
          })}
        />
      ) : null}
      <LicensesView cms={cms} items={items} emailVerified={emailVerified} />
    </div>
  );
}

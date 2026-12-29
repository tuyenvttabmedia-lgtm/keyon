import { storefrontProductHref } from "@/lib/cloud-product-pages";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { readSession, isStaff } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { decryptPayload } from "@/lib/crypto";
import { defaultCmsAccount, readJsonFile } from "@/server/cms/store";
import { resolveAccountCopy } from "@/storefront/lib/account-cms";
import { receiveFromDeliverable } from "@/storefront/lib/customer-labels";
import { ResendButton } from "../../orders/[orderId]/resend-button";
import { LicenseKeyReveal } from "@/storefront/components/checkout/LicenseKeyReveal";
import {
  BREADCRUMB_CLASS,
  BREADCRUMB_CURRENT_CLASS,
  CARD_META_CLASS,
  CARD_TITLE_CLASS,
  LINK_ACCENT_CLASS,
  PAGE_TITLE_CLASS,
  SECTION_LEAD_CLASS,
  SUBSECTION_TITLE_CLASS,
} from "@/storefront/typography";
import { CARD_PORTAL, HOVER_LINK_ACCENT } from "@/storefront/effects";
import { customerCanAccessOrder } from "@/server/org/customer-order-access";
import { cloudOpsSkuExpiryDate, isCloudOpsCustomerSku, isCloudOpsLiveSku } from "@/lib/cloudops-order";
import { cloudOpsCustomerExpiryLabel, presentCloudCustomerDelivery, presentCustomerDelivery } from "@/lib/cloudops-manual-delivery";
import { cloudCustomerMayRevealAccess, cloudCustomerResourceVerified } from "@/server/cloudops/provision-view";
import { cloudOpsPaymentVerified } from "@/server/cloudops/payment-gate";
import { audit } from "@/lib/audit";
import { activationGuide } from "@/storefront/lib/checkout-success-state";
import { DeliveryHandoff } from "@/storefront/components/account/DeliveryHandoff";

export const dynamic = "force-dynamic";

export default async function AssetDetailPage({
  params,
}: {
  params: Promise<{ deliveryId: string }>;
}) {
  const session = await readSession();
  if (!session) redirect("/login");
  const { deliveryId } = await params;

  const [cmsRaw, delivery] = await Promise.all([
    readJsonFile("account.json", defaultCmsAccount),
    prisma.delivery.findUnique({
      where: { id: deliveryId },
      include: {
        orderItem: {
          include: {
            variant: { include: { product: { include: { brand: true } } } },
            cloudService: { include: { resources: { take: 1 } } },
            cloudRenewal: { select: { id: true, renewedUntil: true } },
            order: { include: { payments: { select: { status: true } } } },
          },
        },
      },
    }),
  ]);
  if (!delivery) notFound();

  const cms = resolveAccountCopy(cmsRaw);
  const order = delivery.orderItem.order;
  const staff = isStaff(session.role);
  const allowed =
    staff ||
    (await customerCanAccessOrder(
      { id: session.id, email: session.email },
      order,
    ));
  if (!allowed) redirect("/account/assets");

  const owner = await prisma.user.findUnique({
    where: { id: session.id },
    select: { emailVerifiedAt: true },
  });
  const emailVerified = Boolean(owner?.emailVerifiedAt) || staff;

  const liveSku = isCloudOpsLiveSku(delivery.orderItem.variant.sku);
  const vps = isCloudOpsCustomerSku(delivery.orderItem.variant.sku);
  const mayReveal = cloudCustomerMayRevealAccess({
    pilot: liveSku,
    hasDelivery: true,
    resourceReady: cloudCustomerResourceVerified(delivery.orderItem.cloudService?.resources[0]),
    renewal: Boolean(delivery.orderItem.cloudRenewal),
  });
  let revealed: string | null = null;
  if (emailVerified && mayReveal) {
    try {
      const plain = decryptPayload(delivery.payloadEnc);
      revealed = vps ? presentCloudCustomerDelivery(plain) : presentCustomerDelivery(plain);
    } catch {
      revealed = "(không giải mã được)";
    }
  }
  if (vps && revealed) {
    await audit("cloudops.credential_view", "Delivery", delivery.id, session.id, {
      orderItemId: delivery.orderItemId,
    });
  }

  const receive = receiveFromDeliverable(delivery.deliverableType);
  const product = delivery.orderItem.variant.product;
  const guide = activationGuide({
    productName: product.name,
    brandName: product.brand.name,
    variantName: delivery.orderItem.variant.name,
    categoryKey: product.categoryKey,
    offeringProfile: product.offeringProfile,
    usageGuideHtml: product.usageGuideHtml,
  });
  const secretLabel = vps ? "Thông tin truy cập" : cms.licensesKeyLabel;
  const serviceExpiry = delivery.orderItem.cloudService?.expiresAt ?? delivery.orderItem.cloudRenewal?.renewedUntil ?? null;
  const payloadExpiry = revealed ? cloudOpsCustomerExpiryLabel(revealed) : null;
  const legacyExpiry = vps && !serviceExpiry
    ? cloudOpsSkuExpiryDate(delivery.orderItem.variant.sku, order.paidAt ?? delivery.createdAt)
    : null;
  const expiryLabel = serviceExpiry
    ? serviceExpiry.toLocaleDateString("vi-VN")
    : payloadExpiry ?? (legacyExpiry ? legacyExpiry.toLocaleDateString("vi-VN") : null);
  const ipv4 = delivery.orderItem.cloudService?.resources[0]?.ipv4 ?? null;
  const portalOpen =
    vps &&
    cloudOpsPaymentVerified({
      status: order.status,
      paidAt: order.paidAt,
      payments: order.payments,
    });

  return (
    <div className="space-y-5">
      <nav className={`flex flex-wrap items-center gap-1.5 ${BREADCRUMB_CLASS}`}>
        <Link
          href="/account/assets"
          className={HOVER_LINK_ACCENT}
        >
          {cms.licensesPageTitle}
        </Link>
        <span aria-hidden>›</span>
        <span className={BREADCRUMB_CURRENT_CLASS}>Chi tiết</span>
      </nav>

      <div>
        <p className={CARD_META_CLASS}>{product.brand.name}</p>
        <h1 className={`mt-1 ${PAGE_TITLE_CLASS}`}>{delivery.orderItem.title}</h1>
        <p className={`mt-2 ${SECTION_LEAD_CLASS}`}>
          Loại nhận:{" "}
          <span className={`${CARD_TITLE_CLASS} inline`}>{vps ? "Thông tin truy cập" : receive.label}</span>
          {" · "}
          Nhận ngày {delivery.createdAt.toLocaleString("vi-VN")}
          {vps && expiryLabel ? ` · Hạn dùng ${expiryLabel}` : ""}
        </p>
        {vps && ipv4 ? <p className={`mt-1 ${SECTION_LEAD_CLASS}`}>IPv4: {ipv4}</p> : null}
      </div>

      <div className={CARD_PORTAL}>
        <h2 className={SUBSECTION_TITLE_CLASS}>{secretLabel}</h2>
        {!vps && delivery.displayHint ? (
          <p className={`mt-1 ${SECTION_LEAD_CLASS}`}>{delivery.displayHint}</p>
        ) : null}
        <div className="mt-4">
          {revealed ? (
            <LicenseKeyReveal
              value={revealed}
              label={secretLabel}
              showLabel="Hiện"
              hideLabel="Ẩn"
              copyLabel="Sao chép"
            />
          ) : (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
              <p className={CARD_TITLE_CLASS}>
                {vps ? "Xác thực email để xem thông tin truy cập" : "Xác thực email để xem license"}
              </p>
              <p className={`mt-1 ${SECTION_LEAD_CLASS} !text-amber-950`}>
                {vps ? "Thông tin truy cập đã được giao." : "License đã được giao."}{" "}
                <Link href="/account/security" className={LINK_ACCENT_CLASS}>
                  Xác thực email
                </Link>{" "}
                để xem nội dung.
              </p>
            </div>
          )}
        </div>
        <p className={`mt-3 ${CARD_META_CLASS}`}>
          {vps ? "Đơn " : `Gửi lại: ${delivery.resendCount}/5 · Đơn `}
          <Link href={`/account/orders/${order.id}`} className={LINK_ACCENT_CLASS}>
            {order.code}
          </Link>
        </p>
        {portalOpen ? (
          <p className={`mt-3 ${SECTION_LEAD_CLASS}`}>
            Quản lý dịch vụ và hạn dùng tại{" "}
            <a href="/portal/vps" className={LINK_ACCENT_CLASS}>
              Cloud Portal
            </a>
            .
          </p>
        ) : null}
        {vps ? null : (
          <div className="mt-4">
            <ResendButton deliveryId={delivery.id} />
          </div>
        )}
        <div className="mt-4">
          <DeliveryHandoff
            customerNote={vps ? null : delivery.customerNote}
            guideTitle={guide.title}
            guideSteps={guide.steps}
            guideHref={storefrontProductHref(product.slug)}
          />
        </div>
      </div>
    </div>
  );
}

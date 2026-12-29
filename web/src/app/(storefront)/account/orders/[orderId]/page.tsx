import { storefrontProductHref } from "@/lib/cloud-product-pages";
import { notFound, redirect } from "next/navigation";
import { readSession, isStaff } from "@/lib/auth";
import { decryptPayload } from "@/lib/crypto";
import { prisma } from "@/lib/db";
import {
  defaultCmsAccount,
  defaultCmsCheckout,
  readJsonFile,
} from "@/server/cms/store";
import { OrderDetailView } from "@/storefront/components/account/OrderDetailView";
import { resolveAccountCopy } from "@/storefront/lib/account-cms";
import { mergeCheckoutCms } from "@/storefront/lib/checkout-cms";
import { parseStringList } from "@/storefront/lib/product-cms";
import { buildCustomerOrderTimeline, type OrderTimelineStep } from "@/storefront/lib/order-timeline";
import { customerCanAccessOrder } from "@/server/org/customer-order-access";
import { isCloudOpsCustomerSku, isCloudOpsLiveSku } from "@/lib/cloudops-order";
import { presentCloudCustomerDelivery, presentCustomerDelivery } from "@/lib/cloudops-manual-delivery";
import {
  cloudCustomerMayRevealAccess,
  cloudCustomerProvisionLabel,
  cloudCustomerResourceVerified,
} from "@/server/cloudops/provision-view";
import { cloudOpsPaymentVerified } from "@/server/cloudops/payment-gate";
import { audit } from "@/lib/audit";
import { activationGuide } from "@/storefront/lib/checkout-success-state";

export const dynamic = "force-dynamic";

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const session = await readSession();
  if (!session) redirect("/login");
  const { orderId } = await params;

  const [order, cmsAccount, cmsCheckoutRaw] = await Promise.all([
    prisma.order.findUnique({
      where: { id: orderId },
      include: {
        items: {
          include: {
            variant: { include: { product: { include: { brand: true } } } },
            deliveries: { orderBy: { createdAt: "desc" } },
            fulfillmentJobs: true,
            cloudProvisionAttempt: { select: { status: true } },
            cloudRenewal: { select: { id: true } },
            cloudService: {
              select: {
                id: true,
                resources: { select: { status: true, providerState: true, ipv4: true, providerAccountId: true }, take: 1 },
              },
            },
          },
        },
        payments: { orderBy: { createdAt: "desc" } },
      },
    }),
    readJsonFile("account.json", defaultCmsAccount),
    readJsonFile("checkout.json", defaultCmsCheckout),
  ]);
  if (!order) notFound();

  const staff = isStaff(session.role);
  const allowed =
    staff ||
    (await customerCanAccessOrder(
      { id: session.id, email: session.email },
      order,
    ));
  if (!allowed) redirect("/account/orders");

  const owner = await prisma.user.findUnique({
    where: { id: session.id },
    select: { emailVerifiedAt: true },
  });
  const canRevealLicense = Boolean(owner?.emailVerifiedAt) || staff;

  const cms = resolveAccountCopy(cmsAccount);
  const cmsCheckout = mergeCheckoutCms(cmsCheckoutRaw);
  const latestPayment = order.payments[0];
  const hasDelivery = order.items.some((i) => i.deliveries.length > 0);
  const jobStatus = order.items[0]?.fulfillmentJobs[0]?.status;
  const deliveredAt =
    order.items
      .flatMap((i) => i.deliveries)
      .map((d) => d.createdAt)
      .sort((a, b) => b.getTime() - a.getTime())[0] ?? null;

  const cloudOrder = order.items.some((item) => isCloudOpsCustomerSku(item.variant.sku));
  const cloudRenewalOrder = order.items.some((item) => Boolean(item.cloudRenewal));
  const paid = cloudOrder
    ? cloudOpsPaymentVerified({
        status: order.status,
        paidAt: order.paidAt,
        payments: order.payments,
      })
    : latestPayment?.status === "SUCCEEDED" ||
      order.status === "PAID" ||
      order.status === "FULFILLING" ||
      order.status === "COMPLETED";

  const cloudReady = order.items.some((item) => {
    if (!isCloudOpsLiveSku(item.variant.sku) || item.deliveries.length === 0) return false;
    return cloudCustomerResourceVerified(item.cloudService?.resources[0]);
  });
  const legacyCloudDelivered = order.items.some(
    (item) => isCloudOpsCustomerSku(item.variant.sku) && !isCloudOpsLiveSku(item.variant.sku) && item.deliveries.length > 0,
  );
  const completed = cloudOrder
    ? cloudRenewalOrder
      ? paid && hasDelivery
      : paid && (cloudReady || legacyCloudDelivered)
    : order.status === "COMPLETED" || (paid && hasDelivery);

  const overallStatus = !paid
    ? ("pending_pay" as const)
    : completed
      ? ("completed" as const)
      : ("processing" as const);

  const overallStatusLabel =
    overallStatus === "completed"
      ? cms.orderStatusCompleted
      : overallStatus === "processing"
        ? cms.orderStatusProcessing
        : cms.orderStatusPendingPay;

  const rawTimeline = buildCustomerOrderTimeline({
    createdAt: order.createdAt,
    orderStatus: order.status,
    paymentStatus: latestPayment?.status,
    paymentSucceededAt: latestPayment?.succeededAt,
    hasDelivery,
    deliveredAt,
    jobStatus,
  });

  // Mockup: 4 milestones — map/filter to customer-friendly history
  const timeline = [
    rawTimeline.find((s) => s.id === "created"),
    rawTimeline.find((s) => s.id === "paid"),
    rawTimeline.find((s) => s.id === "delivered"),
    rawTimeline.find((s) => s.id === "done"),
  ]
    .filter((s): s is NonNullable<typeof s> => Boolean(s))
    .map((s) => {
      if (s.id === "created") {
        return {
          ...s,
          title: "Đặt hàng thành công",
          detail: "Đơn hàng đã được tạo trên hệ thống KEYON.",
        };
      }
      if (s.id === "paid") {
        if (cloudOrder && !paid) {
          return {
            ...s,
            title: "Chờ thanh toán",
            detail: "Đơn chưa có thanh toán được xác nhận.",
            state: "current",
          };
        }
        return {
          ...s,
          title: "Thanh toán thành công",
          detail: "KEYON đã ghi nhận thanh toán cho đơn hàng.",
        };
      }
      if (s.id === "delivered") {
        if (cloudOrder) {
          return {
            ...s,
            title: cloudRenewalOrder ? "Gia hạn máy" : "Cấp phát dịch vụ",
            detail: cloudRenewalOrder
              ? hasDelivery
                ? "Máy đã được gia hạn."
                : paid
                  ? "KEYON đang xử lý gia hạn máy."
                  : "Máy sẽ được gia hạn sau khi thanh toán được xác nhận."
              : cloudReady
                ? "Dịch vụ đã được xác minh. Thông tin truy cập hiện bên trên hoặc trong Tài sản."
                : paid
                  ? "KEYON đang cấp phát và xác minh dịch vụ. Thông tin truy cập chưa được giao."
                  : "Dịch vụ sẽ được cấp phát sau khi thanh toán được xác nhận.",
            state: paid ? s.state : ("pending" as const),
          };
        }
        return {
          ...s,
          title: "Xác nhận & giao license",
          detail: hasDelivery
            ? "License đã được giao — kiểm tra bên trên hoặc Tài sản."
            : "KEYON đang xử lý giao license.",
        };
      }
      return {
        ...s,
        title: "Hoàn thành",
        detail: completed
          ? "Đơn hàng đã hoàn tất."
          : cloudOrder
            ? paid
              ? cloudRenewalOrder
                ? "Đơn sẽ hoàn tất khi máy đã được gia hạn."
                : "Đơn sẽ hoàn tất khi dịch vụ đã được xác minh và thông tin truy cập đã giao."
              : "Đơn sẽ hoàn tất sau khi thanh toán được xác nhận và dịch vụ đã sẵn sàng."
            : "Đơn sẽ hoàn tất khi license đã giao.",
      };
    });

  let listTotal = 0;
  const pay = order.totalVnd;
  let hasCompare = false;
  for (const item of order.items) {
    const compare = item.variant.compareAtPriceVnd;
    if (compare && compare > item.unitPriceVnd) {
      listTotal += compare * item.quantity;
      hasCompare = true;
    } else {
      listTotal += item.unitPriceVnd * item.quantity;
    }
  }
  const discount = hasCompare && listTotal > pay ? listTotal - pay : 0;
  const discountPct =
    hasCompare && listTotal > 0 ? Math.round((discount / listTotal) * 100) : 0;

  const methodTitle =
    latestPayment?.provider === "sepay" || latestPayment?.provider === "sepay_qr"
      ? "VietQR"
      : (cmsCheckout.paymentMethods.find((m) => m.provider === "sepay_qr")?.title ??
        "VietQR");

  const lines = order.items.map((item) => {
    const product = item.variant.product;
    const gallery = parseStringList(product.galleryUrls);
    const delivery = item.deliveries[0];
    const guide = activationGuide({
      productName: product.name,
      brandName: product.brand.name,
      variantName: item.variant.name,
      categoryKey: product.categoryKey,
      offeringProfile: product.offeringProfile,
      usageGuideHtml: product.usageGuideHtml,
    });
    const liveSku = isCloudOpsLiveSku(item.variant.sku);
    const pilot = isCloudOpsCustomerSku(item.variant.sku);
    const resourceReady = cloudCustomerResourceVerified(item.cloudService?.resources[0]);
    const mayReveal = cloudCustomerMayRevealAccess({
      pilot: liveSku,
      hasDelivery: Boolean(delivery),
      resourceReady,
      renewal: Boolean(item.cloudRenewal),
    });
    let licensePlain: string | null = null;
    if (delivery && canRevealLicense && mayReveal) {
      try {
        const plain = decryptPayload(delivery.payloadEnc);
        licensePlain = pilot ? presentCloudCustomerDelivery(plain) : presentCustomerDelivery(plain);
      } catch {
        licensePlain = null;
      }
    }
    if (pilot && licensePlain) {
      void audit("cloudops.credential_view", "OrderItem", item.id, session.id, {
        orderCode: order.code,
      });
    }
    return {
      id: item.id,
      productName: product.name,
      variantName: item.variant.name,
      brandName: product.brand.name,
      imageUrl: gallery[0] ?? product.ogImageUrl ?? null,
      unitPriceVnd: item.unitPriceVnd,
      quantity: item.quantity,
      licensePlain,
      secretLabel: pilot ? "Thông tin truy cập" : undefined,
      warrantyBadge: pilot ? null : cms.warrantyBadge,
      cloud: pilot,
      delivered: Boolean(delivery),
      customerNote: delivery?.customerNote ?? null,
      guideTitle: guide.title,
      guideSteps: delivery ? guide.steps : [],
      guideHref: storefrontProductHref(product.slug),
      statusNote: liveSku
        ? cloudCustomerProvisionLabel({
            orderStatus: order.status,
            paid: cloudOpsPaymentVerified({
              status: order.status,
              paidAt: order.paidAt,
              payments: order.payments,
            }),
            renewal: Boolean(item.cloudRenewal),
            jobStatus: item.fulfillmentJobs[0]?.status,
            attemptStatus: item.cloudProvisionAttempt?.status,
            hasService: Boolean(item.cloudService),
            hasDelivery: item.cloudRenewal ? Boolean(delivery) : Boolean(delivery) && resourceReady,
            resourceReady,
          })
        : pilot
          ? delivery
            ? "Thông tin truy cập đã giao."
            : "Thông tin truy cập sẽ hiện sau khi KEYON giao."
          : undefined,
    };
  });

  return (
    <OrderDetailView
      cms={cms}
      overallStatus={overallStatus}
      overallStatusLabel={overallStatusLabel}
      order={{
        id: order.id,
        code: order.code,
        createdAtLabel: order.createdAt.toLocaleString("vi-VN"),
        paymentMethodTitle: methodTitle,
        paymentRef: latestPayment?.paymentReference ?? null,
        paidAtLabel: latestPayment?.succeededAt
          ? latestPayment.succeededAt.toLocaleString("vi-VN")
          : null,
        paymentSucceeded: paid,
      }}
      money={{
        listTotal: hasCompare ? listTotal : null,
        discount,
        discountPct,
        pay,
      }}
      timeline={timeline as OrderTimelineStep[]}
      lines={lines}
    />
  );
}

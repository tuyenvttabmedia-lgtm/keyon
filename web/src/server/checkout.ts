import { prisma } from "@/lib/db";
import { nextOrderCode, audit } from "@/lib/audit";
import { PaymentService } from "@/server/payment";
import { LicensePoolService } from "@/server/license-pool";
import { InventoryReadModel } from "@/server/inventory-read-model";
import { INSTANT_OUT_OF_STOCK_MESSAGE } from "@/storefront/lib/instant-stock";
import { AppError } from "@/lib/errors";
import { emitPaymentEvent } from "@/server/payment/events";
import { childLogger } from "@/lib/logger";
import { randomBytes } from "crypto";
import { variantAllowsCheckout } from "@/lib/variant-checkout";
import { quantityRuleViolation } from "@/lib/variant-quantity-rules";
import { cloudOpsOrderTitle, isCloudOpsLiveSku, isCloudOpsOrderSku } from "@/lib/cloudops-order";
import { cloudVnAddonSummary } from "@/lib/cloudops-vn-addons";
import { isCloudOpsVnSku } from "@/lib/cloudops-vn-public";
import { assertCloudOpsCheckout, cloudOpsHostingDomainTaken } from "@/server/cloudops/sellable";
import { hostingRenewPriceFromSpecs } from "@/lib/hosting-price";
import { resolveSupplierApi } from "@/server/supplier/config";
import { resolvePayment } from "@/server/payment/config";
import { generateSepayPaymentCode } from "@/server/payment/providers/sepay-types";

const log = childLogger("checkout");

function eid() {
  return randomBytes(12).toString("base64url");
}

/** Bank webhook path uses a SePay DH code. PG sandbox keeps the legacy pay_ ref. */
async function allocatePaymentReference(orderCode: string): Promise<string> {
  const resolved = await resolvePayment();
  if (resolved.provider !== "sepay" || resolved.sepay.mode !== "bank_webhook") {
    return `pay_${orderCode}_${Date.now()}`;
  }
  for (let attempt = 0; attempt < 5; attempt++) {
    const candidate = generateSepayPaymentCode();
    const existing = await prisma.payment.findUnique({
      where: { paymentReference: candidate },
      select: { id: true },
    });
    if (!existing) return candidate;
  }
  throw new AppError("Không tạo được mã thanh toán", 500, "PAYMENT_CODE");
}

export async function createCheckoutOrder(input: {
  variantId: string;
  email: string;
  userId?: string;
  quantity?: number;
  osImage?: string;
  datacenter?: string;
  domain?: string;
  addons?: unknown;
  cloudRenewal?: boolean;
  cloudServiceId?: string;
}) {
  const qty = input.quantity ?? 1;
  const variant = await prisma.productVariant.findUnique({
    where: { id: input.variantId },
    include: { product: true },
  });
  const renewalOfClosedPlan = input.cloudRenewal === true && isCloudOpsLiveSku(variant?.sku);
  if (!variant || (!variant.active && !renewalOfClosedPlan)) throw new AppError("Variant not available", 404);
  const quantityError = quantityRuleViolation(variant.sku, qty);
  if (quantityError) throw new AppError(quantityError, 400, "QUANTITY_RULE");
  if (!input.userId && input.cloudRenewal !== true && isCloudOpsVnSku(variant.sku)) {
    throw new AppError("Đăng nhập để đặt VPS và nhận thông tin truy cập máy.", 401, "LOGIN_REQUIRED");
  }
  const cloudOffer = await assertCloudOpsCheckout({
    sku: variant.sku,
    quantity: qty,
    osImage: input.osImage,
    datacenter: input.datacenter,
    domain: input.domain,
    addons: input.addons,
    renewal: input.cloudRenewal === true,
  });
  const cloudOrder = Boolean(cloudOffer) || isCloudOpsOrderSku(variant.sku);
  if (cloudOrder && !cloudOffer) {
    throw new AppError("Sản phẩm cloud này chưa mở bán.", 400, "CLOUD_NOT_FOR_SALE");
  }
  if (!variantAllowsCheckout(variant)) {
    throw new AppError("Sản phẩm này cần nhận báo giá — chưa hỗ trợ mua ngay", 400);
  }
  if (
    variant.fulfillmentStrategy !== "MANUAL" &&
    variant.fulfillmentStrategy !== "INSTANT" &&
    variant.fulfillmentStrategy !== "SEMI_AUTOMATED"
  ) {
    throw new AppError(
      "Strategy chưa mở — chỉ Manual / Instant / Semi-Automated (1 SKU)",
      400,
    );
  }

  // Pax8 HTTP chưa live — không bán SEMI qua stub (tránh giao portal giả).
  if (variant.fulfillmentStrategy === "SEMI_AUTOMATED") {
    const supplier = await resolveSupplierApi();
    const httpReady =
      supplier.pax8.driver === "http" &&
      Boolean(
        supplier.pax8.baseUrl &&
          supplier.pax8.clientId &&
          supplier.pax8.clientSecret,
      );
    if (!httpReady) {
      throw new AppError(
        "Sản phẩm Semi-Automated chưa mở bán — đang chờ tích hợp nhà cung cấp",
        503,
        "SUPPLIER_NOT_READY",
      );
    }
  }

  if (variant.fulfillmentStrategy === "INSTANT") {
    const inventory = await InventoryReadModel.getBySku(variant.sku);
    if (inventory.available < qty) {
      throw new AppError(INSTANT_OUT_OF_STOCK_MESSAGE, 409, "POOL_INSUFFICIENT");
    }
  }

  let unitPriceVnd = variant.priceVnd + (cloudOffer?.saleExtraVnd ?? 0);
  if (input.cloudRenewal === true && cloudOffer?.family === "hosting") {
    const renewPriceVnd = hostingRenewPriceFromSpecs(variant.planSpecs);
    if (!renewPriceVnd) {
      throw new AppError("Giá gia hạn Hosting chưa sẵn sàng.", 409, "RENEW_PRICE");
    }
    unitPriceVnd = renewPriceVnd;
  }
  if (input.cloudRenewal === true && input.cloudServiceId && isCloudOpsVnSku(variant.sku)) {
    const service = await prisma.cloudService.findUnique({
      where: { id: input.cloudServiceId },
      select: { orderItemId: true, sku: true },
    });
    if (!service) throw new AppError("Không tìm thấy máy", 404, "SERVICE_NOT_FOUND");
    const { readCloudVnOrderConfig, priceCloudVnSoldAddons } = await import("@/server/cloudops/cloudnest/addons");
    const { parseCloudOpsVnSku } = await import("@/lib/cloudops-vn");
    const addons = await readCloudVnOrderConfig(service.orderItemId);
    const renewSku = parseCloudOpsVnSku(variant.sku);
    const priced = renewSku ? await priceCloudVnSoldAddons(variant.sku, addons) : null;
    if (!priced) throw new AppError("Gia hạn cho máy này tạm thời chưa mở. Vui lòng liên hệ hỗ trợ.", 409, "RENEW_UNAVAILABLE");
    unitPriceVnd = variant.priceVnd + priced.saleVnd;
  }
  const totalVnd = unitPriceVnd * qty;
  const ttlMs = Number(process.env.PAYMENT_EXPIRE_MS ?? 15 * 60 * 1000);
  const expiresAt = new Date(Date.now() + ttlMs);

  let code = "";
  let paymentReference = "";
  let order: Awaited<ReturnType<typeof prisma.order.create>> & { items: { id: string }[] } | null = null;
  for (let attempt = 0; attempt < 5; attempt++) {
    code = await nextOrderCode();
    paymentReference = await allocatePaymentReference(code);
    try {
      order = await prisma.$transaction(async (tx) => {
        if (cloudOffer?.family === "hosting") {
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`cloud-host:${cloudOffer.domain}`})::bigint)`;
          if (await cloudOpsHostingDomainTaken(cloudOffer.domain, { db: tx })) {
            throw new AppError("Tên miền này đã được dùng cho một gói Hosting khác.", 409, "DOMAIN_TAKEN");
          }
        }
        const o = await tx.order.create({
          data: {
            code,
            email: input.email,
            userId: input.userId,
            status: "PENDING_PAYMENT",
            totalVnd,
            items: {
              create: {
                variantId: variant.id,
                quantity: qty,
                unitPriceVnd,
                title: cloudOffer
                  ? cloudOffer.family === "hosting"
                    ? cloudOpsOrderTitle(variant.product.name, variant.name, cloudOffer.domain)
                    : cloudOpsOrderTitle(
                        variant.product.name,
                        variant.name,
                        cloudOffer.datacenterLabel,
                        cloudOffer.addons && cloudVnAddonSummary(cloudOffer.addons)
                          ? `${cloudVnAddonSummary(cloudOffer.addons)} — ${cloudOffer.osImage}`
                          : cloudOffer.osImage,
                      )
                  : `${variant.product.name} — ${variant.name}`,
              },
            },
          },
          include: { items: true },
        });
        await tx.payment.create({
          data: {
            orderId: o.id,
            provider: await PaymentService.providerName(),
            paymentReference,
            amountVnd: totalVnd,
            currency: "VND",
            status: "AWAITING",
            expiresAt,
          },
        });
        if (cloudOffer?.addons && isCloudOpsVnSku(variant.sku) && input.cloudRenewal !== true) {
          // Stored even when every add-on is zero, so renewal reads one shape.
          await tx.cloudVnOrderConfig.create({
            data: {
              orderItemId: o.items[0]!.id,
              addCpu: cloudOffer.addons.addCpu,
              addRamGb: cloudOffer.addons.addRamGb,
              addDiskGb: cloudOffer.addons.addDiskGb,
              addIp: cloudOffer.addons.addIp,
              backup: cloudOffer.addons.backup,
              region: cloudOffer.addons.region,
            },
          });
        }
        return o;
      });
      break;
    } catch (error) {
      const duplicate =
        typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
      if (!duplicate || attempt === 4) throw error;
    }
  }
  if (!order || !code || !paymentReference) {
    throw new AppError("Không tạo được đơn hàng", 500, "ORDER_CODE");
  }

  const payment = await prisma.payment.findFirstOrThrow({
    where: { paymentReference },
  });
  await prisma.paymentDomainEvent.create({
    data: { id: eid(), type: "CREATED", paymentId: payment.id },
  });
  emitPaymentEvent({
    name: "PaymentCreated",
    paymentId: payment.id,
    paymentReference,
    orderId: order.id,
    at: new Date(),
  });

  // Instant: reserve before pay (Pool) — orchestration, not webhook
  if (variant.fulfillmentStrategy === "INSTANT") {
    const item = order.items[0]!;
    try {
      await LicensePoolService.reserve({
        variantId: variant.id,
        orderId: order.id,
        orderItemId: item.id,
        quantity: qty,
      });
    } catch (err) {
      await prisma.payment.update({
        where: { id: payment.id },
        data: { status: "CANCELLED" },
      });
      await prisma.order.update({
        where: { id: order.id },
        data: { status: "CANCELLED" },
      });
      if (err instanceof AppError && err.code === "POOL_INSUFFICIENT") {
        throw new AppError(INSTANT_OUT_OF_STOCK_MESSAGE, 409, "POOL_INSUFFICIENT");
      }
      throw err;
    }
  }

  await audit("order.created", "Order", order.id, input.userId ?? null, { code });
  log.info({ orderId: order.id, code }, "order created");

  const created = await PaymentService.createPayment({
    orderId: order.id,
    amountVnd: totalVnd,
    paymentReference,
    description: code,
  });

  return {
    order,
    paymentReference,
    instructions: created.instructions,
    redirectUrl: created.redirectUrl,
    qrImageUrl: created.qrImageUrl,
  };
}

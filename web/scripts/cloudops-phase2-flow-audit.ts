/**
 * Local flow audit for CloudOps Phase 2.
 * Creates one unpaid order and cancels it, then fulfills one paid test order.
 * Does not call OVHcloud. Intended for a non-production database.
 *
 * Run from web/: npx tsx --env-file=.env.local --env-file=.env scripts/cloudops-phase2-flow-audit.ts
 */
import { prisma } from "../src/lib/db";
import { createCheckoutOrder } from "../src/server/checkout";
import { processFulfillmentForOrder, completeManualDelivery } from "../src/server/fulfillment";
import { decryptPayload } from "../src/lib/crypto";
import {
  cloudOpsManualDisplayHint,
  parseCloudOpsManualInput,
  presentCustomerDelivery,
  serializeCloudOpsManualRecord,
} from "../src/lib/cloudops-manual-delivery";

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

async function main() {
  let variant = await prisma.productVariant.findFirst({
    where: { sku: "KYN-CS-VPS2-1M", active: true },
  });
  const databaseUrl = process.env.DATABASE_URL ?? "";
  const localDb =
    databaseUrl.includes("localhost") || databaseUrl.includes("127.0.0.1");
  if (!localDb) {
    console.log("FLOW_AUDIT_REFUSE not a local database");
    return;
  }
  if (!variant && localDb) {
    const brand =
      (await prisma.brand.findFirst({ where: { active: true } })) ??
      (await prisma.brand.create({
        data: { name: "KEYON", slug: "keyon-cloudops-audit" },
      }));
    const product = await prisma.product.create({
      data: {
        brandId: brand.id,
        name: "VPS Linux",
        slug: "cloud-server",
        categoryKey: "cloud",
      },
    });
    variant = await prisma.productVariant.create({
      data: {
        productId: product.id,
        sku: "KYN-CS-VPS2-1M",
        name: "VPS Linux VPS-2 · 1 tháng",
        licenseModel: "SUBSCRIPTION",
        fulfillmentStrategy: "MANUAL",
        deliverableType: "ACCOUNT",
        salesMotion: "SELF_SERVE",
        priceVnd: 454_000,
        costVnd: 274_575,
        licenseTerm: "1_MONTH",
        active: true,
      },
    });
    console.log("LOCAL_FIXTURE created cloud-server pilot variant");
  }
  if (!variant) {
    console.log("FLOW_AUDIT_SKIP catalog missing KYN-CS-VPS2-1M");
    return;
  }

  const staff = await prisma.user.findFirst({
    where: { role: { in: ["ADMIN", "FULFILLMENT"] } },
    select: { id: true },
  });
  assert(staff, "local database has no staff user for audit actor");

  const email = `cloudops-phase2-${Date.now()}@example.com`;

  const unpaid = await createCheckoutOrder({
    variantId: variant.id,
    email,
    quantity: 1,
    osImage: "Debian 12",
  });
  assert(unpaid.order.status === "PENDING_PAYMENT", "unpaid order is not PENDING_PAYMENT");

  await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: unpaid.order.id } });
    assert(order?.status === "PENDING_PAYMENT", "cancel target changed");
    await tx.order.update({
      where: { id: unpaid.order.id },
      data: { status: "CANCELLED" },
    });
    await tx.payment.updateMany({
      where: { orderId: unpaid.order.id, status: "AWAITING" },
      data: { status: "EXPIRED" },
    });
  });
  const cancelled = await prisma.order.findUnique({ where: { id: unpaid.order.id } });
  assert(cancelled?.status === "CANCELLED", "unpaid cancel failed");
  console.log("PASS unpaid cancel", unpaid.order.code);

  const paidCheckout = await createCheckoutOrder({
    variantId: variant.id,
    email,
    quantity: 1,
    osImage: "Debian 12",
  });
  await prisma.order.update({
    where: { id: paidCheckout.order.id },
    data: { status: "PAID", paidAt: new Date() },
  });
  await processFulfillmentForOrder(paidCheckout.order.id);
  const job = await prisma.fulfillmentJob.findFirst({
    where: { orderId: paidCheckout.order.id },
    include: { orderItem: true },
  });
  assert(job?.status === "WAITING_HUMAN", `job status ${job?.status}`);
  assert(job.strategy === "MANUAL", "job is not MANUAL");
  console.log("PASS paid order waits for staff", paidCheckout.order.code);

  const record = parseCloudOpsManualInput(
    JSON.stringify({
      kind: "cloudops_vps",
      serviceName: "vps-audit01.vps.ovh.ca",
      ipv4: "203.0.113.20",
      os: "Debian 12",
      datacenter: "Mumbai",
      username: "debian",
      password: "audit-pass",
      expiresOn: "2027-01-24",
      note: "",
      confirmed: {
        paymentReceived: true,
        machineCreated: true,
        oneMachine: true,
        osMatchesOrder: true,
      },
    }),
    { sku: variant.sku, orderTitle: job.orderItem.title },
  );

  await completeManualDelivery({
    jobId: job.id,
    plainPayload: serializeCloudOpsManualRecord(record),
    displayHint: cloudOpsManualDisplayHint(record),
    actorId: staff.id,
  });
  await completeManualDelivery({
    jobId: job.id,
    plainPayload: serializeCloudOpsManualRecord(record),
    displayHint: cloudOpsManualDisplayHint(record),
    actorId: staff.id,
  });

  const deliveries = await prisma.delivery.findMany({
    where: { orderItemId: job.orderItemId },
  });
  assert(deliveries.length === 1, `delivery count ${deliveries.length}`);
  assert(deliveries[0]?.displayHint === "VPS · 203.0.113.20", "display hint mismatch");
  assert(!deliveries[0]?.displayHint?.includes("audit-pass"), "password leaked into hint");
  const plain = decryptPayload(deliveries[0]!.payloadEnc);
  assert(plain.includes("audit-pass"), "encrypted payload lost password");
  assert(
    presentCustomerDelivery(plain).includes("Địa chỉ IPv4: 203.0.113.20"),
    "customer format missing IP",
  );

  const finished = await prisma.order.findUnique({ where: { id: paidCheckout.order.id } });
  assert(finished?.status === "COMPLETED", `order status ${finished?.status}`);
  console.log("PASS manual handoff once", paidCheckout.order.code);
  console.log("CLOUDOPS_PHASE2_FLOW_AUDIT_PASS");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
    process.exit(process.exitCode ?? 0);
  });

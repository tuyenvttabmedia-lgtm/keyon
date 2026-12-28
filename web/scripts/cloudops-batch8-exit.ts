/**
 * Focused Batch 08 checks: sellable VPS config, server-side price, checkout gates,
 * credential reveal, and customer status labels.
 * Run from web/: npx tsx --env-file=.env.local --env-file=.env scripts/cloudops-batch8-exit.ts
 */
import { prisma } from "../src/lib/db";
import { createCheckoutOrder } from "../src/server/checkout";
import { assertCloudOpsCheckout, cloudOpsSkuSellable } from "../src/server/cloudops/sellable";
import { setCloudPlanMappingEnabled } from "../src/server/cloudops/pricing";
import { cloudCustomerMayRevealAccess, cloudCustomerProvisionLabel } from "../src/server/cloudops/provision-view";
import { cloudRenewalStatusLabel, cloudResourceStatusLabel } from "../src/lib/cloudops-labels";
import { setOvhTransportForTest } from "../src/server/cloudops/ovh-client";
import { assertOvhCloudChargeReady, cloudOpsHostingDomainTaken } from "../src/server/cloudops/sellable";

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

async function expectReject(run: () => Promise<unknown>, label: string) {
  try {
    await run();
  } catch {
    return;
  }
  throw new Error(label);
}

async function main() {
  const databaseUrl = process.env.DATABASE_URL ?? "";
  const localDb = databaseUrl.includes("localhost") || databaseUrl.includes("127.0.0.1");
  if (!localDb) {
    console.log("BATCH8_EXIT_REFUSE not a local database");
    return;
  }
  process.env.CLOUDOPS_LIVE_PROVISION = "0";
  process.env.CLOUDOPS_AUTO_PROVISION = "0";
  process.env.CLOUDOPS_REINSTALL = "0";

  const prices = {
    "KYN-CS-VPS2-1M": 454_000,
    "KYN-CS-VPS2-6M": 2_583_000,
    "KYN-CS-VPS2-1Y": 4_622_000,
  } as const;
  for (const [sku, price] of Object.entries(prices)) {
    const variant = await prisma.productVariant.findUnique({ where: { sku } });
    assert(variant?.active, `thiếu SKU ${sku}`);
    assert(variant.priceVnd === price, `giá ${sku} đã đổi`);
    assert(await cloudOpsSkuSellable(sku), `${sku} phải mở bán`);
  }

  await expectReject(
    () => assertCloudOpsCheckout({ sku: "KYN-CS-VPS2-1M", quantity: 1, osImage: "Windows" }),
    "OS ngoài danh sách phải bị từ chối",
  );
  await expectReject(
    () => assertCloudOpsCheckout({ sku: "KYN-CS-DEDICATED-1M", quantity: 1, osImage: "Ubuntu 24.04" }),
    "Dedicated chưa mở bán",
  );
  await expectReject(
    () => assertCloudOpsCheckout({ sku: "KYN-CS-VPS2-1M", quantity: 2, osImage: "Ubuntu 24.04" }),
    "số lượng phải là 1",
  );

  const stamp = Date.now();
  const email = `cloudops-b8-${stamp}@example.com`;
  const variant = await prisma.productVariant.findUniqueOrThrow({ where: { sku: "KYN-CS-VPS2-1M" } });
  const created = await createCheckoutOrder({
    variantId: variant.id,
    email,
    quantity: 1,
    osImage: "Ubuntu 24.04",
  });
  assert(created.order.totalVnd === 454_000, "giá checkout phải lấy từ máy chủ");
  const item = await prisma.orderItem.findFirstOrThrow({ where: { orderId: created.order.id } });
  assert(item.unitPriceVnd === 454_000, "đơn giá phải là giá SKU");
  assert(item.title.includes("Ubuntu 24.04"), "đơn phải ghi hệ điều hành đã chọn");

  await setCloudPlanMappingEnabled("KYN-CS-VPS2-1M", false);
  try {
    await expectReject(
      () =>
        createCheckoutOrder({
          variantId: variant.id,
          email,
          quantity: 1,
          osImage: "Ubuntu 24.04",
        }),
      "mapping tắt phải chặn checkout",
    );
  } finally {
    await setCloudPlanMappingEnabled("KYN-CS-VPS2-1M", true);
  }

  assert(
    cloudCustomerProvisionLabel({ orderStatus: "PENDING_PAYMENT", paid: false }) === "Chờ thanh toán",
    "nhãn chờ thanh toán",
  );
  assert(
    cloudCustomerProvisionLabel({ orderStatus: "PAID", paid: true, attemptStatus: "RUNNING" }) === "Đang cấp phát",
    "nhãn đang cấp phát",
  );
  assert(
    cloudCustomerProvisionLabel({ orderStatus: "PAID", paid: true, attemptStatus: "WAITING_MACHINE" }) === "Đang xác minh",
    "nhãn đang xác minh",
  );
  assert(
    cloudCustomerProvisionLabel({
      orderStatus: "COMPLETED",
      paid: true,
      hasService: true,
      hasDelivery: true,
      resourceReady: true,
    }) === "Đã sẵn sàng",
    "nhãn sẵn sàng",
  );
  assert(
    !cloudCustomerMayRevealAccess({ pilot: true, hasDelivery: true, resourceReady: false }),
    "không giao credential trước READY",
  );
  assert(cloudRenewalStatusLabel("UNKNOWN") === "Gia hạn cần đối soát", "nhãn gia hạn");
  assert(cloudResourceStatusLabel("MISSING") === "Không thấy trên nhà cung cấp", "nhãn tài nguyên");

  setOvhTransportForTest(async (input) => {
    const url = String(input);
    if (url.endsWith("/auth/time")) return new Response("1700000000");
    if (url.endsWith("/me/payment/method")) return new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
    return new Response("{}", { status: 500 });
  });
  try {
    await expectReject(() => assertOvhCloudChargeReady(), "thiếu phương thức thanh toán OVH phải bị chặn");
  } finally {
    setOvhTransportForTest(null);
  }

  const hosting = await prisma.productVariant.findFirst({
    where: { sku: { startsWith: "KYN-HOST-" }, active: true, product: { active: true } },
  });
  if (hosting) {
    const domain = `b8-${stamp}.example.com`;
    const held = await createCheckoutOrder({
      variantId: hosting.id,
      email: `cloudops-b8-host-${stamp}@example.com`,
      quantity: 1,
      domain,
    });
    assert(await cloudOpsHostingDomainTaken(domain), "tên miền hosting đang giữ phải được nhận ra");
    await expectReject(
      () =>
        createCheckoutOrder({
          variantId: hosting.id,
          email: `cloudops-b8-host-dup-${stamp}@example.com`,
          quantity: 1,
          domain,
        }),
      "tên miền hosting trùng phải bị từ chối",
    );
    await prisma.order.update({ where: { id: held.order.id }, data: { status: "CANCELLED" } });
    assert(!(await cloudOpsHostingDomainTaken(domain)), "đơn hosting đã hủy không được giữ tên miền");
  }

  const license = await prisma.productVariant.findFirst({
    where: { active: true, sku: { not: { startsWith: "KYN-" } }, salesMotion: "SELF_SERVE", fulfillmentStrategy: "MANUAL", product: { active: true } },
  });
  assert(license, "cần một SKU license để kiểm tra checkout hiện có");
  const licenseOrder = await createCheckoutOrder({
    variantId: license.id,
    email: `cloudops-b8-license-${stamp}@example.com`,
    quantity: 1,
  });
  assert(licenseOrder.order.totalVnd === license.priceVnd, "checkout license vẫn lấy giá máy chủ");

  console.log("BATCH8_EXIT_PASS");
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

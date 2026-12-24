/**
 * Exit: CloudOps Phase 3 resource ownership.
 * Run from web/: npx tsx --env-file=.env.local --env-file=.env scripts/cloudops-phase3-exit.ts
 */
import { prisma } from "../src/lib/db";
import { recordCloudOpsHandoff } from "../src/server/cloudops/handoff";
import {
  getCustomerCloudService,
  listCustomerCloudServices,
} from "../src/server/cloudops/access";
import { staffCanSeeAdminPath } from "../src/lib/staff-access";

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

async function main() {
  const databaseUrl = process.env.DATABASE_URL ?? "";
  const localDb =
    databaseUrl.includes("localhost") || databaseUrl.includes("127.0.0.1");
  if (!localDb) {
    console.log("PHASE3_EXIT_REFUSE not a local database");
    return;
  }

  assert(staffCanSeeAdminPath("CS", "/admin/cloudops"), "CS xem được CloudOps");
  assert(staffCanSeeAdminPath("FULFILLMENT", "/admin/cloudops"), "FULFILLMENT xem được CloudOps");
  console.log("PASS admin path");

  const stamp = Date.now();
  const userA = await prisma.user.create({
    data: {
      email: `cloudops-a-${stamp}@example.com`,
      passwordHash: "phase3-audit",
      role: "CUSTOMER",
    },
  });
  const userB = await prisma.user.create({
    data: {
      email: `cloudops-b-${stamp}@example.com`,
      passwordHash: "phase3-audit",
      role: "CUSTOMER",
    },
  });

  let variant = await prisma.productVariant.findFirst({
    where: { sku: "KYN-CS-VPS2-1M", active: true },
  });
  if (!variant) {
    const brand =
      (await prisma.brand.findFirst()) ??
      (await prisma.brand.create({ data: { name: "KEYON", slug: `keyon-${stamp}` } }));
    const product = await prisma.product.create({
      data: {
        brandId: brand.id,
        name: "VPS Linux",
        slug: `cloud-server-${stamp}`,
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
        priceVnd: 454_000,
        costVnd: 274_575,
      },
    });
  }

  const order = await prisma.order.create({
    data: {
      code: `KO-P3-${stamp}`,
      email: userA.email,
      userId: userA.id,
      status: "COMPLETED",
      totalVnd: 454_000,
      items: {
        create: {
          variantId: variant.id,
          quantity: 1,
          unitPriceVnd: 454_000,
          title: "VPS Linux — VPS Linux VPS-2 · 1 tháng — Debian 12",
        },
      },
    },
    include: { items: true },
  });
  const orderItemId = order.items[0]!.id;
  const record = {
    kind: "cloudops_vps" as const,
    serviceName: `vps-phase3-${stamp}.vps.ovh.ca`,
    ipv4: "203.0.113.30",
    os: "Debian 12",
    datacenter: "Mumbai",
    username: "debian",
    password: "phase3-secret",
    expiresOn: "2027-01-24",
    note: "",
  };

  const first = await recordCloudOpsHandoff({ orderItemId, record });
  const second = await recordCloudOpsHandoff({ orderItemId, record });
  assert(first && first === second, "ghi lại cùng dòng đơn không tạo service thứ hai");
  const count = await prisma.cloudService.count({ where: { orderItemId } });
  assert(count === 1, `cloud service count ${count}`);
  console.log("PASS one service per order item");

  const stored = await prisma.cloudService.findUnique({
    where: { id: first! },
    include: { resources: true },
  });
  const blob = JSON.stringify(stored);
  assert(!blob.includes("phase3-secret"), "mật khẩu không được lưu trên CloudService");
  assert(stored?.resources[0]?.ipv4 === "203.0.113.30", "IP được lưu");
  console.log("PASS resource stores IP without password");

  const seenByA = await getCustomerCloudService(
    { id: userA.id, email: userA.email },
    first!,
  );
  const seenByB = await getCustomerCloudService(
    { id: userB.id, email: userB.email },
    first!,
  );
  const listB = await listCustomerCloudServices({ id: userB.id, email: userB.email });
  assert(seenByA?.id === first, "khách A đọc được máy của mình");
  assert(seenByB === null, "khách B không đọc được máy của khách A");
  assert(!listB.some((row) => row.id === first), "danh sách khách B không có máy khách A");
  console.log("PASS ownership");
  console.log("CLOUDOPS_PHASE3_EXIT_PASS");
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

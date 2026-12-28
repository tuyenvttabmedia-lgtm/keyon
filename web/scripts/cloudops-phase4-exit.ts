/**
 * Exit: CloudOps Phase 4 read-only sync.
 * Run from web/: npx tsx --env-file=.env.local --env-file=.env scripts/cloudops-phase4-exit.ts
 */
import { readFileSync } from "fs";
import { prisma } from "../src/lib/db";
import { staffHasCapability } from "../src/lib/staff-access";
import { recordCloudOpsHandoff } from "../src/server/cloudops/handoff";
import {
  assertOvhReadPath,
  setOvhTransportForTest,
  signOvhRequest,
} from "../src/server/cloudops/ovh-client";
import { syncCloudOpsResources } from "../src/server/cloudops/sync";

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

async function main() {
  const databaseUrl = process.env.DATABASE_URL ?? "";
  const localDb =
    databaseUrl.includes("localhost") || databaseUrl.includes("127.0.0.1");
  if (!localDb) {
    console.log("PHASE4_EXIT_REFUSE not a local database");
    return;
  }

  assert(!staffHasCapability("CS", "fulfillment"), "CS không được đồng bộ");
  assert(staffHasCapability("FULFILLMENT", "fulfillment"), "FULFILLMENT được đồng bộ");
  console.log("PASS quyền đồng bộ");

  let rejected = false;
  try {
    assertOvhReadPath("/order/catalog/public/vps");
  } catch {
    rejected = true;
  }
  assert(rejected, "catalog path must be rejected");
  assertOvhReadPath("/vps/vps-test.example/serviceInfos");
  const signature = signOvhRequest({
    applicationSecret: "secret",
    consumerKey: "consumer",
    method: "GET",
    url: "https://ca.api.ovh.com/1.0/vps",
    body: "",
    timestamp: 1700000000,
  });
  assert(signature.startsWith("$1$") && signature.length === 43, "signature format");
  console.log("PASS client chỉ đọc");

  const paymentFiles = [
    "src/server/payment/money.ts",
    "src/app/api/webhooks/sepay/route.ts",
  ];
  for (const file of paymentFiles) {
    const text = readFileSync(file, "utf8");
    assert(!text.includes("ovh-client") && !text.includes("syncCloudOpsResources"), `${file} gọi OVH`);
  }
  console.log("PASS webhook không gọi OVH");

  process.env.OVH_APPLICATION_KEY = "phase4-ak";
  process.env.OVH_APPLICATION_SECRET = "phase4-as";
  process.env.OVH_CONSUMER_KEY = "phase4-ck";

  const stale = await prisma.cloudResource.findMany({
    where: { providerResourceId: { startsWith: "vps-phase4-" } },
    select: { cloudServiceId: true, cloudService: { select: { orderId: true, userId: true, orderItemId: true } } },
  });
  for (const row of stale) {
    await prisma.cloudResource.deleteMany({ where: { cloudServiceId: row.cloudServiceId } });
    await prisma.cloudService.deleteMany({ where: { id: row.cloudServiceId } });
    await prisma.orderItem.deleteMany({ where: { id: row.cloudService.orderItemId } });
    await prisma.order.deleteMany({ where: { id: row.cloudService.orderId } });
    if (row.cloudService.userId) {
      await prisma.user.deleteMany({ where: { id: row.cloudService.userId } });
    }
  }
  await prisma.user.deleteMany({ where: { email: { startsWith: "cloudops-p4-" } } });

  const stamp = Date.now();
  const user = await prisma.user.create({
    data: {
      email: `cloudops-p4-${stamp}@example.com`,
      passwordHash: "phase4-audit",
      role: "CUSTOMER",
    },
  });

  let variant = await prisma.productVariant.findFirst({
    where: { sku: "KYN-CS-VPS2-1M", active: true },
  });
  if (!variant) {
    const brand =
      (await prisma.brand.findFirst()) ??
      (await prisma.brand.create({ data: { name: "KEYON", slug: `keyon-p4-${stamp}` } }));
    const product = await prisma.product.create({
      data: {
        brandId: brand.id,
        name: "VPS Linux",
        slug: `cloud-server-p4-${stamp}`,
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
      code: `KO-P4-${stamp}`,
      email: user.email,
      userId: user.id,
      status: "COMPLETED",
      totalVnd: 454_000,
      items: {
        create: {
          variantId: variant.id,
          title: "VPS Linux VPS-2 · 1 tháng · Ubuntu 24.04",
          quantity: 1,
          unitPriceVnd: 454_000,
        },
      },
    },
    include: { items: true },
  });
  const orderItemId = order.items[0].id;
  const serviceName = `vps-phase4-${stamp}.example`;

  await recordCloudOpsHandoff({
    orderItemId,
    record: {
      kind: "cloudops_vps",
      serviceName,
      ipv4: "203.0.113.8",
      os: "Ubuntu 24.04",
      datacenter: "Mumbai",
      username: "root",
      password: "phase4-secret-password",
      expiresOn: "2027-01-31",
      note: "",
    },
  });

  const mode = { current: "ok" as "ok" | "timeout" | "missing" };
  setOvhTransportForTest(async (input) => {
    const url = String(input);
    if (url.endsWith("/auth/time")) return new Response("1700000000");
    if (url.endsWith("/me")) return jsonResponse({ nichandle: "hidden" });
    if (url.endsWith("/vps")) {
      return jsonResponse(mode.current === "missing" ? [] : [serviceName]);
    }
    if (mode.current === "timeout" && url.includes(`/vps/${serviceName}`)) {
      const error = new Error("timeout");
      error.name = "TimeoutError";
      throw error;
    }
    if (url.endsWith(`/vps/${serviceName}`)) {
      return jsonResponse({ state: "running", zone: "ynm", name: serviceName });
    }
    if (url.endsWith("/ips")) return jsonResponse(["203.0.113.10", "2001:db8::1"]);
    if (url.endsWith("/serviceInfos")) return jsonResponse({ expiration: "2027-06-01" });
    if (url.endsWith("/datacenter")) return jsonResponse({ name: "ynm", longName: "Mumbai" });
    if (url.endsWith("/images/current")) return jsonResponse({ name: "Ubuntu 24.04" });
    return jsonResponse({ error: "unexpected" }, 500);
  });

  const synced = await syncCloudOpsResources();
  const blob = JSON.stringify(synced);
  assert(!blob.includes("phase4-ak") && !blob.includes("phase4-as") && !blob.includes("phase4-ck"), "sync lộ khóa");
  assert(!blob.includes("phase4-secret-password"), "sync lộ mật khẩu");
  assert(synced.reachable && synced.synced === 1, "sync máy");

  const resource = await prisma.cloudResource.findFirst({
    where: { providerResourceId: serviceName },
    include: { cloudService: true },
  });
  assert(resource?.status === "SYNCED", "status SYNCED");
  assert(resource?.ipv4 === "203.0.113.10", "IPv4 đồng bộ");
  assert(resource?.providerState === "running", "trạng thái máy");
  assert(resource?.region === "YNM", "datacenter");
  assert(resource?.providerExpiresAt?.toISOString().startsWith("2027-06-01"), "hạn OVHcloud");
  assert(resource?.cloudService.expiresAt.toISOString().startsWith("2027-01-31"), "hạn KEYON giữ theo đơn đã bán");

  const stored = await prisma.cloudProviderCredential.findUnique({
    where: { providerAccountId: "cloudops-ovh-we" },
  });
  assert(stored, "credential đã lưu");
  assert(
    !stored.applicationKeyEnc.includes("phase4-ak") &&
      !stored.applicationSecretEnc.includes("phase4-as") &&
      !stored.consumerKeyEnc.includes("phase4-ck"),
    "credential còn plaintext",
  );
  console.log("PASS đồng bộ máy");

  mode.current = "timeout";
  const timed = await syncCloudOpsResources();
  const afterTimeout = await prisma.cloudResource.findFirst({
    where: { providerResourceId: serviceName },
  });
  assert(timed.unknown === synced.unknown + 1, "timeout đếm UNKNOWN");
  assert(afterTimeout?.status === "UNKNOWN", "timeout giữ UNKNOWN");
  assert(afterTimeout?.ipv4 === "203.0.113.10", "timeout giữ IP");
  console.log("PASS timeout UNKNOWN");

  mode.current = "missing";
  const gone = await syncCloudOpsResources();
  const afterMissing = await prisma.cloudResource.findFirst({
    where: { providerResourceId: serviceName },
  });
  assert(gone.missing >= 1, "missing đếm");
  assert(afterMissing?.status === "MISSING", "máy biến mất");
  console.log("PASS máy MISSING");

  setOvhTransportForTest(null);
  await prisma.cloudResource.deleteMany({ where: { cloudService: { orderItemId } } });
  await prisma.cloudService.deleteMany({ where: { orderItemId } });
  await prisma.orderItem.deleteMany({ where: { orderId: order.id } });
  await prisma.order.delete({ where: { id: order.id } });
  await prisma.user.delete({ where: { id: user.id } });

  console.log("CLOUDOPS_PHASE4_EXIT_PASS");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    setOvhTransportForTest(null);
    await prisma.$disconnect();
  });

/**
 * Focused Batch 07 checks: family model, mapping, multi-resource Public Cloud,
 * usage dedupe, ownership, and VPS workflow isolation.
 * Run from web/: npx tsx --env-file=.env.local --env-file=.env scripts/cloudops-batch7-exit.ts
 */
import { prisma } from "../src/lib/db";
import { recordCloudOpsHandoff } from "../src/server/cloudops/handoff";
import { getCustomerCloudService } from "../src/server/cloudops/access";
import { runCustomerCloudPower } from "../src/server/cloudops/power";
import { createCloudRenewalOrder } from "../src/server/cloudops/renewal";
import { setCloudPlanMappingEnabled } from "../src/server/cloudops/pricing";
import { cloudUsageMayChargeCustomer, importCloudUsageRecords } from "../src/server/cloudops/usage";
import { CLOUDOPS_CAPABILITIES } from "../src/server/cloudops/capabilities";
import { provisionPaidCloudOrder } from "../src/server/cloudops/provision";

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

async function main() {
  const databaseUrl = process.env.DATABASE_URL ?? "";
  const localDb = databaseUrl.includes("localhost") || databaseUrl.includes("127.0.0.1");
  if (!localDb) {
    console.log("BATCH7_EXIT_REFUSE not a local database");
    return;
  }

  process.env.CLOUDOPS_LIVE_PROVISION = "0";
  process.env.CLOUDOPS_AUTO_PROVISION = "0";
  process.env.CLOUDOPS_REINSTALL = "0";

  const stamp = Date.now();
  const userA = await prisma.user.create({
    data: { email: `cloudops-b7-a-${stamp}@example.com`, passwordHash: "batch7", role: "CUSTOMER" },
  });
  const userB = await prisma.user.create({
    data: { email: `cloudops-b7-b-${stamp}@example.com`, passwordHash: "batch7", role: "CUSTOMER" },
  });
  const vpsVariant = await prisma.productVariant.findFirst({ where: { sku: "KYN-CS-VPS2-1M", active: true } });
  if (!vpsVariant) throw new Error("thiếu SKU pilot local");
  const saleBefore = vpsVariant.priceVnd;

  const vpsOrder = await prisma.order.create({
    data: {
      code: `KO-B7-VPS-${stamp}`,
      email: userA.email,
      userId: userA.id,
      status: "COMPLETED",
      totalVnd: vpsVariant.priceVnd,
      items: {
        create: {
          variantId: vpsVariant.id,
          quantity: 1,
          unitPriceVnd: vpsVariant.priceVnd,
          title: "VPS Linux — VPS Linux VPS-2 · 1 tháng — Ubuntu 24.04",
        },
      },
    },
    include: { items: true },
  });
  const vpsServiceId = await recordCloudOpsHandoff({
    orderItemId: vpsOrder.items[0]!.id,
    record: {
      kind: "cloudops_vps",
      serviceName: `vps-batch7-${stamp}.example`,
      ipv4: "203.0.113.70",
      os: "Ubuntu 24.04",
      datacenter: "Mumbai",
      username: "ubuntu",
      password: "batch7-secret",
      expiresOn: "2027-01-31",
      note: "",
    },
  });
  assert(vpsServiceId, "không ghi được VPS");
  const vpsService = await prisma.cloudService.findUniqueOrThrow({
    where: { id: vpsServiceId },
    include: { resources: true },
  });
  assert(vpsService.family === "VPS", "VPS cũ không còn family VPS");
  assert(vpsService.resources[0]?.kind === "VPS", "tài nguyên VPS cũ không còn kind VPS");
  console.log("PASS VPS cũ vẫn thuộc family VPS");

  async function createFamilyService(input: {
    family: "DEDICATED" | "PUBLIC_CLOUD";
    sku: string;
    code: string;
  }) {
    const order = await prisma.order.create({
      data: {
        code: input.code,
        email: userA.email,
        userId: userA.id,
        status: "COMPLETED",
        totalVnd: 0,
        items: {
          create: {
            variantId: vpsVariant!.id,
            quantity: 1,
            unitPriceVnd: 0,
            title: input.sku,
          },
        },
      },
      include: { items: true },
    });
    return prisma.cloudService.create({
      data: {
        orderItemId: order.items[0]!.id,
        orderId: order.id,
        userId: userA.id,
        customerEmail: userA.email,
        sku: input.sku,
        family: input.family,
        planCode: input.family === "DEDICATED" ? "dedicated-unmapped" : "public-cloud-unmapped",
        osImage: "",
        datacenter: "UNSET",
        lifecyclePhase: input.family === "DEDICATED" ? "SETUP" : "PROJECT_PENDING",
        status: "ACTIVE",
        salePriceVnd: 0,
        costVnd: 0,
        startsAt: new Date(),
        expiresAt: new Date("2027-01-31T23:59:59.000Z"),
        projectRef: input.family === "PUBLIC_CLOUD" ? `project-${stamp}` : null,
      },
    });
  }

  const dedicated = await createFamilyService({
    family: "DEDICATED",
    sku: `KYN-CS-DED-TEST-${stamp}`,
    code: `KO-B7-DED-${stamp}`,
  });
  const dedicatedResource = await prisma.cloudResource.create({
    data: {
      cloudServiceId: dedicated.id,
      providerAccountId: "cloudops-ovh-we",
      providerResourceId: `ns-batch7-${stamp}.example`,
      kind: "DEDICATED_SERVER",
      ipv4: "",
      region: "UNSET",
      osImage: "",
      dedicatedSpec: {
        create: {
          availabilityStatus: "UNKNOWN",
          installationStatus: "PENDING",
        },
      },
    },
  });
  assert(dedicatedResource.kind === "DEDICATED_SERVER", "không ghi được máy chủ riêng");

  const projectService = await createFamilyService({
    family: "PUBLIC_CLOUD",
    sku: `KYN-CS-PC-TEST-${stamp}`,
    code: `KO-B7-PC-${stamp}`,
  });
  const project = await prisma.cloudResource.create({
    data: {
      cloudServiceId: projectService.id,
      providerAccountId: "cloudops-ovh-we",
      providerResourceId: `project-${stamp}`,
      kind: "PROJECT",
      ipv4: "",
      region: "UNSET",
      osImage: "",
      providerProjectId: `project-${stamp}`,
    },
  });
  for (const kind of ["INSTANCE", "VOLUME", "NETWORK", "PUBLIC_IP"] as const) {
    await prisma.cloudResource.create({
      data: {
        cloudServiceId: projectService.id,
        providerAccountId: "cloudops-ovh-we",
        providerResourceId: `${kind.toLowerCase()}-${stamp}`,
        kind,
        parentResourceId: project.id,
        providerProjectId: project.providerResourceId,
        ipv4: kind === "PUBLIC_IP" ? "203.0.113.71" : "",
        region: "UNSET",
        osImage: "",
      },
    });
  }
  const children = await prisma.cloudResource.count({
    where: { cloudServiceId: projectService.id, parentResourceId: project.id },
  });
  assert(children === 4, "Public Cloud không gắn nhiều tài nguyên vào một dịch vụ");
  console.log("PASS quan hệ Dedicated và Public Cloud nhiều tài nguyên");

  const actorA = { id: userA.id, email: userA.email };
  const actorB = { id: userB.id, email: userB.email };
  assert(await getCustomerCloudService(actorA, dedicated.id), "chủ sở hữu không đọc được Dedicated");
  assert((await getCustomerCloudService(actorB, dedicated.id)) == null, "khách B đọc được Dedicated của khách A");
  assert((await getCustomerCloudService(actorB, projectService.id)) == null, "khách B đọc được Public Cloud của khách A");
  console.log("PASS ownership");

  const dedicatedPower = await runCustomerCloudPower({
    actor: actorA,
    serviceId: dedicated.id,
    action: "stop",
  });
  assert(!dedicatedPower.ok && dedicatedPower.status === 409, "Dedicated bị đưa vào workflow power VPS");
  let dedicatedProvisionBlocked = false;
  try {
    await provisionPaidCloudOrder(dedicated.orderItemId);
  } catch {
    dedicatedProvisionBlocked = true;
  }
  assert(dedicatedProvisionBlocked, "Dedicated bị đưa vào provisioner VPS");
  let dedicatedRenewBlocked = false;
  try {
    await createCloudRenewalOrder({ actor: actorA, serviceId: dedicated.id, sku: "KYN-CS-VPS2-1M" });
  } catch {
    dedicatedRenewBlocked = true;
  }
  assert(dedicatedRenewBlocked, "Dedicated bị đưa vào gia hạn VPS");
  console.log("PASS Dedicated không dùng workflow VPS");

  const mapping = await prisma.cloudPlanMapping.findUnique({ where: { sku: "KYN-CS-VPS2-1M" } });
  assert(mapping?.family === "VPS" && mapping.enabled, "mapping VPS bị đổi family hoặc bị tắt");
  await setCloudPlanMappingEnabled("KYN-CS-VPS2-1M", false);
  const disabled = await prisma.cloudPlanMapping.findUniqueOrThrow({ where: { sku: "KYN-CS-VPS2-1M" } });
  assert(!disabled.enabled, "không tắt được mapping");
  await setCloudPlanMappingEnabled("KYN-CS-VPS2-1M", true);
  const saleAfter = await prisma.productVariant.findUniqueOrThrow({ where: { id: vpsVariant.id } });
  assert(saleAfter.priceVnd === saleBefore, "giá bán VPS bị đổi");
  console.log("PASS mapping family và giá bán VPS giữ nguyên");

  const usageRow = {
    cloudServiceId: projectService.id,
    cloudResourceId: project.id,
    source: "PROVIDER_IMPORT",
    providerResourceId: project.providerResourceId,
    meter: "COMPUTE" as const,
    quantity: 2,
    unit: "hour",
    periodStart: new Date("2026-12-01T00:00:00.000Z"),
    periodEnd: new Date("2026-12-02T00:00:00.000Z"),
    unitCostCents: null,
    currency: "USD",
  };
  const firstImport = await importCloudUsageRecords([usageRow]);
  const secondImport = await importCloudUsageRecords([{ ...usageRow, quantity: 9 }]);
  const stored = await prisma.cloudUsageRecord.findMany({ where: { cloudServiceId: projectService.id } });
  assert(firstImport.inserted === 1 && secondImport.inserted === 0, "usage bị import trùng");
  assert(stored.length === 1 && stored[0]?.quantity.toString() === "2", "usage cũ bị ghi đè");
  const mockImport = await importCloudUsageRecords([{ ...usageRow, source: "MOCK", periodStart: new Date("2026-12-03T00:00:00.000Z"), periodEnd: new Date("2026-12-04T00:00:00.000Z") }]);
  assert(mockImport.inserted === 0, "usage mock vẫn được ghi");
  assert(!cloudUsageMayChargeCustomer(), "usage đang được phép thu tiền khách");
  console.log("PASS usage dedupe, không ghi đè, không thu tiền");

  assert(
    CLOUDOPS_CAPABILITIES.some((row) => row.family === "DEDICATED" && row.id === "order" && row.status === "IMPLEMENTED"),
    "Dedicated chưa có luồng đặt máy",
  );
  assert(
    CLOUDOPS_CAPABILITIES.some((row) => row.family === "PUBLIC_CLOUD" && row.id === "usage" && row.status === "BLOCKED_EXTERNAL"),
    "usage live bị đánh dấu đã sẵn sàng",
  );
  assert(
    !CLOUDOPS_CAPABILITIES.some((row) => row.family === "PUBLIC_CLOUD" && row.status === "IMPLEMENTED" && row.id !== "model"),
    "Public Cloud bị đánh dấu đã triển khai live",
  );
  console.log("PASS capability không tuyên bố live Dedicated hoặc Public Cloud");
  console.log("CLOUDOPS_BATCH7_EXIT_PASS");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

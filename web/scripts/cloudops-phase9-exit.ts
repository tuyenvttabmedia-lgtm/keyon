/**
 * Exit: CloudOps Phase 9 console, snapshot, backup ownership.
 * Run from web/: npx tsx --env-file=.env.local --env-file=.env scripts/cloudops-phase9-exit.ts
 */
import { readFileSync } from "fs";
import { prisma } from "../src/lib/db";
import { setOvhTransportForTest } from "../src/server/cloudops/ovh-client";
import { recordCloudOpsHandoff } from "../src/server/cloudops/handoff";
import {
  openCustomerCloudConsole,
  readCustomerCloudRecovery,
  restoreCustomerCloudBackup,
  runCustomerCloudSnapshot,
  safeConsoleUrl,
} from "../src/server/cloudops/recovery";

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(body == null ? "" : JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

async function main() {
  process.env.CLOUDOPS_LIVE_LIFECYCLE = "1";
  const databaseUrl = process.env.DATABASE_URL ?? "";
  const localDb = databaseUrl.includes("localhost") || databaseUrl.includes("127.0.0.1");
  if (!localDb) {
    console.log("PHASE9_EXIT_REFUSE not a local database");
    return;
  }

  for (const file of [
    "src/server/payment/money.ts",
    "src/app/api/webhooks/sepay/route.ts",
    "src/server/fulfillment/engine.ts",
  ]) {
    const text = readFileSync(file, "utf8");
    assert(
      !text.includes("openCustomerCloudConsole") &&
        !text.includes("runCustomerCloudSnapshot") &&
        !text.includes("restoreCustomerCloudBackup"),
      `${file} gọi console hoặc sao lưu`,
    );
  }
  const catalog = readFileSync("src/lib/cloudops-pilot.ts", "utf8");
  assert(!catalog.includes("dedicated") && !catalog.includes("public-cloud"), "pilot đã mở Dedicated hoặc Public Cloud");
  assert(safeConsoleUrl("https://evil.example/console") === "", "URL console ngoài miền vẫn được nhận");
  assert(safeConsoleUrl("http://kvm.ovh.net/console") === "", "URL console HTTP vẫn được nhận");
  assert(
    safeConsoleUrl("https://kvm.ovh.net/console") === "https://kvm.ovh.net/console",
    "URL console OVHcloud bị loại",
  );
  console.log("PASS webhook không gọi console và URL console bị lọc");

  process.env.OVH_APPLICATION_KEY = "phase9-ak";
  process.env.OVH_APPLICATION_SECRET = "phase9-as";
  process.env.OVH_CONSUMER_KEY = "phase9-ck";

  const stamp = Date.now();
  const userA = await prisma.user.create({
    data: { email: `cloudops-p9-a-${stamp}@example.com`, passwordHash: "phase9", role: "CUSTOMER" },
  });
  const userB = await prisma.user.create({
    data: { email: `cloudops-p9-b-${stamp}@example.com`, passwordHash: "phase9", role: "CUSTOMER" },
  });
  const variant = await prisma.productVariant.findFirst({ where: { sku: "KYN-CS-VPS2-1M", active: true } });
  if (!variant) throw new Error("thiếu SKU pilot local");

  const order = await prisma.order.create({
    data: {
      code: `KO-P9-${stamp}`,
      email: userA.email,
      userId: userA.id,
      status: "COMPLETED",
      totalVnd: variant.priceVnd,
      items: {
        create: {
          variantId: variant.id,
          quantity: 1,
          unitPriceVnd: variant.priceVnd,
          title: "VPS Linux — VPS Linux VPS-2 · 1 tháng — Ubuntu 24.04",
        },
      },
    },
    include: { items: true },
  });
  const serviceName = `vps-phase9-${stamp}.example`;
  const cloudServiceId = await recordCloudOpsHandoff({
    orderItemId: order.items[0]!.id,
    record: {
      kind: "cloudops_vps",
      serviceName,
      ipv4: "203.0.113.90",
      os: "Ubuntu 24.04",
      datacenter: "Mumbai",
      username: "ubuntu",
      password: "phase9-secret",
      expiresOn: "2027-01-31",
      note: "",
    },
  });
  assert(cloudServiceId, "không ghi được máy");

  const calls: string[] = [];
  let snapshot: { creationDate: string; description: string; id: string } | null = null;
  let consoleUrl = "https://kvm.ovh.net/vps-phase9";
  setOvhTransportForTest(async (input, init) => {
    const url = String(input);
    const method = (init?.method ?? "GET").toUpperCase();
    calls.push(`${method} ${url}`);
    if (url.endsWith("/auth/time")) return new Response("1700000000");
    if (method === "GET" && url.endsWith(`/vps/${serviceName}`)) {
      return jsonResponse({ state: "running", name: serviceName });
    }
    if (method === "GET" && url.endsWith(`/vps/${serviceName}/snapshot`)) {
      return snapshot ? jsonResponse(snapshot) : jsonResponse({ message: "not found" }, 404);
    }
    if (method === "GET" && url.endsWith(`/vps/${serviceName}/automatedBackup`)) {
      return jsonResponse({ state: "enabled", rotation: 7, schedule: "02:00:00" });
    }
    if (method === "GET" && url.includes(`/vps/${serviceName}/automatedBackup/restorePoints`)) {
      return jsonResponse(["2026-12-24T02:00:00Z"]);
    }
    if (method === "POST" && url.endsWith(`/vps/${serviceName}/getConsoleUrl`)) {
      return jsonResponse(consoleUrl);
    }
    if (method === "POST" && url.endsWith(`/vps/${serviceName}/createSnapshot`)) {
      snapshot = { creationDate: "2026-12-25T00:00:00Z", description: "KEYON", id: "snap-1" };
      return jsonResponse({ id: 1, state: "todo", type: "createSnapshot" });
    }
    if (method === "POST" && url.endsWith(`/vps/${serviceName}/snapshot/revert`)) {
      return jsonResponse({ id: 2, state: "todo", type: "revertSnapshot" });
    }
    if (method === "DELETE" && url.endsWith(`/vps/${serviceName}/snapshot`)) {
      snapshot = null;
      return jsonResponse({ id: 3, state: "todo", type: "deleteSnapshot" });
    }
    if (method === "GET" && url.includes(`/vps/${serviceName}/tasks/`)) {
      return jsonResponse({ id: Number(url.split("/").pop()), state: "done" });
    }
    if (method === "POST" && url.endsWith(`/vps/${serviceName}/automatedBackup/restore`)) {
      return jsonResponse({ id: 4, state: "todo", type: "restoreVps" });
    }
    return jsonResponse({ error: "unexpected", url, method }, 500);
  });

  const actorA = { id: userA.id, email: userA.email };
  const actorB = { id: userB.id, email: userB.email };
  const beforeB = calls.length;
  const blockedConsole = await openCustomerCloudConsole(actorB, cloudServiceId);
  const blockedSnapshot = await runCustomerCloudSnapshot({
    actor: actorB,
    serviceId: cloudServiceId,
    action: "create",
    confirm: false,
  });
  const blockedRestore = await restoreCustomerCloudBackup({
    actor: actorB,
    serviceId: cloudServiceId,
    restorePoint: "2026-12-24T02:00:00Z",
    confirm: true,
  });
  assert(!blockedConsole.ok && blockedConsole.status === 404, "khách B mở được console máy khách A");
  assert(!blockedSnapshot.ok && blockedSnapshot.status === 404, "khách B tạo được ảnh chụp máy khách A");
  assert(!blockedRestore.ok && blockedRestore.status === 404, "khách B khôi phục được máy khách A");
  assert(calls.length === beforeB, "khách B làm hệ thống gọi OVHcloud");
  console.log("PASS khách B không thao tác máy khách A");

  const view = await readCustomerCloudRecovery(actorA, cloudServiceId);
  assert(view.readable && view.backupState === "enabled", "không đọc được sao lưu");
  assert(view.restorePoints[0] === "2026-12-24T02:00:00Z", "không đọc được điểm sao lưu");
  assert(view.snapshot == null, "máy mới đã có ảnh chụp");

  const opened = await openCustomerCloudConsole(actorA, cloudServiceId);
  assert(opened.ok && opened.url === consoleUrl, "không mở được console");
  consoleUrl = "https://evil.example/steal";
  const rejected = await openCustomerCloudConsole(actorA, cloudServiceId);
  assert(!rejected.ok, "URL console lạ vẫn được trả về");
  console.log("PASS console chỉ trả URL OVHcloud");

  const created = await runCustomerCloudSnapshot({
    actor: actorA,
    serviceId: cloudServiceId,
    action: "create",
    confirm: true,
  });
  assert(created.ok, "không tạo được ảnh chụp");
  const createdAgain = await runCustomerCloudSnapshot({
    actor: actorA,
    serviceId: cloudServiceId,
    action: "create",
    confirm: true,
  });
  assert(!createdAgain.ok, "tạo ảnh chụp lần hai khi ảnh cũ còn");
  const createPosts = calls.filter((call) => call.startsWith("POST ") && call.includes("/createSnapshot")).length;
  assert(createPosts === 1, "tạo ảnh chụp gọi OVHcloud nhiều hơn một lần");

  const revertDenied = await runCustomerCloudSnapshot({
    actor: actorA,
    serviceId: cloudServiceId,
    action: "revert",
    confirm: false,
  });
  assert(!revertDenied.ok && revertDenied.status === 400, "khôi phục ảnh chụp khi chưa xác nhận");
  const revertPostsBefore = calls.filter((call) => call.includes("/snapshot/revert")).length;
  assert(revertPostsBefore === 0, "chưa xác nhận đã gọi khôi phục ảnh chụp");
  const reverted = await runCustomerCloudSnapshot({
    actor: actorA,
    serviceId: cloudServiceId,
    action: "revert",
    confirm: true,
  });
  assert(reverted.ok, "không khôi phục được ảnh chụp");
  console.log("PASS ảnh chụp tạo một lần và khôi phục cần xác nhận");

  const restoreDenied = await restoreCustomerCloudBackup({
    actor: actorA,
    serviceId: cloudServiceId,
    restorePoint: "2026-12-24T02:00:00Z",
    confirm: false,
  });
  assert(!restoreDenied.ok && restoreDenied.status === 400, "khôi phục sao lưu khi chưa xác nhận");
  const restorePostsBefore = calls.filter((call) => call.includes("/automatedBackup/restore") && call.startsWith("POST ")).length;
  assert(restorePostsBefore === 0, "chưa xác nhận đã gọi khôi phục sao lưu");
  const unknownPoint = await restoreCustomerCloudBackup({
    actor: actorA,
    serviceId: cloudServiceId,
    restorePoint: "2020-01-01T00:00:00Z",
    confirm: true,
  });
  assert(!unknownPoint.ok, "khôi phục điểm sao lưu không có trên máy");
  const restored = await restoreCustomerCloudBackup({
    actor: actorA,
    serviceId: cloudServiceId,
    restorePoint: "2026-12-24T02:00:00Z",
    confirm: true,
  });
  assert(restored.ok, "không khôi phục được sao lưu");
  const restoreBody = calls.filter((call) => call.startsWith("POST ") && call.includes("/automatedBackup/restore"));
  assert(restoreBody.length === 1, "khôi phục sao lưu gọi OVHcloud nhiều hơn một lần");
  console.log("PASS sao lưu chỉ khôi phục điểm đã liệt kê");

  await prisma.cloudService.update({
    where: { id: cloudServiceId },
    data: { status: "EXPIRED", expiresAt: new Date(Date.now() - 60_000) },
  });
  const expiredConsole = await openCustomerCloudConsole(actorA, cloudServiceId);
  const expiredRestore = await restoreCustomerCloudBackup({
    actor: actorA,
    serviceId: cloudServiceId,
    restorePoint: "2026-12-24T02:00:00Z",
    confirm: true,
  });
  assert(!expiredConsole.ok && expiredConsole.status === 409, "máy hết hạn vẫn mở console");
  assert(!expiredRestore.ok && expiredRestore.status === 409, "máy hết hạn vẫn khôi phục sao lưu");
  console.log("PASS máy hết hạn không mở console và không khôi phục");

  setOvhTransportForTest(null);
  console.log("CLOUDOPS_PHASE9_EXIT_PASS");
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

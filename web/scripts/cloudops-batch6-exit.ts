/**
 * Focused Batch 06 checks: power, lock, snapshot, backup, restore safety,
 * reinstall flag, ownership, UNKNOWN reconcile, resource sync, secret exposure.
 * Run from web/: npx tsx --env-file=.env.local --env-file=.env scripts/cloudops-batch6-exit.ts
 */
import { readFileSync } from "fs";
import { prisma } from "../src/lib/db";
import { setOvhTransportForTest } from "../src/server/cloudops/ovh-client";
import { recordCloudOpsHandoff } from "../src/server/cloudops/handoff";
import { runCustomerCloudPower } from "../src/server/cloudops/power";
import {
  openCustomerCloudConsole,
  readCustomerCloudRecovery,
  restoreCustomerCloudBackup,
  runCustomerCloudSnapshot,
} from "../src/server/cloudops/recovery";
import { requestCustomerCloudReinstall } from "../src/server/cloudops/reinstall";
import { reconcileAdminCloudOperation } from "../src/server/cloudops/admin-reconcile";
import { syncCloudOpsResources } from "../src/server/cloudops/sync";
import { cloudOpsReinstallEnabled } from "../src/server/cloudops/gates";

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
  const databaseUrl = process.env.DATABASE_URL ?? "";
  const localDb = databaseUrl.includes("localhost") || databaseUrl.includes("127.0.0.1");
  if (!localDb) {
    console.log("BATCH6_EXIT_REFUSE not a local database");
    return;
  }

  process.env.CLOUDOPS_LIVE_PROVISION = "0";
  process.env.CLOUDOPS_LIVE_LIFECYCLE = "1";
  process.env.CLOUDOPS_AUTO_PROVISION = "0";
  process.env.CLOUDOPS_REINSTALL = "0";
  assert(!cloudOpsReinstallEnabled(), "cờ cài lại không tắt mặc định");

  for (const file of [
    "src/server/payment/money.ts",
    "src/app/api/webhooks/sepay/route.ts",
    "src/server/fulfillment/engine.ts",
    "src/server/cloudops/reinstall.ts",
    "src/server/cloudops/ovh-client.ts",
  ]) {
    const text = readFileSync(file, "utf8");
    if (file.endsWith("reinstall.ts") || file.endsWith("ovh-client.ts")) {
      assert(!text.includes("/reinstall"), `${file} gọi lệnh cài lại`);
    } else {
      assert(!text.includes("runCustomerCloudPower") && !text.includes("ovhPowerCall"), `${file} gọi điều khiển máy`);
    }
  }

  process.env.OVH_APPLICATION_KEY = process.env.OVH_APPLICATION_KEY || "batch6-ak";
  process.env.OVH_APPLICATION_SECRET = process.env.OVH_APPLICATION_SECRET || "batch6-as";
  process.env.OVH_CONSUMER_KEY = process.env.OVH_CONSUMER_KEY || "batch6-ck";

  const stamp = Date.now();
  const userA = await prisma.user.create({
    data: { email: `cloudops-b6-a-${stamp}@example.com`, passwordHash: "batch6", role: "CUSTOMER" },
  });
  const userB = await prisma.user.create({
    data: { email: `cloudops-b6-b-${stamp}@example.com`, passwordHash: "batch6", role: "CUSTOMER" },
  });
  const variant = await prisma.productVariant.findFirst({ where: { sku: "KYN-CS-VPS2-1M", active: true } });
  if (!variant) throw new Error("thiếu SKU pilot local");
  const saleBefore = variant.priceVnd;

  const order = await prisma.order.create({
    data: {
      code: `KO-B6-${stamp}`,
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
  const serviceName = `vps-batch6-${stamp}.example`;
  const cloudServiceId = await recordCloudOpsHandoff({
    orderItemId: order.items[0]!.id,
    record: {
      kind: "cloudops_vps",
      serviceName,
      ipv4: "203.0.113.60",
      os: "Ubuntu 24.04",
      datacenter: "Mumbai",
      username: "ubuntu",
      password: "batch6-secret",
      expiresOn: "2027-01-31",
      note: "",
    },
  });
  assert(cloudServiceId, "không ghi được máy");

  const actorA = { id: userA.id, email: userA.email };
  const actorB = { id: userB.id, email: userB.email };
  let state = "running";
  let snapshot: { creationDate: string; description: string; id: string } | null = null;
  let listed = true;
  let providerOs = "Ubuntu 24.04";
  const calls: string[] = [];
  let timeoutNextPower = false;
  let timeoutNextRestore = false;
  let restoreTaskState = "doing";

  setOvhTransportForTest(async (input, init) => {
    const url = String(input);
    const method = (init?.method ?? "GET").toUpperCase();
    calls.push(`${method} ${url}`);
    if (url.endsWith("/auth/time")) return new Response("1700000000");
    if (method === "GET" && url.endsWith("/me")) return jsonResponse({ nichandle: "hidden" });
    if (method === "GET" && url.endsWith("/vps")) return jsonResponse(listed ? [serviceName] : []);
    if (method === "GET" && url.endsWith(`/vps/${serviceName}`)) {
      return jsonResponse({ state, name: serviceName, displayName: serviceName });
    }
    if (method === "GET" && url.endsWith(`/vps/${serviceName}/ips`)) {
      return jsonResponse(["203.0.113.60", "2001:db8::60"]);
    }
    if (method === "GET" && url.endsWith(`/vps/${serviceName}/serviceInfos`)) {
      return jsonResponse({ expiration: "2027-01-31" });
    }
    if (method === "GET" && url.endsWith(`/vps/${serviceName}/datacenter`)) {
      return jsonResponse({ name: "ynm" });
    }
    if (method === "GET" && url.endsWith(`/vps/${serviceName}/images/current`)) {
      return jsonResponse({ name: providerOs });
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
    if (method === "POST" && url.endsWith(`/vps/${serviceName}/stop`)) {
      if (timeoutNextPower) {
        timeoutNextPower = false;
        const error = new Error("timeout");
        error.name = "TimeoutError";
        throw error;
      }
      state = "stopped";
      return new Response("");
    }
    if (method === "POST" && url.endsWith(`/vps/${serviceName}/start`)) {
      state = "running";
      return new Response("");
    }
    if (method === "POST" && url.endsWith(`/vps/${serviceName}/reboot`)) {
      state = "running";
      return new Response("");
    }
    if (method === "POST" && url.endsWith(`/vps/${serviceName}/getConsoleUrl`)) {
      return jsonResponse("https://kvm.ovh.net/batch6-console");
    }
    if (method === "POST" && url.endsWith(`/vps/${serviceName}/createSnapshot`)) {
      snapshot = { creationDate: "2026-12-25T04:00:00Z", description: "KEYON", id: "snap-b6" };
      return jsonResponse({ id: 1, state: "todo" });
    }
    if (method === "DELETE" && url.endsWith(`/vps/${serviceName}/snapshot`)) {
      snapshot = null;
      return jsonResponse({ id: 2, state: "todo" });
    }
    if (method === "POST" && url.endsWith(`/vps/${serviceName}/snapshot/revert`)) {
      return jsonResponse({ id: 3, state: "todo" });
    }
    if (method === "GET" && url.endsWith(`/vps/${serviceName}/tasks/4`)) {
      return jsonResponse({ id: 4, state: restoreTaskState });
    }
    if (method === "POST" && url.endsWith(`/vps/${serviceName}/automatedBackup/restore`)) {
      if (timeoutNextRestore) {
        timeoutNextRestore = false;
        const error = new Error("timeout");
        error.name = "TimeoutError";
        throw error;
      }
      return jsonResponse({ id: 4, state: "todo" });
    }
    return jsonResponse({ error: "unexpected", url, method }, 500);
  });

  const beforeOwner = calls.length;
  const deniedPower = await runCustomerCloudPower({ actor: actorB, serviceId: cloudServiceId, action: "stop" });
  const deniedSnapshot = await runCustomerCloudSnapshot({
    actor: actorB,
    serviceId: cloudServiceId,
    action: "create",
    confirm: true,
  });
  const deniedReinstall = await requestCustomerCloudReinstall({
    actor: actorB,
    serviceId: cloudServiceId,
    confirm: true,
    confirmAgain: true,
  });
  assert(!deniedPower.ok && deniedPower.status === 404, "khách B dừng được máy khách A");
  assert(!deniedSnapshot.ok && deniedSnapshot.status === 404, "khách B tạo ảnh chụp máy khách A");
  assert(!deniedReinstall.ok && deniedReinstall.status === 404, "khách B gọi cài lại máy khách A");
  assert(calls.length === beforeOwner, "khách B làm hệ thống gọi OVHcloud");
  console.log("PASS ownership");

  const startWhileRunning = await runCustomerCloudPower({
    actor: actorA,
    serviceId: cloudServiceId,
    action: "start",
  });
  assert(startWhileRunning.ok, "bật máy đang chạy bị coi là lỗi");
  assert(!calls.some((call) => call.includes("/start")), "bật máy đang chạy vẫn gửi lệnh");
  console.log("PASS power không gửi lệnh không hợp lệ");

  const [firstStop, secondStop] = await Promise.all([
    runCustomerCloudPower({ actor: actorA, serviceId: cloudServiceId, action: "stop", idempotencyKey: "stop-once-1" }),
    runCustomerCloudPower({ actor: actorA, serviceId: cloudServiceId, action: "stop", idempotencyKey: "stop-once-2" }),
  ]);
  const stopPosts = calls.filter((call) => call.startsWith("POST ") && call.includes("/stop")).length;
  assert(stopPosts === 1, "hai lệnh tắt đồng thời gửi nhiều hơn một lần");
  assert(firstStop.ok || secondStop.ok, "không lệnh tắt nào thành công");
  assert(state === "stopped", "máy chưa dừng sau lệnh tắt");
  console.log("PASS khóa thao tác đồng thời");

  const started = await runCustomerCloudPower({
    actor: actorA,
    serviceId: cloudServiceId,
    action: "start",
    idempotencyKey: "start-once",
  });
  assert(started.ok && String(state) === "running", "không bật lại được máy");
  const startAgain = await runCustomerCloudPower({
    actor: actorA,
    serviceId: cloudServiceId,
    action: "start",
    idempotencyKey: "start-once",
  });
  assert(startAgain.ok, "gửi lại cùng mã bật máy bị từ chối");
  assert(calls.filter((call) => call.startsWith("POST ") && call.includes("/start")).length === 1, "cùng mã bật máy gọi lại nhà cung cấp");
  console.log("PASS power start và idempotency");

  timeoutNextPower = true;
  const timedOut = await runCustomerCloudPower({
    actor: actorA,
    serviceId: cloudServiceId,
    action: "stop",
    idempotencyKey: "stop-timeout",
  });
  assert(!timedOut.ok && timedOut.status === 409, "timeout tắt máy không chuyển chưa xác định");
  const unknownStop = await prisma.cloudOperation.findFirst({
    where: { cloudServiceId, type: "STOP", status: "UNKNOWN" },
    orderBy: { createdAt: "desc" },
  });
  assert(unknownStop, "không ghi operation UNKNOWN");
  const stopAfterTimeout = calls.filter((call) => call.startsWith("POST ") && call.includes("/stop")).length;
  const retryUnknown = await runCustomerCloudPower({
    actor: actorA,
    serviceId: cloudServiceId,
    action: "stop",
  });
  assert(!retryUnknown.ok, "timeout rồi gửi lại lệnh tắt");
  assert(
    calls.filter((call) => call.startsWith("POST ") && call.includes("/stop")).length === stopAfterTimeout,
    "timeout rồi vẫn gọi lại lệnh tắt",
  );
  state = "stopped";
  const reconciled = await reconcileAdminCloudOperation(unknownStop.id);
  assert(reconciled.status === "SUCCEEDED", "đối soát timeout không thấy máy đã dừng");
  const startedAfter = await runCustomerCloudPower({ actor: actorA, serviceId: cloudServiceId, action: "start" });
  assert(startedAfter.ok, "sau đối soát không bật lại được máy");
  console.log("PASS timeout UNKNOWN và đối soát trước khi gửi lại");

  const createDenied = await runCustomerCloudSnapshot({
    actor: actorA,
    serviceId: cloudServiceId,
    action: "create",
    confirm: false,
  });
  assert(!createDenied.ok && createDenied.status === 400, "tạo ảnh chụp khi chưa xác nhận");
  const created = await runCustomerCloudSnapshot({
    actor: actorA,
    serviceId: cloudServiceId,
    action: "create",
    confirm: true,
    idempotencyKey: "snap-create-1",
  });
  assert(created.ok && snapshot, "không tạo được ảnh chụp");
  const createdReplay = await runCustomerCloudSnapshot({
    actor: actorA,
    serviceId: cloudServiceId,
    action: "create",
    confirm: true,
    idempotencyKey: "snap-create-1",
  });
  assert(createdReplay.ok, "gửi lại cùng mã tạo ảnh chụp bị lỗi");
  assert(calls.filter((call) => call.includes("/createSnapshot")).length === 1, "tạo ảnh chụp gọi nhà cung cấp nhiều lần");
  const deleted = await runCustomerCloudSnapshot({
    actor: actorA,
    serviceId: cloudServiceId,
    action: "delete",
    confirm: true,
  });
  assert(deleted.ok && snapshot == null, "không xóa được ảnh chụp");
  const snapshotHistory = await prisma.cloudOperation.count({
    where: { cloudServiceId, type: { in: ["SNAPSHOT_CREATE", "SNAPSHOT_DELETE"] } },
  });
  assert(snapshotHistory >= 2, "xóa ảnh chụp làm mất lịch sử thao tác");
  console.log("PASS snapshot tạo, xóa và giữ lịch sử");

  const recovery = await readCustomerCloudRecovery(actorA, cloudServiceId);
  assert(recovery.readable && recovery.backupState === "enabled", "không đọc được sao lưu");
  assert(recovery.backupRetention === "7 ngày", "không đọc được thời gian giữ sao lưu");
  const restoreDenied = await restoreCustomerCloudBackup({
    actor: actorA,
    serviceId: cloudServiceId,
    restorePoint: "2026-12-24T02:00:00Z",
    confirm: false,
  });
  assert(!restoreDenied.ok && restoreDenied.status === 400, "khôi phục sao lưu khi chưa xác nhận");
  const restored = await restoreCustomerCloudBackup({
    actor: actorA,
    serviceId: cloudServiceId,
    restorePoint: "2026-12-24T02:00:00Z",
    confirm: true,
  });
  assert(restored.ok, "không gửi được lệnh khôi phục sao lưu");
  const restoreOp = await prisma.cloudOperation.findFirst({
    where: { cloudServiceId, type: "BACKUP_RESTORE" },
    orderBy: { createdAt: "desc" },
  });
  assert(restoreOp && restoreOp.status === "RUNNING", "khôi phục sao lưu báo xong trước khi đối soát");
  const blockedDuringRestore = await runCustomerCloudPower({
    actor: actorA,
    serviceId: cloudServiceId,
    action: "reboot",
  });
  assert(!blockedDuringRestore.ok, "reboot chạy khi đang khôi phục");
  await prisma.cloudOperation.update({
    where: { id: restoreOp.id },
    data: { startedAt: new Date(Date.now() - 6_000) },
  });
  const restoreReconcile = await reconcileAdminCloudOperation(restoreOp.id);
  assert(restoreReconcile.status !== "SUCCEEDED", "đối soát khôi phục báo xong chỉ vì máy đang chạy");
  restoreTaskState = "done";
  const restoreDone = await reconcileAdminCloudOperation(restoreOp.id);
  assert(restoreDone.status === "SUCCEEDED", "task khôi phục xong nhưng chưa đóng thao tác");
  timeoutNextRestore = true;
  const restoreTimeout = await restoreCustomerCloudBackup({
    actor: actorA,
    serviceId: cloudServiceId,
    restorePoint: "2026-12-24T02:00:00Z",
    confirm: true,
  });
  assert(!restoreTimeout.ok && restoreTimeout.status === 409, "timeout khôi phục không chuyển chưa xác định");
  const restorePosts = calls.filter((call) => call.startsWith("POST ") && call.includes("/automatedBackup/restore")).length;
  const restoreRetry = await restoreCustomerCloudBackup({
    actor: actorA,
    serviceId: cloudServiceId,
    restorePoint: "2026-12-24T02:00:00Z",
    confirm: true,
  });
  assert(!restoreRetry.ok, "timeout khôi phục rồi gửi lại lệnh");
  assert(
    calls.filter((call) => call.startsWith("POST ") && call.includes("/automatedBackup/restore")).length === restorePosts,
    "timeout khôi phục rồi vẫn gọi lại nhà cung cấp",
  );
  const unknownRestore = await prisma.cloudOperation.findFirstOrThrow({
    where: { cloudServiceId, type: "BACKUP_RESTORE", status: "UNKNOWN" },
    orderBy: { createdAt: "desc" },
  });
  await prisma.cloudOperation.update({
    where: { id: unknownRestore.id },
    data: { startedAt: new Date(Date.now() - 6_000) },
  });
  const restoreTimeoutReconcile = await reconcileAdminCloudOperation(unknownRestore.id);
  assert(restoreTimeoutReconcile.status !== "SUCCEEDED", "đối soát timeout khôi phục báo xong khi chưa có bằng chứng task");
  await prisma.cloudOperation.update({ where: { id: unknownRestore.id }, data: { status: "FAILED", finishedAt: new Date() } });
  console.log("PASS backup restore cần xác nhận, khóa thao tác và không retry khi timeout");

  const reinstallOff = await requestCustomerCloudReinstall({
    actor: actorA,
    serviceId: cloudServiceId,
    confirm: true,
    confirmAgain: true,
    osImage: "Ubuntu 24.04",
  });
  assert(!reinstallOff.ok && reinstallOff.error.includes("đang tắt"), "cờ tắt vẫn cho cài lại");
  assert(!calls.some((call) => call.includes("/reinstall")), "cờ tắt vẫn gọi lệnh cài lại");
  console.log("PASS reinstall flag OFF");

  const consoleOpened = await openCustomerCloudConsole(actorA, cloudServiceId);
  assert(consoleOpened.ok && consoleOpened.url.startsWith("https://kvm.ovh.net/"), "không mở được console");
  const consoleOps = await prisma.cloudOperation.findMany({ where: { cloudServiceId, type: "CONSOLE" } });
  const leaked = JSON.stringify(consoleOps);
  assert(!leaked.includes("kvm.ovh.net") && !leaked.includes("batch6-secret"), "operation lưu URL console hoặc mật khẩu");
  console.log("PASS console không lưu secret");

  providerOs = "Debian 12";
  await syncCloudOpsResources();
  const synced = await prisma.cloudResource.findFirstOrThrow({ where: { providerResourceId: serviceName } });
  const serviceAfterSync = await prisma.cloudService.findUniqueOrThrow({ where: { id: cloudServiceId } });
  assert(synced.osImage === "Debian 12", "đồng bộ không ghi hệ điều hành nhà cung cấp");
  assert(serviceAfterSync.osImage === "Ubuntu 24.04", "đồng bộ ghi đè hệ điều hành KEYON");
  assert(serviceAfterSync.expiresAt.toISOString().startsWith("2027-01-31"), "đồng bộ ghi đè hạn KEYON");
  listed = false;
  await syncCloudOpsResources();
  const missing = await prisma.cloudResource.findFirstOrThrow({ where: { providerResourceId: serviceName } });
  assert(missing.status === "MISSING", "máy mất trên nhà cung cấp không được đánh dấu");
  const kept = await prisma.cloudResource.count({ where: { id: missing.id } });
  const historyKept = await prisma.cloudOperation.count({ where: { cloudServiceId } });
  assert(kept === 1 && historyKept > 0, "máy mất làm mất lịch sử");
  console.log("PASS resource sync không xóa lịch sử và không ghi đè hạn KEYON");

  const saleAfter = await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } });
  assert(saleAfter.priceVnd === saleBefore, "giá bán bị đổi");
  setOvhTransportForTest(null);
  console.log("CLOUDOPS_BATCH6_EXIT_PASS");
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

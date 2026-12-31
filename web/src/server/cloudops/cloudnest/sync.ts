import { Prisma, type CloudResource, type CloudService } from "@prisma/client";
import { readCloudVnOrderConfig } from "@/server/cloudops/cloudnest/addons";
import { prisma } from "@/lib/db";
import { childLogger } from "@/lib/logger";
import { openCloudOpsAlert, resolveCloudOpsAlerts } from "@/server/cloudops/alerts";
import {
  CLOUDNEST_ID,
  DAY_MS,
  checkCloudNestBalance,
  clipNote,
  cloudNestErrorCode,
  cloudNestFailureNote,
  cloudNestProvider,
} from "@/server/cloudops/cloudnest/common";
import { applyCloudNestMachineState, cloudNestDeliveryNote, readCloudNestDelivery, updateCloudNestDelivery } from "@/server/cloudops/cloudnest/delivery";
import { CLOUDNEST_LIFECYCLE_TYPES, isCloudNestLifecycleOperation, settleCloudNestOperation } from "@/server/cloudops/cloudnest/lifecycle";
import { reconcileCloudNestProvision, runCloudNestProvisions } from "@/server/cloudops/cloudnest/provision";
import { notifyCloudCustomer } from "@/server/cloudops/customer-notice";
import { finishCloudOperation } from "@/server/cloudops/operations";
import { cloudProviderModeAllowed } from "@/server/cloudops/providers";
import { CloudNestHttpError, verifyCloudNestWebhook } from "@/server/cloudops/providers/cloudnest-client";
import { readCloudProviderSecret } from "@/server/cloudops/providers/secrets";
import type { CloudProviderAdapter, ProviderMachine } from "@/server/cloudops/providers/types";
import { findConflictingCloudOperation } from "@/server/cloudops/resource-lock";
import type { CloudOpsProvisionResult } from "@/server/cloudops/provision";

const log = childLogger("cloudnest-sync");
const SYNC_EVERY_MS = 5 * 60_000;
const BALANCE_EVERY_MS = 15 * 60_000;
const MAX_EVENT_ATTEMPTS = 6;

const SAFE_FIELDS = ["id", "vps_code", "state", "via", "reason", "kind", "stage", "order_no", "expires_at", "auto", "mode", "code", "version", "status", "tier"];

function rec(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

/** Verifies and stores a webhook. Processing happens later in the worker. */
export async function receiveCloudNestWebhook(rawBody: string, headers: Headers) {
  const secret = await readCloudProviderSecret(CLOUDNEST_ID, "WEBHOOK_SECRET");
  if (!secret || !cloudProviderModeAllowed(secret.mode)) return { status: 404, body: { error: "not_found" } };
  if (!verifyCloudNestWebhook(rawBody, headers.get("x-cloudnest-signature"), secret.value)) {
    return { status: 401, body: { error: "invalid_signature" } };
  }
  const deliveryId = headers.get("x-cloudnest-delivery")?.trim() ?? "";
  if (!/^[A-Za-z0-9._:-]{1,128}$/.test(deliveryId)) return { status: 400, body: { error: "invalid_delivery" } };
  let body: Record<string, unknown>;
  try {
    body = rec(JSON.parse(rawBody));
  } catch {
    return { status: 400, body: { error: "invalid_body" } };
  }
  const event = typeof body.event === "string" ? body.event : (headers.get("x-cloudnest-event") ?? "");
  if (!/^[a-z0-9_.]{1,64}$/.test(event)) return { status: 400, body: { error: "invalid_event" } };
  const data = rec(body.data);
  const test = body.mode === "test" || data.mode === "test";
  const mode = test ? "SANDBOX" : "LIVE";
  const ignored = mode !== secret.mode || !event.startsWith("vps.");
  const rawId = typeof data.vps_id === "string" && data.vps_id ? data.vps_id : data.id;
  const resourceId = typeof rawId === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(rawId) ? rawId : null;
  const payload: Record<string, string | boolean> = {};
  for (const key of SAFE_FIELDS) {
    const value = data[key];
    if (typeof value === "string") payload[key] = value.slice(0, 120);
    else if (typeof value === "boolean") payload[key] = value;
  }
  try {
    await prisma.cloudProviderWebhookEvent.create({
      data: {
        providerAccountId: CLOUDNEST_ID,
        deliveryId,
        event,
        providerResourceId: resourceId,
        mode,
        payload,
        status: ignored ? "IGNORED" : "PENDING",
        processedAt: ignored ? new Date() : null,
      },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { status: 200, body: { ok: true, duplicate: true } };
    }
    throw error;
  }
  return { status: 200, body: { ok: true } };
}

const BACKUP_CHECK_MS = 60 * 60_000;
const backupCheckedAt = new Map<string, number>();

async function backupFailing(resource: CloudResource, service: CloudService) {
  await openCloudOpsAlert({
    level: "error",
    code: "CLOUDNEST_BACKUP_FAILED",
    message: `Sao lưu tự động của máy CloudNest ${resource.providerResourceId} thất bại.`,
    correlationId: `cloudnest-backup:${resource.id}`,
    cloudServiceId: service.id,
  });
  await notifyCloudCustomer({
    userId: service.userId,
    email: service.customerEmail,
    title: `Sao lưu VPS chưa thành công — ${resource.hostname || resource.ipv4}`,
    body: "Các lần sao lưu tự động gần đây của máy VPS chưa thành công. KEYON đang kiểm tra. Bạn nên giữ thêm một bản sao dữ liệu quan trọng.",
    href: `/account/assets#backup-${service.id}-${new Date().toISOString().slice(0, 10)}`,
  });
}

async function backupOff(resource: CloudResource, service: CloudService, reason: string) {
  await openCloudOpsAlert({
    level: "error",
    code: "CLOUDNEST_BACKUP_OFF",
    message: `Gói sao lưu khách đã mua trên máy CloudNest ${resource.providerResourceId} đang tắt${reason ? ` (${reason})` : ""}.`,
    correlationId: `cloudnest-backup-off:${resource.id}`,
    cloudServiceId: service.id,
  });
}

/** Keeps access notes current and catches backup trouble even without a webhook. */
async function checkSoldAddons(resource: CloudResource, service: CloudService, provider: CloudProviderAdapter, machine: ProviderMachine, event?: string) {
  if (service.status !== "ACTIVE" || (machine.state !== "running" && machine.state !== "stopped")) return;
  const addons = await readCloudVnOrderConfig(service.orderItemId);
  if (addons.addIp > 0 || machine.extraIps?.length || machine.remotePort || event === "vps.port_changed" || event === "vps.ip_removed") {
    const note = cloudNestDeliveryNote(service.osImage, machine);
    const delivery = await readCloudNestDelivery(service.orderItemId);
    if (delivery && delivery.record.note !== note && delivery.record.os === service.osImage) {
      await updateCloudNestDelivery(service.orderItemId, { note });
    }
  }
  if (!addons.backup || !provider.readBackup) return;
  if (Date.now() - (backupCheckedAt.get(resource.id) ?? 0) < BACKUP_CHECK_MS) return;
  backupCheckedAt.set(resource.id, Date.now());
  const backup = await provider.readBackup(resource.providerResourceId).catch(() => null);
  if (!backup) return;
  if (backup.failing) await backupFailing(resource, service);
  else if (backup.lastOkAt) await resolveCloudOpsAlerts(`cloudnest-backup:${resource.id}`);
  if (backup.status === "active") await resolveCloudOpsAlerts(`cloudnest-backup-off:${resource.id}`);
  else if ((backup.status === "off" || backup.status === "cancelled") && Date.now() - service.startsAt.getTime() > BACKUP_CHECK_MS) {
    await backupOff(resource, service, backup.status);
  }
}

async function handleAddonEvent(resource: CloudResource, event: string, payload: Record<string, unknown>, deliveryId: string) {
  const service = await prisma.cloudService.findUnique({ where: { id: resource.cloudServiceId } });
  if (!service) return;
  const disk = `cloudnest-disk:${resource.providerResourceId}`;
  switch (event) {
    case "vps.backup_failed":
      return backupFailing(resource, service);
    case "vps.backup_completed":
      return resolveCloudOpsAlerts(`cloudnest-backup:${resource.id}`);
    case "vps.backup_status": {
      const reason = typeof payload.reason === "string" ? payload.reason : "";
      if (!["cancel_end", "stopped", "cancelled", "admin_off"].includes(reason) || service.status !== "ACTIVE") return;
      if ((await readCloudVnOrderConfig(service.orderItemId)).backup) await backupOff(resource, service, reason);
      return;
    }
    case "vps.restore_failed": {
      const recent = await prisma.cloudOperation.count({
        where: { cloudServiceId: service.id, type: "BACKUP_RESTORE", status: "FAILED", finishedAt: { gt: new Date(Date.now() - 60 * 60_000) } },
      });
      if (recent) return;
      await openCloudOpsAlert({
        level: "error",
        code: "CLOUDNEST_RESTORE_FAILED",
        message: `Khôi phục sao lưu trên máy CloudNest ${resource.providerResourceId} thất bại.`,
        correlationId: `cloudnest-restore:${deliveryId}`,
        cloudServiceId: service.id,
      });
      return;
    }
    case "vps.disk_extend_failed":
      await openCloudOpsAlert({
        level: "error",
        code: "CLOUDNEST_DISK_EXTEND_FAILED",
        message: `Chưa mở rộng được ổ đĩa trong máy CloudNest ${resource.providerResourceId}${typeof payload.code === "string" && payload.code ? ` (${payload.code})` : ""}.`,
        correlationId: disk,
        cloudServiceId: service.id,
      });
      return;
    case "vps.disk_extended":
      return resolveCloudOpsAlerts(disk);
  }
}

export async function syncCloudNestService(resourceId: string, provider: CloudProviderAdapter, event?: string) {
  const resource = await prisma.cloudResource.findUnique({ where: { id: resourceId }, include: { cloudService: true } });
  if (!resource || resource.providerAccountId !== CLOUDNEST_ID) return;
  const service = resource.cloudService;
  let machine;
  try {
    machine = await provider.readMachine(resource.providerResourceId);
  } catch (error) {
    if (cloudNestErrorCode(error) === "not_found" || (error instanceof CloudNestHttpError && error.status === 404)) {
      await prisma.cloudResource.update({ where: { id: resource.id }, data: { status: "MISSING", lastSyncedAt: new Date() } });
      const stuck = await findConflictingCloudOperation(service.id);
      if (stuck && isCloudNestLifecycleOperation(stuck.type)) {
        await finishCloudOperation(stuck.id, { status: "FAILED", safeErrorCode: "NOT_FOUND", safeErrorMessage: "Không tìm thấy máy", retryEligible: false });
      }
      await openCloudOpsAlert({
        level: "error",
        code: "CLOUDNEST_MACHINE_MISSING",
        message: `Không tìm thấy máy CloudNest ${resource.providerResourceId}.`,
        correlationId: `cloudnest-missing:${resource.id}`,
        cloudServiceId: service.id,
      });
      return;
    }
    throw error;
  }
  await applyCloudNestMachineState(resource.id, machine);

  if (machine.autoRenew && machine.state !== "terminated") {
    try {
      await provider.disableAutoRenew(machine.id);
      await resolveCloudOpsAlerts(`cloudnest-autorenew:${machine.id}`);
    } catch {
      await openCloudOpsAlert({
        level: "warn",
        code: "CLOUDNEST_AUTO_RENEW",
        message: "Chưa tắt được tự gia hạn trên CloudNest.",
        correlationId: `cloudnest-autorenew:${machine.id}`,
        cloudServiceId: service.id,
      });
    }
  }

  const open = await findConflictingCloudOperation(service.id);
  if (open && isCloudNestLifecycleOperation(open.type)) await settleCloudNestOperation(open, service, resource, provider, machine, event);

  await checkSoldAddons(resource, service, provider, machine, event).catch((error) =>
    log.warn({ err: cloudNestFailureNote(error), resourceId: resource.id }, "cloudnest addon check failed"),
  );

  const name = resource.hostname || resource.ipv4;
  if (machine.state === "terminated" && service.status !== "CANCELLED") {
    await prisma.cloudService.update({ where: { id: service.id }, data: { status: "CANCELLED" } });
    await notifyCloudCustomer({
      userId: service.userId,
      email: service.customerEmail,
      title: `Máy VPS đã bị xóa — ${name}`,
      body: "Máy VPS của bạn đã bị xóa sau thời gian chờ gia hạn.",
      href: `/account/assets#deleted-${service.id}`,
    });
  } else if (machine.state === "error") {
    await openCloudOpsAlert({
      level: "error",
      code: "CLOUDNEST_MACHINE_ERROR",
      message: `Máy CloudNest ${machine.code || machine.id} báo lỗi.`,
      correlationId: `cloudnest-error:${resource.id}`,
      cloudServiceId: service.id,
    });
  }

  if (machine.expiresAt && Math.abs(machine.expiresAt.getTime() - service.expiresAt.getTime()) > DAY_MS) {
    const renewing = await prisma.cloudRenewal.count({ where: { cloudServiceId: service.id, status: { in: ["PAID", "RENEWING", "UNKNOWN"] } } });
    if (!renewing) {
      await prisma.cloudResource.update({ where: { id: resource.id }, data: { syncNote: "Hạn CloudNest lệch hạn KEYON" } });
      await openCloudOpsAlert({
        level: "warn",
        code: "CLOUDNEST_EXPIRY_MISMATCH",
        message: `Hạn máy ${machine.code || machine.id} trên CloudNest lệch hạn KEYON.`,
        correlationId: `cloudnest-expiry:${resource.id}`,
        cloudServiceId: service.id,
      });
    }
  } else if (resource.syncNote === "Hạn CloudNest lệch hạn KEYON") {
    await prisma.cloudResource.update({ where: { id: resource.id }, data: { syncNote: null } });
    await resolveCloudOpsAlerts(`cloudnest-expiry:${resource.id}`);
  }
}

export async function processCloudNestWebhooks(provider: CloudProviderAdapter) {
  const events = await prisma.cloudProviderWebhookEvent.findMany({
    where: { providerAccountId: CLOUDNEST_ID, status: "PENDING" },
    orderBy: { receivedAt: "asc" },
    take: 20,
  });
  for (const row of events) {
    const claimed = await prisma.cloudProviderWebhookEvent.updateMany({
      where: { id: row.id, status: "PENDING", attempts: row.attempts },
      data: { attempts: { increment: 1 } },
    });
    if (claimed.count !== 1) continue;
    try {
      if (row.mode !== provider.mode || !row.providerResourceId) {
        await prisma.cloudProviderWebhookEvent.update({ where: { id: row.id }, data: { status: "IGNORED", processedAt: new Date() } });
        continue;
      }
      const resource = await prisma.cloudResource.findUnique({
        where: { providerAccountId_providerResourceId: { providerAccountId: CLOUDNEST_ID, providerResourceId: row.providerResourceId } },
      });
      if (resource) {
        await syncCloudNestService(resource.id, provider, row.event);
        await handleAddonEvent(resource, row.event, rec(row.payload), row.deliveryId);
        if (row.event === "vps.service_notice") {
          const kind = String(rec(row.payload).kind ?? "");
          await openCloudOpsAlert({
            level: kind === "abuse_alert" || kind === "incident" ? "error" : "info",
            code: "CLOUDNEST_SERVICE_NOTICE",
            message: `CloudNest gửi thông báo ${kind || "dịch vụ"} cho máy ${resource.providerResourceId}.`,
            correlationId: `cloudnest-notice:${row.deliveryId}`,
            cloudServiceId: resource.cloudServiceId,
          });
        }
      } else {
        const attempt = await prisma.cloudProvisionAttempt.findFirst({
          where: { providerAccountId: CLOUDNEST_ID, serviceName: row.providerResourceId, status: "WAITING_MACHINE" },
        });
        if (attempt && row.event === "vps.disk_extend_failed") {
          await openCloudOpsAlert({
            level: "error",
            code: "CLOUDNEST_DISK_EXTEND_FAILED",
            message: `Chưa mở rộng được ổ đĩa trong máy CloudNest ${row.providerResourceId}.`,
            correlationId: `cloudnest-disk:${row.providerResourceId}`,
          });
        }
        if (attempt) await reconcileCloudNestProvision(attempt.orderItemId);
      }
      await prisma.cloudProviderWebhookEvent.update({ where: { id: row.id }, data: { status: "DONE", processedAt: new Date(), errorNote: null } });
    } catch (error) {
      const failed = row.attempts + 1 >= MAX_EVENT_ATTEMPTS;
      await prisma.cloudProviderWebhookEvent.update({
        where: { id: row.id },
        data: { errorNote: clipNote(cloudNestFailureNote(error)), ...(failed ? { status: "FAILED", processedAt: new Date() } : {}) },
      });
    }
  }
  return events.length;
}

export async function syncCloudNestResources(provider: CloudProviderAdapter, force = false) {
  const resources = await prisma.cloudResource.findMany({
    where: {
      providerAccountId: CLOUDNEST_ID,
      cloudService: { status: { in: ["ACTIVE", "EXPIRED"] } },
      ...(force
        ? {}
        : {
            OR: [
              { lastSyncedAt: null },
              { lastSyncedAt: { lt: new Date(Date.now() - SYNC_EVERY_MS) } },
              { cloudService: { operations: { some: { status: { in: ["RUNNING", "UNKNOWN"] }, type: { in: CLOUDNEST_LIFECYCLE_TYPES } } } } },
            ],
          }),
    },
    orderBy: { lastSyncedAt: { sort: "asc", nulls: "first" } },
    take: force ? 200 : 15,
    select: { id: true },
  });
  let failed = 0;
  for (const resource of resources) {
    try {
      await syncCloudNestService(resource.id, provider);
    } catch (error) {
      failed += 1;
      log.warn({ err: cloudNestFailureNote(error), resourceId: resource.id }, "cloudnest sync failed");
      // Move a failing machine to the back of the queue.
      await prisma.cloudResource.updateMany({ where: { id: resource.id }, data: { lastSyncedAt: new Date() } }).catch(() => undefined);
    }
  }
  return { synced: resources.length - failed, failed };
}

let lastBalanceAt = 0;

export async function runCloudNestSweep(provision: (orderItemId: string) => Promise<CloudOpsProvisionResult>) {
  const provider = await cloudNestProvider();
  if (!provider) return;
  await processCloudNestWebhooks(provider).catch((err) =>
    log.warn({ err: err instanceof Error ? err.message : "webhooks failed" }, "cloudnest webhooks failed"),
  );
  await runCloudNestProvisions(provision).catch((err) =>
    log.warn({ err: err instanceof Error ? err.message : "provisions failed" }, "cloudnest provisions failed"),
  );
  const sync = await syncCloudNestResources(provider);
  if (Date.now() - lastBalanceAt > BALANCE_EVERY_MS) {
    lastBalanceAt = Date.now();
    try {
      const balance = await checkCloudNestBalance(provider);
      await prisma.cloudProviderAccount.update({
        where: { id: CLOUDNEST_ID },
        data: {
          lastSyncAt: new Date(),
          lastSyncOk: sync.failed === 0,
          lastSyncNote: balance == null ? "Chưa đọc được số dư" : `Số dư ví ${balance.toLocaleString("vi-VN")}đ`,
        },
      });
    } catch (error) {
      await prisma.cloudProviderAccount.update({
        where: { id: CLOUDNEST_ID },
        data: { lastSyncAt: new Date(), lastSyncOk: false, lastSyncNote: clipNote(cloudNestFailureNote(error)) },
      });
    }
  }
}

export function startCloudNestSweeper() {
  const everyMs = Number(process.env.CLOUDOPS_CLOUDNEST_SWEEP_MS ?? 20_000);
  if (!Number.isFinite(everyMs) || everyMs <= 0) return () => {};
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      const { provisionPaidCloudOrder } = await import("@/server/cloudops/provision");
      await runCloudNestSweep(provisionPaidCloudOrder);
    } catch (err) {
      log.warn({ err: err instanceof Error ? err.message : "sweep failed" }, "cloudnest sweep failed");
    } finally {
      running = false;
    }
  };
  void tick();
  const timer = setInterval(() => void tick(), everyMs);
  timer.unref?.();
  return () => clearInterval(timer);
}

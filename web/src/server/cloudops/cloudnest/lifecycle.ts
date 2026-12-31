import { randomUUID } from "crypto";
import type { CloudOperation, CloudOperationType, CloudResource, CloudService } from "@prisma/client";
import { prisma } from "@/lib/db";
import { cloudOpsVnOsLabel, cloudOpsVnOsTemplate } from "@/lib/cloudops-vn";
import { cloudVnOsChoices, readCloudVnOrderConfig } from "@/server/cloudops/cloudnest/addons";
import { readMappedVnPlan } from "@/server/cloudops/providers";
import { getCustomerCloudService } from "@/server/cloudops/access";
import {
  CLOUDNEST_ID,
  DAY_MS,
  cloudNestErrorCode,
  cloudNestGateOpen,
  cloudNestOutcomeUnknown,
  cloudNestProvider,
  cloudNestResourceState,
} from "@/server/cloudops/cloudnest/common";
import { applyCloudNestMachineState, cloudNestDeliveryNote, readCloudNestDelivery, updateCloudNestDelivery } from "@/server/cloudops/cloudnest/delivery";
import { notifyCloudCustomer } from "@/server/cloudops/customer-notice";
import { finishCloudOperation } from "@/server/cloudops/operations";
import { beginLockedCloudOperation, cloudOpsIdempotencyKey, findConflictingCloudOperation } from "@/server/cloudops/resource-lock";
import type { CloudProviderAdapter, ProviderBackup, ProviderMachine, ProviderMetricsRange } from "@/server/cloudops/providers/types";
import type { CustomerActor } from "@/server/org/customer-order-access";

type Service = CloudService & { resources: CloudResource[] };
type Fail = { ok: false; status: number; error: string };
const fail = (status: number, error: string): Fail => ({ ok: false, status, error });

const LIFECYCLE_TYPES: CloudOperationType[] = ["START", "STOP", "REBOOT", "PASSWORD_RESET", "REINSTALL", "BACKUP_RESTORE"];
export const CLOUDNEST_LIFECYCLE_TYPES = LIFECYCLE_TYPES;
const POWER_TIMEOUT_MS = 5 * 60_000;
const LONG_TIMEOUT_MS = 60 * 60_000;
const RESTORE_TIMEOUT_MS = 120 * 60_000;
const RESTORE_BOOT_WAIT_MS = 20 * 60_000;
const REINSTALL_SETTLE_MS = 30 * 60_000;
const SEEN_REBUILDING = "Đã ghi nhận máy đang cài lại";
const RESTORE_FROM_RUNNING = "Khôi phục khi máy đang chạy";
export const CLOUDNEST_CONSOLE_LEASE_MS = 90_000;
const CONSOLE_MAX_SESSIONS = 4;

async function context(service: Service, gate: "lifecycle" | "reinstall" | null) {
  if (service.providerAccountId !== CLOUDNEST_ID) return fail(409, "Thao tác này chưa mở cho máy.");
  if (service.status !== "ACTIVE" || service.expiresAt.getTime() < Date.now()) return fail(409, "Máy đã hết hạn. Gia hạn để dùng tiếp.");
  const resource = service.resources[0];
  if (!resource || resource.providerAccountId !== CLOUDNEST_ID) return fail(409, "Máy chưa sẵn sàng");
  const provider = await cloudNestProvider();
  if (!provider) return fail(503, "Chưa kết nối được máy");
  if (gate && !cloudNestGateOpen(provider, gate)) {
    return fail(409, gate === "reinstall" ? "Cài lại máy đang tắt." : "Thao tác vòng đời máy đang tắt");
  }
  return { ok: true as const, resource, provider };
}

function customerError(error: unknown): Fail {
  switch (cloudNestErrorCode(error)) {
    case "rate_limited":
    case "console_rate_limited":
      return fail(429, "Bạn thao tác quá nhanh. Thử lại sau ít phút.");
    case "limit_exceeded":
      return fail(429, "Mỗi máy chỉ đổi mật khẩu tối đa 3 lần trong 24 giờ.");
    case "backup_state_invalid":
      return fail(409, "Chưa khôi phục được bản sao lưu này lúc này. Chờ máy ổn định rồi thử lại.");
    case "backup_unavailable":
      return fail(503, "Sao lưu tạm thời chưa sẵn sàng. Vui lòng thử lại sau.");
    case "vps_state_invalid":
    case "vps_not_active":
      return fail(409, "Máy đang xử lý. Chờ trạng thái ổn định rồi thử lại.");
    case "vps_suspended":
    case "vps_expired":
      return fail(409, "Máy đang tạm ngưng. Gia hạn hoặc liên hệ hỗ trợ.");
    case "upgrade_required":
    case "invalid_os":
      return fail(400, "Hệ điều hành này chưa phù hợp với cấu hình máy.");
    case "not_available_in_test_mode":
      return fail(409, "Console chưa mở cho máy này.");
    default:
      return fail(502, "Chưa thực hiện được thao tác trên máy");
  }
}

async function begin(
  service: Service,
  resource: CloudResource,
  actor: CustomerActor,
  type: CloudOperationType,
  key?: string | null,
  providerReference?: string,
) {
  const claimed = await beginLockedCloudOperation({
    type,
    idempotencyKey: cloudOpsIdempotencyKey(`cloudnest-${type.toLowerCase()}:${service.id}`, randomUUID(), key),
    actorId: actor.id,
    actorSource: "CUSTOMER",
    cloudServiceId: service.id,
    cloudResourceId: resource.id,
    orderId: service.orderId,
    orderItemId: service.orderItemId,
    providerResourceId: resource.providerResourceId,
    providerReference,
  });
  if (claimed.blocked || !claimed.operation) return fail(409, "Máy đang có thao tác chưa xong.");
  return { ok: true as const, operation: claimed.operation, replay: claimed.replay };
}

async function settleOpen(service: Service, resource: CloudResource, provider: CloudProviderAdapter, machine: ProviderMachine) {
  const open = await findConflictingCloudOperation(service.id);
  if (open && LIFECYCLE_TYPES.includes(open.type)) await settleCloudNestOperation(open, service, resource, provider, machine);
}

async function prepare(service: Service, gate: "lifecycle" | "reinstall") {
  const ctx = await context(service, gate);
  if (!ctx.ok) return ctx;
  let machine: ProviderMachine;
  try {
    machine = await ctx.provider.readMachine(ctx.resource.providerResourceId);
  } catch {
    return fail(502, "Chưa đọc được trạng thái máy");
  }
  await applyCloudNestMachineState(ctx.resource.id, machine);
  await settleOpen(service, ctx.resource, ctx.provider, machine);
  if (await findConflictingCloudOperation(service.id)) return fail(409, "Máy đang có thao tác chưa xong.");
  if (machine.resetting || (machine.state !== "running" && machine.state !== "stopped")) {
    return fail(409, "Máy đang xử lý. Chờ trạng thái ổn định rồi thử lại.");
  }
  return { ...ctx, machine };
}

async function send(operation: CloudOperation, call: () => Promise<void>, reconciliationNote?: string) {
  try {
    await call();
    return null;
  } catch (error) {
    if (cloudNestOutcomeUnknown(error)) {
      await finishCloudOperation(operation.id, {
        status: "UNKNOWN",
        safeErrorCode: "PROVIDER_TIMEOUT",
        safeErrorMessage: "Chưa xác định kết quả lệnh điều khiển",
        reconciliationNote,
        retryEligible: false,
      });
      return fail(409, "Chưa xác định kết quả. Hệ thống sẽ đối soát trước khi gửi lại.");
    }
    const result = customerError(error);
    await finishCloudOperation(operation.id, {
      status: "FAILED",
      safeErrorCode: cloudNestErrorCode(error),
      safeErrorMessage: result.error,
      retryEligible: false,
    });
    return result;
  }
}

export async function runCloudNestPower(service: Service, actor: CustomerActor, action: "start" | "stop" | "reboot", key?: string | null) {
  const ctx = await prepare(service, "lifecycle");
  if (!ctx.ok) return ctx;
  const { machine, resource, provider } = ctx;
  if (action === "start" && machine.state === "running") return { ok: true as const, status: 200, state: "running", action };
  if (action === "stop" && machine.state === "stopped") return { ok: true as const, status: 200, state: "stopped", action };
  if (action === "reboot" && machine.state !== "running") return fail(409, "Chỉ khởi động lại máy đang chạy.");
  const recent = await prisma.cloudOperation.findMany({
    where: { cloudServiceId: service.id, type: { in: ["START", "STOP", "REBOOT"] }, createdAt: { gt: new Date(Date.now() - 5 * 60_000) } },
    select: { createdAt: true },
    orderBy: { createdAt: "desc" },
  });
  if (recent.length >= 6 || (recent[0] && Date.now() - recent[0].createdAt.getTime() < 10_000)) {
    return fail(429, "Bạn thao tác quá nhanh. Thử lại sau ít phút.");
  }
  const type = action === "start" ? "START" : action === "stop" ? "STOP" : "REBOOT";
  const started = await begin(service, resource, actor, type, key);
  if (!started.ok) return started;
  if (started.replay) return { ok: true as const, status: 200, state: cloudNestResourceState(machine), action };
  const error = await send(started.operation, () => provider.power(resource.providerResourceId, action));
  if (error) return error;
  const after = await provider.readMachine(resource.providerResourceId).catch(() => machine);
  await applyCloudNestMachineState(resource.id, after);
  await settleCloudNestOperation(started.operation, service, resource, provider, after);
  return { ok: true as const, status: 200, state: cloudNestResourceState(after), action };
}

export async function runCloudNestPasswordReset(actor: CustomerActor, serviceId: string, key?: string | null) {
  const service = await getCustomerCloudService(actor, serviceId);
  if (!service) return fail(404, "Không tìm thấy máy");
  const ctx = await prepare(service, "lifecycle");
  if (!ctx.ok) return ctx;
  const used = await prisma.cloudOperation.count({
    where: { cloudServiceId: service.id, type: "PASSWORD_RESET", status: { not: "FAILED" }, createdAt: { gt: new Date(Date.now() - DAY_MS) } },
  });
  if (used >= 3) return fail(429, "Mỗi máy chỉ đổi mật khẩu tối đa 3 lần trong 24 giờ.");
  const started = await begin(service, ctx.resource, actor, "PASSWORD_RESET", key);
  if (!started.ok) return started;
  if (started.replay) return { ok: true as const };
  const error = await send(started.operation, () => ctx.provider.resetPassword(ctx.resource.providerResourceId));
  if (error) return error;
  await prisma.cloudResource.update({ where: { id: ctx.resource.id }, data: { providerState: "resetting" } });
  return { ok: true as const };
}

export async function runCloudNestReinstall(
  service: Service,
  actor: CustomerActor,
  input: { confirm: boolean; confirmAgain: boolean; osImage?: string },
) {
  if (!input.confirm || !input.confirmAgain) return fail(400, "Xác nhận mất dữ liệu hai lần trước khi cài lại máy.");
  const os = input.osImage?.trim() || service.osImage;
  const template = cloudOpsVnOsTemplate(os);
  const addons = await readCloudVnOrderConfig(service.orderItemId);
  const mapping = await readMappedVnPlan(service.sku);
  const choices = mapping ? cloudVnOsChoices(service.sku, mapping.osImages, addons) : [];
  if (!template || (!choices.includes(os) && os !== service.osImage)) return fail(400, "Hệ điều hành này chưa được hỗ trợ.");
  const ctx = await prepare(service, "reinstall");
  if (!ctx.ok) return ctx;
  const started = await begin(service, ctx.resource, actor, "REINSTALL", null, template);
  if (!started.ok) return started;
  const error = await send(started.operation, () => ctx.provider.reinstall(ctx.resource.providerResourceId, template));
  if (error) return error;
  await prisma.cloudResource.update({ where: { id: ctx.resource.id }, data: { providerState: "installing" } });
  const after = await ctx.provider.readMachine(ctx.resource.providerResourceId).catch(() => null);
  if (after && rebuilding(after)) await markRebuilding(started.operation);
  return { ok: true as const };
}

function rebuilding(machine: ProviderMachine) {
  return machine.resetting || machine.state === "provisioning" || machine.state === "pending";
}

async function markRebuilding(operation: CloudOperation) {
  if (operation.reconciliationNote === SEEN_REBUILDING) return;
  await prisma.cloudOperation.updateMany({
    where: { id: operation.id, status: { in: ["RUNNING", "UNKNOWN", "PENDING"] } },
    data: { reconciliationNote: SEEN_REBUILDING },
  });
}

/** Latest stored provider event for this machine since the operation began. */
async function eventSince(operation: CloudOperation, resource: CloudResource, events: string[]) {
  const row = await prisma.cloudProviderWebhookEvent.findFirst({
    where: {
      providerAccountId: CLOUDNEST_ID,
      providerResourceId: resource.providerResourceId,
      event: { in: events },
      status: { not: "IGNORED" },
      receivedAt: { gte: operation.startedAt ?? operation.createdAt },
    },
    orderBy: { receivedAt: "desc" },
    select: { event: true },
  });
  return row?.event ?? null;
}

export async function runCloudNestBackupRestore(service: Service, actor: CustomerActor, version: string, confirm: boolean) {
  if (!confirm) return fail(400, "Xác nhận thao tác trước khi tiếp tục.");
  const addons = await readCloudVnOrderConfig(service.orderItemId);
  if (!addons.backup) return fail(409, "Máy này chưa có gói sao lưu.");
  const ctx = await prepare(service, "lifecycle");
  if (!ctx.ok) return ctx;
  const { provider, resource, machine } = ctx;
  if (!provider.readBackup || !provider.restoreBackup) return fail(409, "Thao tác này chưa mở cho máy.");
  let backup: ProviderBackup;
  try {
    backup = await provider.readBackup(resource.providerResourceId);
  } catch {
    return fail(502, "Chưa đọc được danh sách bản sao lưu");
  }
  const point = backup.versions.find((row) => row.name === version);
  if (!point) return fail(400, "Bản sao lưu này không còn. Tải lại trang để xem danh sách mới.");
  if (!point.restorable) return fail(409, "Bản sao lưu thuộc hệ điều hành khác. Cài lại đúng hệ điều hành đó trước khi khôi phục.");
  if (backup.busy) return fail(409, "Máy đang sao lưu hoặc khôi phục. Thử lại sau ít phút.");
  if (!machine.code) return fail(409, "Máy chưa sẵn sàng");
  const used = await prisma.cloudOperation.count({
    where: { cloudServiceId: service.id, type: "BACKUP_RESTORE", status: { not: "FAILED" }, createdAt: { gt: new Date(Date.now() - DAY_MS) } },
  });
  if (used >= 5) return fail(429, "Mỗi máy chỉ khôi phục tối đa 5 lần trong 24 giờ.");
  const started = await begin(service, resource, actor, "BACKUP_RESTORE", null, version);
  if (!started.ok) return started;
  if (machine.state === "running") {
    await prisma.cloudOperation.update({ where: { id: started.operation.id }, data: { reconciliationNote: RESTORE_FROM_RUNNING } });
  }
  const error = await send(started.operation, () => provider.restoreBackup!(resource.providerResourceId, version, machine.code), machine.state === "running" ? RESTORE_FROM_RUNNING : undefined);
  if (error) return error;
  return { ok: true as const };
}

const DONE_COPY: Partial<Record<CloudOperationType, [string, string]>> = {
  START: ["Máy VPS đã bật", "Máy VPS của bạn đã được bật."],
  STOP: ["Máy VPS đã tắt", "Máy VPS của bạn đã được tắt."],
  REBOOT: ["Máy VPS đã khởi động lại", "Máy VPS của bạn đã khởi động lại xong."],
  PASSWORD_RESET: ["Đã đổi mật khẩu VPS", "Mật khẩu mới của máy VPS đã được cập nhật trong Tài khoản KEYON."],
  REINSTALL: ["Đã cài lại VPS", "Máy VPS đã cài lại xong. Thông tin truy cập mới có trong Tài khoản KEYON."],
  BACKUP_RESTORE: ["Đã khôi phục VPS", "Máy VPS đã khôi phục về bản sao lưu đã chọn. Mật khẩu trở về như lúc sao lưu và đã được cập nhật trong Tài khoản KEYON."],
};

async function succeed(operation: CloudOperation, service: CloudService, resource: CloudResource) {
  const claimed = await prisma.cloudOperation.updateMany({
    where: { id: operation.id, status: { in: ["RUNNING", "UNKNOWN", "PENDING"] } },
    data: { status: "SUCCEEDED", finishedAt: new Date() },
  });
  if (claimed.count !== 1) return;
  await finishCloudOperation(operation.id, { status: "SUCCEEDED" });
  const copy = DONE_COPY[operation.type];
  if (!copy) return;
  const long = operation.type === "PASSWORD_RESET" || operation.type === "REINSTALL" || operation.type === "BACKUP_RESTORE";
  await notifyCloudCustomer({
    userId: service.userId,
    email: service.customerEmail,
    title: `${copy[0]} — ${resource.hostname || resource.ipv4}`,
    body: copy[1],
    href: `/account/assets#op-${operation.id}`,
    skipEmail: !long,
  });
}

/** Closes an asynchronous lifecycle operation once the machine reflects it. */
export async function settleCloudNestOperation(
  operation: CloudOperation,
  service: CloudService,
  resource: CloudResource,
  provider: CloudProviderAdapter,
  machine: ProviderMachine,
  event?: string,
) {
  const age = Date.now() - (operation.startedAt ?? operation.createdAt).getTime();
  const timeout = async (limit: number) => {
    if (age > limit) {
      await finishCloudOperation(operation.id, {
        status: "FAILED",
        safeErrorCode: "TIMEOUT",
        safeErrorMessage: "Thao tác chưa hoàn tất sau thời gian chờ",
        retryEligible: false,
      });
    }
  };
  switch (operation.type) {
    case "START":
      if (machine.state === "running") return succeed(operation, service, resource);
      return timeout(POWER_TIMEOUT_MS);
    case "STOP":
      if (machine.state === "stopped") return succeed(operation, service, resource);
      return timeout(POWER_TIMEOUT_MS);
    case "REBOOT":
      if (machine.state === "running" && (provider.mode === "SANDBOX" || age > 30_000)) return succeed(operation, service, resource);
      return timeout(POWER_TIMEOUT_MS);
    case "PASSWORD_RESET":
    case "REINSTALL": {
      const reset = operation.type === "PASSWORD_RESET";
      if (reset && event === "vps.password_reset_failed") {
        await finishCloudOperation(operation.id, { status: "FAILED", safeErrorCode: "PROVIDER_ERROR", safeErrorMessage: "Chưa đổi được mật khẩu", retryEligible: false });
        return;
      }
      if (!reset && (rebuilding(machine) || event === "vps.rebuilding")) await markRebuilding(operation);
      if (machine.resetting || (machine.state !== "running" && machine.state !== "stopped")) return timeout(LONG_TIMEOUT_MS);
      if (!reset && operation.providerReference && machine.osTemplate && machine.osTemplate !== operation.providerReference) {
        return timeout(LONG_TIMEOUT_MS);
      }
      const access = await provider.readAccess(resource.providerResourceId).catch(() => null);
      if (!access) return timeout(LONG_TIMEOUT_MS);
      const current = await readCloudNestDelivery(service.orderItemId);
      const changed = !current || current.record.password !== access.password;
      const doneEvent = reset ? "vps.password_reset" : "vps.active";
      let confirmed = changed || event === doneEvent || provider.mode === "SANDBOX";
      if (!confirmed) confirmed = (await eventSince(operation, resource, [doneEvent])) === doneEvent;
      if (!confirmed && !reset) {
        const target = operation.providerReference ?? "";
        const switched = Boolean(target && machine.osTemplate === target && cloudOpsVnOsTemplate(service.osImage) !== target);
        const seen = operation.reconciliationNote === SEEN_REBUILDING || (await eventSince(operation, resource, ["vps.rebuilding"])) != null;
        // An accepted rebuild that kept the password and left no trace is closed once the machine has settled.
        const settled = operation.status === "RUNNING" && machine.state === "running" && age > REINSTALL_SETTLE_MS;
        confirmed = switched || (seen && machine.state === "running") || settled;
      }
      if (!confirmed) return timeout(LONG_TIMEOUT_MS);
      const os = reset ? service.osImage : (cloudOpsVnOsLabel(operation.providerReference ?? "") ?? service.osImage);
      await updateCloudNestDelivery(service.orderItemId, { username: access.username, password: access.password, os, note: cloudNestDeliveryNote(os, machine) });
      if (!reset) {
        await prisma.cloudService.update({ where: { id: service.id }, data: { osImage: os } });
        await prisma.cloudResource.update({ where: { id: resource.id }, data: { osImage: os } });
      }
      return succeed(operation, service, resource);
    }
    case "BACKUP_RESTORE": {
      const failed = async () => {
        await finishCloudOperation(operation.id, { status: "FAILED", safeErrorCode: "PROVIDER_ERROR", safeErrorMessage: "Chưa khôi phục được bản sao lưu", retryEligible: false });
        const access = await provider.readAccess(resource.providerResourceId).catch(() => null);
        if (access) await updateCloudNestDelivery(service.orderItemId, { username: access.username, password: access.password, note: cloudNestDeliveryNote(service.osImage, machine) });
        await notifyCloudCustomer({
          userId: service.userId,
          email: service.customerEmail,
          title: `Chưa khôi phục được VPS — ${resource.hostname || resource.ipv4}`,
          body: "Lần khôi phục bản sao lưu chưa hoàn tất. KEYON đã ghi nhận và sẽ kiểm tra. Bạn có thể gửi yêu cầu hỗ trợ trên Cloud Portal.",
          href: `/account/assets#op-${operation.id}`,
        });
      };
      const events = ["vps.restore_completed", "vps.restore_failed"];
      const signal = event && events.includes(event) ? event : await eventSince(operation, resource, events);
      if (signal === "vps.restore_failed") return failed();
      const stable = !machine.resetting && (machine.state === "running" || machine.state === "stopped");
      let done = signal === "vps.restore_completed";
      if (!done) {
        const backup = provider.readBackup ? await provider.readBackup(resource.providerResourceId).catch(() => null) : null;
        if (!backup) return timeout(RESTORE_TIMEOUT_MS);
        const startedAt = (operation.startedAt ?? operation.createdAt).getTime();
        const previous = await prisma.cloudOperation.findFirst({
          where: { cloudServiceId: service.id, type: "BACKUP_RESTORE", id: { not: operation.id }, finishedAt: { not: null } },
          orderBy: { finishedAt: "desc" },
          select: { finishedAt: true },
        });
        const since = Math.max(startedAt - 60_000, previous?.finishedAt?.getTime() ?? 0);
        const job = backup.jobs.find((row) => row.op === "restore" && (!row.version || row.version === operation.providerReference) && row.createdAt && row.createdAt.getTime() >= since);
        if (job?.status === "failed" || job?.status === "cancelled") return failed();
        if (backup.busy && backup.busyOp !== "backup") return timeout(RESTORE_TIMEOUT_MS);
        if (job?.status === "ok") {
          done = !(machine.state === "stopped" && operation.reconciliationNote === RESTORE_FROM_RUNNING && age < RESTORE_BOOT_WAIT_MS);
        } else if (!job && provider.mode === "SANDBOX") {
          done = true;
        } else if (!job && operation.status === "UNKNOWN" && age > 10 * 60_000 && stable) {
          return timeout(0);
        }
      }
      if (!done || !stable) return timeout(RESTORE_TIMEOUT_MS);
      const access = await provider.readAccess(resource.providerResourceId).catch(() => null);
      if (!access) return timeout(RESTORE_TIMEOUT_MS);
      await updateCloudNestDelivery(service.orderItemId, { username: access.username, password: access.password, note: cloudNestDeliveryNote(service.osImage, machine) });
      return succeed(operation, service, resource);
    }
    default:
      return;
  }
}

export async function readCloudNestMetrics(actor: CustomerActor, serviceId: string, range: ProviderMetricsRange) {
  const service = await getCustomerCloudService(actor, serviceId);
  if (!service) return fail(404, "Không tìm thấy máy");
  const ctx = await context(service, null);
  if (!ctx.ok) return ctx;
  try {
    const metrics = await ctx.provider.metrics(ctx.resource.providerResourceId, range);
    const pick = (key: string) => metrics.series[key] ?? [];
    return {
      ok: true as const,
      metrics: {
        range: metrics.range,
        times: metrics.times,
        cpu: pick("cpu_pct"),
        memory: pick("mem_pct"),
        network: pick("net_kbps"),
        disks: metrics.disks,
      },
    };
  } catch (error) {
    return customerError(error);
  }
}

async function activeConsoles() {
  return prisma.cloudOperation.findMany({
    where: {
      type: "CONSOLE",
      cloudService: { providerAccountId: CLOUDNEST_ID },
      providerReference: { startsWith: "lease:" },
      updatedAt: { gt: new Date(Date.now() - CLOUDNEST_CONSOLE_LEASE_MS) },
    },
  });
}

/** One console session per customer. The ticket itself is never stored. */
export async function openCloudNestConsole(actor: CustomerActor, serviceId: string) {
  const service = await getCustomerCloudService(actor, serviceId);
  if (!service) return fail(404, "Không tìm thấy máy");
  const ctx = await context(service, "lifecycle");
  if (!ctx.ok) return ctx;
  const sessions = await activeConsoles();
  const others = sessions.filter((row) => row.actorId !== actor.id);
  if (others.length >= CONSOLE_MAX_SESSIONS) return fail(429, "Console đang bận. Vui lòng thử lại sau ít phút.");
  let ticket;
  try {
    ticket = await ctx.provider.console(ctx.resource.providerResourceId);
  } catch (error) {
    return customerError(error);
  }
  if (ticket.kind !== "wmks") return fail(502, "Chưa mở được console");
  await prisma.cloudOperation.updateMany({
    where: { id: { in: sessions.filter((row) => row.actorId === actor.id).map((row) => row.id) } },
    data: { providerReference: "closed" },
  });
  const lease = randomUUID();
  await prisma.cloudOperation.create({
    data: {
      type: "CONSOLE",
      status: "SUCCEEDED",
      idempotencyKey: `cloudnest-console:${service.id}:${lease}`,
      actorId: actor.id,
      actorSource: "CUSTOMER",
      cloudServiceId: service.id,
      cloudResourceId: ctx.resource.id,
      orderId: service.orderId,
      orderItemId: service.orderItemId,
      providerResourceId: ctx.resource.providerResourceId,
      providerReference: `lease:${lease}`,
      startedAt: new Date(),
      finishedAt: new Date(),
    },
  });
  return { ok: true as const, lease, wsUrl: ticket.wsUrl, wsProtocol: ticket.wsProtocol, expiresInSec: ticket.expiresInSec };
}

export async function touchCloudNestConsole(actor: CustomerActor, serviceId: string, lease: string, close: boolean) {
  const updated = await prisma.cloudOperation.updateMany({
    where: {
      type: "CONSOLE",
      cloudServiceId: serviceId,
      actorId: actor.id,
      providerReference: `lease:${lease}`,
      updatedAt: { gt: new Date(Date.now() - CLOUDNEST_CONSOLE_LEASE_MS) },
    },
    data: { providerReference: close ? "closed" : `lease:${lease}`, updatedAt: new Date() },
  });
  return updated.count === 1;
}

export async function refreshCloudNestService(serviceId: string) {
  const service = await prisma.cloudService.findUnique({ where: { id: serviceId }, include: { resources: { take: 1 } } });
  const resource = service?.resources[0];
  if (!service || !resource || service.providerAccountId !== CLOUDNEST_ID) return null;
  const open = await findConflictingCloudOperation(service.id);
  const stale = !resource.lastSyncedAt || Date.now() - resource.lastSyncedAt.getTime() > 60_000;
  if (!open && !stale) return null;
  const provider = await cloudNestProvider();
  if (!provider) return null;
  try {
    const machine = await provider.readMachine(resource.providerResourceId);
    await applyCloudNestMachineState(resource.id, machine);
    if (open && LIFECYCLE_TYPES.includes(open.type)) await settleCloudNestOperation(open, service, resource, provider, machine);
    return machine;
  } catch {
    // Keep the last known state.
    return null;
  }
}

/** Live details for the owner's detail page. The caller has already checked ownership. */
export async function readCloudNestDetail(
  service: Service,
  want: { machine: boolean; backup: boolean },
  known?: ProviderMachine | null,
) {
  const resource = service.resources[0];
  const none = { machine: known ?? null, backup: null as ProviderBackup | null };
  if (!resource || service.providerAccountId !== CLOUDNEST_ID || service.status === "CANCELLED") return none;
  if ((!want.machine || known) && !want.backup) return none;
  const provider = await cloudNestProvider();
  if (!provider) return none;
  const [machine, backup] = await Promise.all([
    known ?? (want.machine ? provider.readMachine(resource.providerResourceId).catch(() => null) : null),
    want.backup && provider.readBackup ? provider.readBackup(resource.providerResourceId).catch(() => null) : null,
  ]);
  return { machine, backup };
}

export function isCloudNestLifecycleOperation(type: CloudOperationType) {
  return LIFECYCLE_TYPES.includes(type);
}

import type { CloudProvisionAttempt, CloudProvisionStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { childLogger } from "@/lib/logger";
import { CLOUDOPS_VN_SKUS, cloudOpsVnOsFromTitle, cloudOpsVnOsTemplate, cloudOpsVnProviderChargeVnd, parseCloudOpsVnSku } from "@/lib/cloudops-vn";
import { cloudVnRegionLabel } from "@/lib/cloudops-vn-addons";
import { openCloudOpsAlert, resolveCloudOpsAlerts } from "@/server/cloudops/alerts";
import {
  CLOUDNEST_ID,
  clipNote,
  cloudNestCostAcceptable,
  cloudNestFailureNote,
  cloudNestGateOpen,
  cloudNestHostname,
  cloudNestOrderInput,
  cloudNestOutcomeUnknown,
  cloudNestProvider,
  cloudNestResourceState,
  readCloudNestPlan,
  vndCost,
} from "@/server/cloudops/cloudnest/common";
import { cloudVnOsChoices, priceCloudVnSoldAddons, readCloudVnOrderConfig } from "@/server/cloudops/cloudnest/addons";
import { cloudNestDeliveryRecord, deliverCloudNestAccess } from "@/server/cloudops/cloudnest/delivery";
import { notifyCloudCustomer } from "@/server/cloudops/customer-notice";
import { beginCloudOperation, finishCloudOperation } from "@/server/cloudops/operations";
import { cloudOpsPaymentBlockReason, cloudOpsPaymentVerified } from "@/server/cloudops/payment-gate";
import { recordCloudCostSnapshot } from "@/server/cloudops/pricing";
import { readMappedVnPlan } from "@/server/cloudops/providers";
import type { CloudProviderAdapter, ProviderMachine } from "@/server/cloudops/providers/types";
import type { CloudOpsProvisionResult } from "@/server/cloudops/provision";

const log = childLogger("cloudnest-provision");
const STALE_MS = 120_000;
const RETRY_FAILED_MS = 5 * 60_000;
const WAIT_ALERT_MS = 45 * 60_000;

function result(orderItemId: string, status: string, note: string | null, serviceName: string | null = null, ipv4: string | null = null): CloudOpsProvisionResult {
  return { orderItemId, status, serviceName, ipv4, note };
}

async function mark(attempt: CloudProvisionAttempt, status: CloudProvisionStatus, note: string | null, extra: Partial<Pick<CloudProvisionAttempt, "providerOrderId" | "serviceName" | "checkoutStartedAt">> = {}) {
  const row = await prisma.cloudProvisionAttempt.update({
    where: { id: attempt.id },
    data: { status, errorNote: note ? clipNote(note) : null, ...extra },
  });
  return result(row.orderItemId, row.status, row.errorNote, row.serviceName);
}

async function failPreCheckout(attempt: CloudProvisionAttempt, note: string) {
  await prisma.cloudProvisionAttempt.updateMany({
    where: { id: attempt.id, status: "RUNNING", checkoutStartedAt: null },
    data: { status: "FAILED", errorNote: clipNote(note) },
  });
  const row = await prisma.cloudProvisionAttempt.findUniqueOrThrow({ where: { id: attempt.id } });
  return result(row.orderItemId, row.status, row.errorNote, row.serviceName);
}

async function loadItem(orderItemId: string) {
  return prisma.orderItem.findUnique({
    where: { id: orderItemId },
    include: {
      order: { include: { payments: { select: { status: true } } } },
      variant: true,
      cloudService: { include: { resources: { take: 1 } } },
      cloudProvisionAttempt: { include: { cost: true } },
      cloudRenewal: { select: { id: true } },
    },
  });
}
type Item = NonNullable<Awaited<ReturnType<typeof loadItem>>>;

async function saveCost(attemptId: string, orderItemId: string, amount: number, providerOrderId: string | null) {
  const { currency, amountCents, priceText } = vndCost(amount);
  await prisma.cloudCostRecord.upsert({
    where: { attemptId },
    create: { attemptId, orderItemId, providerOrderId, currency, amountCents, priceText },
    update: { providerOrderId, currency, amountCents, priceText },
  });
}

export async function provisionPaidCloudNestOrder(orderItemId: string): Promise<CloudOpsProvisionResult> {
  const item = await loadItem(orderItemId);
  if (!item || !parseCloudOpsVnSku(item.variant.sku)) throw new Error("Đơn này không thuộc catalog cloud đang bán");
  if (item.cloudRenewal) throw new Error("Đơn gia hạn không cấp phát máy mới");
  if (item.quantity !== 1) throw new Error("Mỗi đơn chỉ cấp phát một máy");
  const paymentBlock = cloudOpsPaymentBlockReason(item.order);
  if (paymentBlock) return result(orderItemId, "FAILED", paymentBlock);
  if (item.unitPriceVnd <= 0) return result(orderItemId, "FAILED", "Gói bán không hợp lệ để cấp phát");

  const existing = item.cloudProvisionAttempt;
  if (existing && existing.providerAccountId !== CLOUDNEST_ID) return result(orderItemId, "FAILED", "Nhà cung cấp của gói không khớp");
  if (existing && (existing.status === "SUCCEEDED" || existing.status === "WAITING_MACHINE" || existing.status === "UNKNOWN" || existing.checkoutStartedAt)) {
    return reconcileCloudNestProvision(orderItemId);
  }
  if (item.cloudService) return result(orderItemId, "UNKNOWN", "Đơn đã có dịch vụ cloud, cần đối soát");

  const provider = await cloudNestProvider();
  if (!provider) return result(orderItemId, "FAILED", "Tài khoản CloudNest chưa sẵn sàng");
  if (!cloudNestGateOpen(provider, "provision")) return result(orderItemId, "FAILED", "Cấp phát live CloudNest đang tắt");

  if (!existing) {
    await prisma.cloudProvisionAttempt
      .create({ data: { orderItemId, idempotencyKey: `cloudops-provision:${orderItemId}`, providerAccountId: CLOUDNEST_ID, status: "QUEUED" } })
      .catch(() => undefined);
  }
  const claimed = await prisma.cloudProvisionAttempt.updateMany({
    where: {
      orderItemId,
      providerAccountId: CLOUDNEST_ID,
      checkoutStartedAt: null,
      OR: [
        { status: { in: ["QUEUED", "FAILED"] } },
        { status: "RUNNING", updatedAt: { lt: new Date(Date.now() - STALE_MS) } },
      ],
    },
    data: { status: "RUNNING", errorNote: null },
  });
  const attempt = await prisma.cloudProvisionAttempt.findUniqueOrThrow({ where: { orderItemId } });
  if (claimed.count !== 1) return result(orderItemId, attempt.status, attempt.errorNote ?? "Đang cấp phát", attempt.serviceName);

  const mapping = await readMappedVnPlan(item.variant.sku);
  if (!mapping) return failPreCheckout(attempt, "SKU chưa khớp plan cấp phát");
  const os = cloudOpsVnOsFromTitle(item.title, item.variant.sku);
  const addons = await readCloudVnOrderConfig(item.id);
  const choices = cloudVnOsChoices(item.variant.sku, mapping.osImages, addons);
  const input = os ? cloudNestOrderInput(mapping, os, cloudNestHostname(item.id), addons, choices) : null;
  if (!input) return failPreCheckout(attempt, "Đơn thiếu hệ điều hành hợp lệ");
  const priced = await priceCloudVnSoldAddons(item.variant.sku, addons);
  const parsedPlan = parseCloudOpsVnSku(item.variant.sku);
  if (!priced || !parsedPlan) return failPreCheckout(attempt, "Chưa đọc được giá cấu hình thêm");

  try {
    const plan = await readCloudNestPlan(provider, mapping.planCode);
    if (plan === null) return failPreCheckout(attempt, "CloudNest không còn bán gói này");
    if (plan?.soldOut || plan?.termsOff.includes(String(mapping.termMonths))) return failPreCheckout(attempt, "CloudNest tạm hết chỗ cho gói này");
    const quote = await provider.quote(input);
    if (!quote.osFits) return failPreCheckout(attempt, "Cấu hình máy chưa đủ cho hệ điều hành đã chọn");
    const expected = cloudOpsVnProviderChargeVnd(parsedPlan.plan, parsedPlan.term) + priced.chargeVnd;
    if (!cloudNestCostAcceptable(item.variant.sku, item.unitPriceVnd, quote.total.amount, expected)) {
      return failPreCheckout(attempt, `Giá vốn CloudNest ${quote.total.amount.toLocaleString("vi-VN")}đ vượt ngưỡng cho phép`);
    }
    if (!quote.affordable) {
      await openCloudOpsAlert({
        level: "error",
        code: "CLOUDNEST_LOW_BALANCE",
        message: "Số dư ví CloudNest không đủ để cấp máy cho đơn đã thanh toán.",
        correlationId: "cloudnest-balance",
      });
      return failPreCheckout(attempt, "Số dư ví CloudNest không đủ");
    }
    await saveCost(attempt.id, orderItemId, quote.total.amount, null);
  } catch (error) {
    return failPreCheckout(attempt, cloudNestFailureNote(error));
  }

  const started = await prisma.cloudProvisionAttempt.updateMany({
    where: { id: attempt.id, status: "RUNNING", checkoutStartedAt: null },
    data: { checkoutStartedAt: new Date() },
  });
  if (started.count !== 1) return reconcileCloudNestProvision(orderItemId);
  let created;
  try {
    created = await provider.provision(input, attempt.idempotencyKey);
  } catch (error) {
    if (cloudNestOutcomeUnknown(error)) return mark(attempt, "UNKNOWN", "Chưa xác định kết quả đặt máy. Đối soát thủ công trên CloudNest.");
    return mark(attempt, "FAILED", cloudNestFailureNote(error), { checkoutStartedAt: null });
  }
  if (created.outcome === "unknown") {
    if (created.charged) await saveCost(attempt.id, orderItemId, created.charged.amount, created.orderId);
    return mark(attempt, "UNKNOWN", "CloudNest đã nhận đơn nhưng chưa xác nhận máy. Không đặt lại.", { providerOrderId: created.orderId });
  }

  await mark(attempt, "WAITING_MACHINE", "Máy đã đặt, đang chờ sẵn sàng", {
    providerOrderId: created.orderId,
    serviceName: created.machine.id,
  });
  await saveCost(attempt.id, orderItemId, created.charged.amount, created.orderId);
  await disableAutoRenew(provider, created.machine.id);
  return reconcileCloudNestProvision(orderItemId);
}

async function disableAutoRenew(provider: CloudProviderAdapter, id: string) {
  try {
    await provider.disableAutoRenew(id);
    await resolveCloudOpsAlerts(`cloudnest-autorenew:${id}`);
  } catch {
    await openCloudOpsAlert({
      level: "warn",
      code: "CLOUDNEST_AUTO_RENEW",
      message: "Chưa tắt được tự gia hạn trên CloudNest. Lượt đồng bộ sau sẽ thử lại.",
      correlationId: `cloudnest-autorenew:${id}`,
    });
  }
}

async function attachMachine(item: Item, machine: ProviderMachine, os: string, planCode: string) {
  const taken = await prisma.cloudResource.findFirst({
    where: { providerAccountId: CLOUDNEST_ID, providerResourceId: machine.id, cloudService: { orderItemId: { not: item.id } } },
    select: { id: true },
  });
  if (taken) throw new Error("Máy này đã gắn với dịch vụ khác");
  const expiresAt = machine.expiresAt!;
  const cost = item.cloudProvisionAttempt?.cost;
  const costVnd = cost ? vndCost(Math.round(cost.amountCents / 100)).costVnd : item.variant.costVnd;
  if (item.cloudService) {
    const linked = item.cloudService.resources[0];
    if (linked && linked.providerResourceId !== machine.id) throw new Error("Đơn đã gắn với máy khác");
    await prisma.cloudService.update({ where: { id: item.cloudService.id }, data: { expiresAt } });
    await prisma.cloudResource.updateMany({
      where: { cloudServiceId: item.cloudService.id },
      data: { ipv4: machine.ipv4, status: "SYNCED", providerState: cloudNestResourceState(machine), providerExpiresAt: expiresAt, lastSyncedAt: new Date() },
    });
    return item.cloudService.id;
  }
  const service = await prisma.cloudService.create({
    data: {
      orderItemId: item.id,
      orderId: item.orderId,
      userId: item.order.userId,
      customerEmail: item.order.email,
      sku: item.variant.sku,
      providerAccountId: CLOUDNEST_ID,
      planCode,
      osImage: os,
      datacenter: (await readCloudVnOrderConfig(item.id)).region,
      providerRef: item.cloudProvisionAttempt?.providerOrderId ?? null,
      status: "ACTIVE",
      salePriceVnd: item.unitPriceVnd,
      costVnd,
      startsAt: new Date(),
      expiresAt,
      resources: {
        create: {
          providerAccountId: CLOUDNEST_ID,
          providerResourceId: machine.id,
          hostname: cloudNestHostname(item.id),
          ipv4: machine.ipv4,
          region: (await readCloudVnOrderConfig(item.id)).region,
          osImage: os,
          status: "SYNCED",
          providerState: cloudNestResourceState(machine),
          providerExpiresAt: expiresAt,
          lastSyncedAt: new Date(),
        },
      },
    },
  });
  if (cost) {
    await recordCloudCostSnapshot({
      sku: item.variant.sku,
      salePriceVnd: item.unitPriceVnd,
      providerCurrency: "VND",
      providerAmountCents: cost.amountCents,
      cloudServiceId: service.id,
      orderItemId: item.id,
    }).catch(() => undefined);
  }
  return service.id;
}

export async function reconcileCloudNestProvision(orderItemId: string): Promise<CloudOpsProvisionResult> {
  const item = await loadItem(orderItemId);
  const attempt = item?.cloudProvisionAttempt;
  if (!item || !attempt || attempt.providerAccountId !== CLOUDNEST_ID) return result(orderItemId, "FAILED", "Chưa có lần cấp phát");
  if (attempt.status === "SUCCEEDED") {
    return result(orderItemId, "SUCCEEDED", null, attempt.serviceName, item.cloudService?.resources[0]?.ipv4 ?? null);
  }
  if (attempt.status === "RUNNING") {
    if (Date.now() - attempt.updatedAt.getTime() < STALE_MS) return result(orderItemId, "RUNNING", "Đang cấp phát", attempt.serviceName);
    await prisma.cloudProvisionAttempt.updateMany({
      where: { id: attempt.id, status: "RUNNING", updatedAt: attempt.updatedAt, checkoutStartedAt: attempt.checkoutStartedAt },
      data: attempt.checkoutStartedAt
        ? { status: "UNKNOWN", errorNote: "Cần đối soát sau khi bị gián đoạn" }
        : { status: "FAILED", errorNote: "Lần cấp phát bị gián đoạn trước khi đặt máy" },
    });
    const row = await prisma.cloudProvisionAttempt.findUniqueOrThrow({ where: { id: attempt.id } });
    return result(orderItemId, row.status, row.errorNote, row.serviceName);
  }
  if (!attempt.serviceName) {
    if (attempt.status === "UNKNOWN" || attempt.checkoutStartedAt) {
      if (await recoverCloudNestProvision(item, attempt)) return reconcileCloudNestProvision(orderItemId);
      return attempt.status === "UNKNOWN"
        ? result(orderItemId, "UNKNOWN", attempt.errorNote)
        : mark(attempt, "UNKNOWN", "Cần đối soát trước khi đặt lại");
    }
    return result(orderItemId, attempt.status, attempt.errorNote);
  }

  const waiting = async (status: string, note: string, ipv4: string | null = null) => {
    await prisma.cloudProvisionAttempt.updateMany({ where: { id: attempt.id, status: attempt.status }, data: { updatedAt: new Date() } });
    return result(orderItemId, status, note, attempt.serviceName, ipv4);
  };
  const provider = await cloudNestProvider();
  if (!provider) return waiting(attempt.status, "Tài khoản CloudNest chưa sẵn sàng");
  let machine: ProviderMachine;
  try {
    machine = await provider.readMachine(attempt.serviceName);
  } catch (error) {
    return waiting(attempt.status, cloudNestFailureNote(error));
  }
  if (machine.state === "error" || machine.state === "terminated") {
    await openCloudOpsAlert({
      level: "error",
      code: "CLOUDNEST_PROVISION_ERROR",
      message: `Máy CloudNest ${machine.code || machine.id} ở trạng thái ${machine.rawState}.`,
      correlationId: `cloudnest-provision:${attempt.id}`,
    });
    return mark(attempt, "WAITING_MACHINE", "CloudNest báo máy lỗi, cần kiểm tra");
  }
  if (machine.state !== "running" || !machine.ipv4 || !machine.expiresAt) {
    if (attempt.checkoutStartedAt && Date.now() - attempt.checkoutStartedAt.getTime() > WAIT_ALERT_MS) {
      await openCloudOpsAlert({
        level: "warn",
        code: "CLOUDNEST_PROVISION_SLOW",
        message: `Máy CloudNest ${machine.code || machine.id} chưa sẵn sàng sau 45 phút.`,
        correlationId: `cloudnest-provision:${attempt.id}`,
      });
    }
    return waiting("WAITING_MACHINE", "Máy đã đặt, đang chờ sẵn sàng", machine.ipv4 || null);
  }
  if (machine.autoRenew) await disableAutoRenew(provider, machine.id);

  const os = cloudOpsVnOsFromTitle(item.title, item.variant.sku);
  const mapping = await readMappedVnPlan(item.variant.sku);
  if (!os || !mapping) return mark(attempt, "UNKNOWN", "Đơn thiếu hệ điều hành hoặc ánh xạ gói");
  const access = await provider.readAccess(machine.id).catch(() => null);
  if (!access) return waiting("WAITING_MACHINE", "Đang chờ mật khẩu máy", machine.ipv4);

  let serviceId: string;
  try {
    serviceId = await attachMachine(item, machine, os, mapping.planCode);
  } catch (error) {
    const fresh = await prisma.cloudService.findUnique({ where: { orderItemId }, select: { id: true, resources: { select: { providerResourceId: true } } } });
    if (!fresh || !fresh.resources.some((row) => row.providerResourceId === machine.id)) {
      return mark(attempt, "UNKNOWN", error instanceof Error ? error.message : "Chưa gắn được máy vào dịch vụ");
    }
    serviceId = fresh.id;
  }
  const delivered = await deliverCloudNestAccess(
    orderItemId,
    cloudNestDeliveryRecord({
      orderItemId,
      ipv4: machine.ipv4,
      os,
      access,
      expiresAt: machine.expiresAt,
      datacenter: cloudVnRegionLabel((await readCloudVnOrderConfig(orderItemId)).region),
      machine,
    }),
  );
  if (!delivered) return waiting("WAITING_MACHINE", "Chưa có việc giao cho đơn", machine.ipv4);

  const done = await prisma.cloudProvisionAttempt.updateMany({
    where: { id: attempt.id, status: { not: "SUCCEEDED" } },
    data: { status: "SUCCEEDED", errorNote: null },
  });
  if (done.count === 1) {
    await resolveCloudOpsAlerts(`cloudnest-provision:${attempt.id}`);
    const operation = await beginCloudOperation({
      type: "PROVISION",
      idempotencyKey: `cloudops-provision:${orderItemId}`,
      actorSource: "WORKER",
      cloudServiceId: serviceId,
      orderId: item.orderId,
      orderItemId,
      providerResourceId: machine.id,
    });
    if (operation.status !== "SUCCEEDED") {
      await prisma.cloudOperation.update({ where: { id: operation.id }, data: { cloudServiceId: serviceId } });
      await finishCloudOperation(operation.id, { status: "SUCCEEDED", providerResourceId: machine.id, providerReference: attempt.providerOrderId });
    }
    await notifyCloudCustomer({
      userId: item.order.userId,
      email: item.order.email,
      title: `Máy VPS đã sẵn sàng — ${item.order.code}`,
      body: `Máy VPS của đơn ${item.order.code} đã sẵn sàng. Thông tin truy cập có trong Tài khoản KEYON.`,
      href: `/account/orders/${item.order.id}`,
      skipEmail: true,
    });
  }
  return result(orderItemId, "SUCCEEDED", null, machine.id, machine.ipv4);
}

/** Finds the machine created for an unclear order by the hostname KEYON sent at purchase. */
async function recoverCloudNestProvision(item: Item, attempt: CloudProvisionAttempt) {
  if (attempt.status !== "UNKNOWN" && attempt.status !== "WAITING_MACHINE") return false;
  const provider = await cloudNestProvider();
  if (!provider?.listMachines) return false;
  const hostname = cloudNestHostname(item.id);
  let matches: ProviderMachine[] = [];
  try {
    matches = (await provider.listMachines()).filter((machine) => machine.hostname.toLowerCase() === hostname);
  } catch {
    return false;
  }
  if (matches.length !== 1) {
    if (matches.length > 1) {
      await openCloudOpsAlert({
        level: "error",
        code: "CLOUDNEST_PROVISION_AMBIGUOUS",
        message: "Có nhiều máy CloudNest cùng hostname của một đơn. Cần gắn máy thủ công.",
        correlationId: `cloudnest-provision:${attempt.id}`,
      });
    }
    return false;
  }
  try {
    await linkCloudNestMachine(item.id, matches[0]!.id);
    return true;
  } catch {
    return false;
  }
}

/** Admin links a machine found on the CloudNest console to an unclear attempt. */
export async function linkCloudNestMachine(orderItemId: string, machineRef: string) {
  const item = await loadItem(orderItemId);
  const attempt = item?.cloudProvisionAttempt;
  if (!item || !attempt || attempt.providerAccountId !== CLOUDNEST_ID) throw new Error("Chưa có lần cấp phát");
  if (attempt.status !== "UNKNOWN" && attempt.status !== "WAITING_MACHINE") throw new Error("Chỉ gắn máy cho lần cấp phát chưa rõ kết quả");
  const provider = await cloudNestProvider();
  if (!provider) throw new Error("Tài khoản CloudNest chưa sẵn sàng");
  const machine = await provider.readMachine(machineRef.trim());
  const taken = await prisma.cloudResource.findFirst({
    where: { providerAccountId: CLOUDNEST_ID, providerResourceId: machine.id, cloudService: { orderItemId: { not: orderItemId } } },
    select: { id: true },
  });
  const otherAttempt = await prisma.cloudProvisionAttempt.findFirst({
    where: { providerAccountId: CLOUDNEST_ID, serviceName: machine.id, id: { not: attempt.id } },
    select: { id: true },
  });
  if (taken || otherAttempt) throw new Error("Máy này đã gắn với dịch vụ khác");
  if (item.cloudService) throw new Error("Đơn này đã gắn máy");
  if (machine.state === "terminated" || machine.state === "error") throw new Error("Máy CloudNest này không dùng được");
  const parsed = parseCloudOpsVnSku(item.variant.sku);
  if (!parsed) throw new Error("Đơn này không thuộc catalog cloud đang bán");
  const hostname = machine.hostname.toLowerCase();
  if (hostname.startsWith("keyon-") && hostname !== cloudNestHostname(orderItemId)) {
    throw new Error("Máy này được tạo cho một đơn khác");
  }
  if (machine.osFamily && machine.osFamily.toLowerCase() !== parsed.family) throw new Error("Hệ điều hành của máy không khớp đơn");
  if (machine.termMonths && machine.termMonths !== parsed.term) throw new Error("Chu kỳ của máy không khớp đơn");
  const os = cloudOpsVnOsFromTitle(item.title, item.variant.sku);
  const template = os ? cloudOpsVnOsTemplate(os) : null;
  if (template && machine.osTemplate && machine.osTemplate !== template) throw new Error("Hệ điều hành của máy không khớp đơn");
  const linked = await prisma.cloudProvisionAttempt.updateMany({
    where: { id: attempt.id, status: { in: ["UNKNOWN", "WAITING_MACHINE"] }, serviceName: attempt.serviceName },
    data: { status: "WAITING_MACHINE", errorNote: "Đã gắn máy thủ công", serviceName: machine.id },
  });
  if (linked.count !== 1) throw new Error("Lần cấp phát vừa thay đổi. Tải lại rồi thử lại.");
  return reconcileCloudNestProvision(orderItemId);
}

export async function queueCloudNestProvisionIntents() {
  const jobs = await prisma.fulfillmentJob.findMany({
    where: {
      status: "WAITING_HUMAN",
      order: { status: { in: ["PAID", "FULFILLING", "COMPLETED"] } },
      orderItem: {
        quantity: 1,
        variant: { sku: { in: [...CLOUDOPS_VN_SKUS] } },
        cloudRenewal: { is: null },
        cloudService: { is: null },
        cloudProvisionAttempt: { is: null },
      },
    },
    include: { order: { select: { status: true, paidAt: true, payments: { select: { status: true } } } } },
    orderBy: { createdAt: "asc" },
    take: 20,
  });
  for (const job of jobs) {
    if (!cloudOpsPaymentVerified(job.order)) continue;
    await prisma.cloudProvisionAttempt
      .create({
        data: {
          orderItemId: job.orderItemId,
          idempotencyKey: `cloudops-provision:${job.orderItemId}`,
          providerAccountId: CLOUDNEST_ID,
          status: "QUEUED",
        },
      })
      .catch(() => undefined);
  }
}

export async function runCloudNestProvisions(provision: (orderItemId: string) => Promise<CloudOpsProvisionResult>) {
  const provider = await cloudNestProvider();
  if (!provider) return 0;
  await queueCloudNestProvisionIntents();
  const open = await prisma.cloudProvisionAttempt.findMany({
    where: {
      providerAccountId: CLOUDNEST_ID,
      OR: [
        { status: { in: ["WAITING_MACHINE", "RUNNING"] } },
        { status: "UNKNOWN", updatedAt: { lt: new Date(Date.now() - RETRY_FAILED_MS) } },
      ],
    },
    orderBy: { updatedAt: "asc" },
    take: 20,
  });
  for (const row of open) {
    await reconcileCloudNestProvision(row.orderItemId).catch(async (error) => {
      log.warn({ err: error instanceof Error ? error.message : "reconcile failed", orderItemId: row.orderItemId }, "cloudnest reconcile failed");
      if (row.status !== "RUNNING") {
        await prisma.cloudProvisionAttempt.updateMany({ where: { id: row.id, status: row.status }, data: { updatedAt: new Date() } }).catch(() => undefined);
      }
    });
  }
  if (!cloudNestGateOpen(provider, "auto_provision") || !cloudNestGateOpen(provider, "provision")) return 0;
  const ready = await prisma.cloudProvisionAttempt.findMany({
    where: {
      providerAccountId: CLOUDNEST_ID,
      checkoutStartedAt: null,
      OR: [{ status: "QUEUED" }, { status: "FAILED", updatedAt: { lt: new Date(Date.now() - RETRY_FAILED_MS) } }],
      orderItem: { cloudRenewal: { is: null }, order: { status: { in: ["PAID", "FULFILLING", "COMPLETED"] } } },
    },
    orderBy: { updatedAt: "asc" },
    take: 10,
  });
  for (const row of ready) {
    try {
      const outcome = await provision(row.orderItemId);
      if (outcome.status === "FAILED") {
        await prisma.cloudProvisionAttempt.updateMany({
          where: { id: row.id, status: { in: ["QUEUED", "FAILED"] }, checkoutStartedAt: null },
          data: { status: "FAILED", errorNote: outcome.note ? clipNote(outcome.note) : row.errorNote, updatedAt: new Date() },
        });
      }
    } catch (error) {
      log.warn({ err: error instanceof Error ? error.message : "provision failed", orderItemId: row.orderItemId }, "cloudnest provision failed");
      await prisma.cloudProvisionAttempt
        .updateMany({
          where: { id: row.id, status: { in: ["QUEUED", "FAILED"] }, checkoutStartedAt: null },
          data: { status: "FAILED", errorNote: "Chưa cấp phát được máy" },
        })
        .catch(() => undefined);
    }
  }
  return ready.length;
}

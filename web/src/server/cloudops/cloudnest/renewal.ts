import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { childLogger } from "@/lib/logger";
import {
  CLOUDOPS_VN_DELETE_AFTER_DAYS,
  cloudOpsVnOsKnown,
  cloudOpsVnProviderChargeVnd,
  cloudOpsVnRenewSkus,
  cloudOpsVnSamePlan,
  cloudOpsVnTermDiscountPercent,
  parseCloudOpsVnSku,
} from "@/lib/cloudops-vn";
import { openCloudOpsAlert } from "@/server/cloudops/alerts";
import {
  CLOUDNEST_ID,
  DAY_MS,
  clipNote,
  cloudNestCostAcceptable,
  cloudNestFailureNote,
  cloudNestGateOpen,
  cloudNestOutcomeUnknown,
  cloudNestProvider,
  readCloudNestPlan,
  vnDate,
  vnDateLabel,
  vndCost,
} from "@/server/cloudops/cloudnest/common";
import { priceCloudVnSoldAddons, readCloudVnOrderConfig } from "@/server/cloudops/cloudnest/addons";
import { applyCloudNestMachineState, updateCloudNestDelivery } from "@/server/cloudops/cloudnest/delivery";
import { beginCloudOperation, finishCloudOperation } from "@/server/cloudops/operations";
import { cloudOpsPaymentVerified } from "@/server/cloudops/payment-gate";
import { recordCloudCostSnapshot } from "@/server/cloudops/pricing";
import type { CloudProviderAdapter, ProviderMachine, ProviderPlan } from "@/server/cloudops/providers/types";

const log = childLogger("cloudnest-renew");
const STALE_MS = 120_000;
const RETRY_FAILED_MS = 5 * 60_000;

type FinishRenewal = (renewalId: string, renewedUntil: Date) => Promise<void>;
type Notice = (input: {
  cloudServiceId: string;
  userId?: string | null;
  email: string;
  kind: string;
  expiresAt: Date;
  subject: string;
  text: string;
}) => Promise<boolean>;

export function cloudNestRenewEstimate(machine: ProviderMachine, sku: string, plan: ProviderPlan | null | undefined) {
  const parsed = parseCloudOpsVnSku(sku);
  if (!parsed) return null;
  const term = String(parsed.term);
  if (machine.termLocked && machine.termMonths !== parsed.term) return null;
  if (machine.renewPrice && (machine.termLocked || machine.termMonths === parsed.term)) return machine.renewPrice.amount;
  if (!machine.monthly) return null;
  const fixed = plan?.termPrices[term];
  if (fixed && plan?.monthly && plan.monthly.amount === machine.monthly.amount) return fixed;
  const discount = plan ? (plan.termDiscounts[term] ?? 0) : cloudOpsVnTermDiscountPercent(parsed.term);
  return Math.ceil((machine.monthly.amount * parsed.term * (100 - discount)) / 100);
}

export function cloudNestDeleteAfter(expiresAt: Date, machine?: ProviderMachine | null) {
  return machine?.deleteAfter ?? new Date(expiresAt.getTime() + CLOUDOPS_VN_DELETE_AFTER_DAYS * DAY_MS);
}

/** Renewal terms the customer may pick for this machine. */
export async function cloudNestRenewalChoices(service: { sku: string; resources: Array<{ providerResourceId: string }> }) {
  const skus = cloudOpsVnRenewSkus(service.sku);
  const provider = await cloudNestProvider();
  const resource = service.resources[0];
  if (!provider || !resource || !cloudNestGateOpen(provider, "renewal")) return [];
  try {
    const machine = await provider.readMachine(resource.providerResourceId);
    if (machine.state === "terminated") return [];
    return skus.filter((sku) => !machine.termLocked || parseCloudOpsVnSku(sku)?.term === machine.termMonths);
  } catch {
    return [];
  }
}

export async function assertCloudNestRenewalOrder(
  service: { sku: string; osImage: string; planCode: string; expiresAt: Date; orderItemId: string; resources: Array<{ providerResourceId: string }> },
  sku: string,
) {
  if (!cloudOpsVnSamePlan(service.sku, sku)) throw new AppError("Chọn thời hạn của đúng gói VPS đang dùng.", 400, "RENEW_PLAN");
  if (!cloudOpsVnOsKnown(sku, service.osImage)) throw new AppError("Máy thiếu hệ điều hành để gia hạn.", 409, "OS_REQUIRED");
  const provider = await cloudNestProvider();
  if (!provider || !cloudNestGateOpen(provider, "renewal")) {
    throw new AppError("Gia hạn cho máy này tạm thời chưa mở. Vui lòng liên hệ hỗ trợ.", 409, "RENEWAL_LIVE_OFF");
  }
  const resource = service.resources[0];
  if (!resource) throw new AppError("Máy chưa sẵn sàng để gia hạn.", 409, "SERVICE_NOT_READY");
  let machine: ProviderMachine;
  try {
    machine = await provider.readMachine(resource.providerResourceId);
  } catch {
    throw new AppError("Chưa kiểm tra được máy. Vui lòng thử lại sau.", 503, "PROVIDER_UNAVAILABLE");
  }
  if (machine.state === "terminated" || machine.state === "error") {
    throw new AppError("Máy không còn gia hạn được.", 409, "SERVICE_CANCELLED");
  }
  const parsed = parseCloudOpsVnSku(sku)!;
  if (machine.termLocked && machine.termMonths !== parsed.term) {
    throw new AppError("Máy này chỉ gia hạn được theo chu kỳ đang dùng.", 400, "RENEW_SKU");
  }
  const variant = await prisma.productVariant.findUnique({ where: { sku }, select: { priceVnd: true } });
  const plan = await readCloudNestPlan(provider, service.planCode).catch(() => undefined);
  const estimate = cloudNestRenewEstimate(machine, sku, plan);
  const addons = await readCloudVnOrderConfig(service.orderItemId);
  const priced = await priceCloudVnSoldAddons(sku, addons);
  const parsedRenew = parseCloudOpsVnSku(sku);
  const expected = parsedRenew && priced ? cloudOpsVnProviderChargeVnd(parsedRenew.plan, parsedRenew.term) + priced.chargeVnd : undefined;
  const salePriceVnd = variant && priced ? variant.priceVnd + priced.saleVnd : 0;
  if (!variant || !priced || estimate == null || !cloudNestCostAcceptable(sku, salePriceVnd, estimate, expected)) {
    await openCloudOpsAlert({
      level: "error",
      code: "CLOUDNEST_COST_HIGH",
      message: `Giá gia hạn CloudNest cho ${sku} vượt ngưỡng hoặc chưa đọc được.`,
      correlationId: `cloudnest-renew-cost:${sku}`,
    });
    throw new AppError("Gia hạn cho máy này tạm thời chưa mở. Vui lòng liên hệ hỗ trợ.", 409, "RENEW_UNAVAILABLE");
  }
  const balance = await provider.balance().catch(() => null);
  if (!balance || balance.amount < estimate) {
    await openCloudOpsAlert({
      level: "error",
      code: "CLOUDNEST_LOW_BALANCE",
      message: "Số dư ví CloudNest không đủ cho một lần gia hạn.",
      correlationId: "cloudnest-balance",
    });
    throw new AppError("Gia hạn cho máy này tạm thời chưa mở. Vui lòng liên hệ hỗ trợ.", 409, "RENEW_UNAVAILABLE");
  }
}

async function load(renewalId: string) {
  return prisma.cloudRenewal.findUnique({
    where: { id: renewalId },
    include: {
      orderItem: { include: { order: { include: { payments: { select: { status: true } } } } } },
      cloudService: { include: { resources: { take: 1 } } },
    },
  });
}
type Loaded = NonNullable<Awaited<ReturnType<typeof load>>>;

const opKey = (id: string) => `cloudops-renew:${id}`;

async function settle(renewal: Loaded, status: "FAILED" | "UNKNOWN", message: string) {
  await prisma.cloudRenewal.update({
    where: { id: renewal.id },
    data: { status, errorNote: clipNote(message), ...(status === "FAILED" ? { renewStartedAt: null } : {}) },
  });
  const op = await prisma.cloudOperation.findUnique({ where: { idempotencyKey: opKey(renewal.id) } });
  if (op && op.status !== "SUCCEEDED") {
    await finishCloudOperation(op.id, { status, safeErrorMessage: message, retryEligible: status === "FAILED" });
  }
}

async function complete(renewal: Loaded, until: Date, finish: FinishRenewal, provider: CloudProviderAdapter) {
  await finish(renewal.id, until);
  await updateCloudNestDelivery(renewal.cloudService.orderItemId, { expiresOn: vnDate(until) });
  const resource = renewal.cloudService.resources[0];
  if (resource) {
    const machine = await provider.readMachine(resource.providerResourceId).catch(() => null);
    if (machine) await applyCloudNestMachineState(resource.id, machine);
  }
  const fresh = await prisma.cloudRenewal.findUnique({ where: { id: renewal.id }, select: { amountCents: true } });
  await recordCloudCostSnapshot({
    sku: renewal.sku,
    salePriceVnd: renewal.orderItem.unitPriceVnd,
    providerCurrency: "VND",
    providerAmountCents: fresh?.amountCents ?? null,
    cloudServiceId: renewal.cloudServiceId,
    orderItemId: renewal.orderItemId,
    note: "Gia hạn VPS Việt Nam. Giá vốn gồm VAT nạp ví.",
  }).catch(() => undefined);
}

export async function reconcileCloudNestRenewal(renewalId: string, finish: FinishRenewal) {
  const renewal = await load(renewalId);
  if (!renewal || renewal.cloudService.providerAccountId !== CLOUDNEST_ID || renewal.status === "SUCCEEDED") return;
  if (renewal.status === "RENEWING" && Date.now() - renewal.updatedAt.getTime() < STALE_MS) return;
  const provider = await cloudNestProvider();
  const resource = renewal.cloudService.resources[0];
  if (!provider || !resource) return;
  try {
    const machine = await provider.readMachine(resource.providerResourceId);
    if (machine.expiresAt && machine.expiresAt.getTime() > renewal.previousExpiresAt.getTime() + 20 * DAY_MS) {
      await complete(renewal, machine.expiresAt, finish, provider);
      return;
    }
    if (renewal.status !== "UNKNOWN") await settle(renewal, "UNKNOWN", "Cần đối soát trước khi gia hạn lại");
  } catch (error) {
    log.warn({ err: cloudNestFailureNote(error), renewalId }, "cloudnest renewal reconcile failed");
  }
  // Rotate unclear renewals to the back of the sweep queue.
  await prisma.cloudRenewal.updateMany({ where: { id: renewal.id, status: "UNKNOWN" }, data: { updatedAt: new Date() } });
}

export async function renewPaidCloudNestService(renewalId: string, finish: FinishRenewal, force = false) {
  const renewal = await load(renewalId);
  if (!renewal || renewal.cloudService.providerAccountId !== CLOUDNEST_ID) return;
  if (!cloudOpsPaymentVerified(renewal.orderItem.order) || renewal.status === "SUCCEEDED") return;
  if (renewal.status === "UNKNOWN" || renewal.renewStartedAt) return reconcileCloudNestRenewal(renewalId, finish);
  const provider = await cloudNestProvider();
  if (!provider || !cloudNestGateOpen(provider, "renewal")) return;
  if (!force && renewal.status === "FAILED" && Date.now() - renewal.updatedAt.getTime() < RETRY_FAILED_MS) return;

  const claimed = await prisma.cloudRenewal.updateMany({
    where: {
      id: renewal.id,
      renewStartedAt: null,
      OR: [
        { status: { in: ["PAID", "FAILED"] } },
        { status: "RENEWING", updatedAt: { lt: new Date(Date.now() - STALE_MS) } },
      ],
    },
    data: { status: "RENEWING", errorNote: null },
  });
  if (claimed.count !== 1) return;
  const resource = renewal.cloudService.resources[0];
  const parsed = parseCloudOpsVnSku(renewal.sku);
  const op = await beginCloudOperation({
    type: "RENEW",
    idempotencyKey: opKey(renewal.id),
    actorSource: "WORKER",
    cloudServiceId: renewal.cloudServiceId,
    cloudResourceId: resource?.id,
    orderId: renewal.orderItem.orderId,
    orderItemId: renewal.orderItemId,
    providerResourceId: resource?.providerResourceId,
  });
  if (op.status === "SUCCEEDED") return reconcileCloudNestRenewal(renewal.id, finish);
  if (!resource || !parsed || !cloudOpsVnSamePlan(renewal.cloudService.sku, renewal.sku)) {
    return settle(renewal, "FAILED", "Máy hoặc gói gia hạn không hợp lệ");
  }

  try {
    const machine = await provider.readMachine(resource.providerResourceId);
    if (machine.state === "terminated") return settle(renewal, "FAILED", "Máy đã bị xóa trên CloudNest");
    if (machine.expiresAt && machine.expiresAt.getTime() > renewal.previousExpiresAt.getTime() + 20 * DAY_MS) {
      return settle(renewal, "UNKNOWN", "Hạn máy trên CloudNest đã dài hơn trước khi gia hạn");
    }
    const plan = await readCloudNestPlan(provider, renewal.cloudService.planCode).catch(() => undefined);
    const estimate = cloudNestRenewEstimate(machine, renewal.sku, plan);
    if (estimate == null) return settle(renewal, "FAILED", "CloudNest không nhận chu kỳ gia hạn này");
    const addons = await readCloudVnOrderConfig(renewal.cloudService.orderItemId);
    const priced = await priceCloudVnSoldAddons(renewal.sku, addons);
    const expected = priced ? cloudOpsVnProviderChargeVnd(parsed.plan, parsed.term) + priced.chargeVnd : undefined;
    if (!priced || !cloudNestCostAcceptable(renewal.sku, renewal.orderItem.unitPriceVnd, estimate, expected)) {
      return settle(renewal, "FAILED", `Giá gia hạn CloudNest ${estimate.toLocaleString("vi-VN")}đ vượt ngưỡng`);
    }
    const balance = await provider.balance();
    if (!balance || balance.amount < estimate) return settle(renewal, "FAILED", "Số dư ví CloudNest không đủ");
    const cost = vndCost(estimate);
    await prisma.cloudRenewal.update({
      where: { id: renewal.id },
      data: {
        providerServiceId: machine.id,
        currency: cost.currency,
        amountCents: cost.amountCents,
        priceText: cost.priceText,
        renewStartedAt: new Date(),
      },
    });
  } catch (error) {
    return settle(renewal, "FAILED", cloudNestFailureNote(error));
  }

  let renewed;
  try {
    renewed = await provider.renew(resource.providerResourceId, parsed.term, opKey(renewal.id));
  } catch (error) {
    if (cloudNestOutcomeUnknown(error)) return settle(renewal, "UNKNOWN", "Chưa xác định kết quả gia hạn trên CloudNest");
    return settle(renewal, "FAILED", cloudNestFailureNote(error));
  }
  const cost = vndCost(renewed.charged.amount);
  await prisma.cloudRenewal.update({
    where: { id: renewal.id },
    data: { currency: cost.currency, amountCents: cost.amountCents, priceText: cost.priceText },
  });
  await complete(renewal, renewed.expiresAt, finish, provider);
}

export async function runCloudNestRenewals(finish: FinishRenewal) {
  const provider = await cloudNestProvider();
  if (!provider) return 0;
  const rows = await prisma.cloudRenewal.findMany({
    where: {
      status: { in: ["PENDING_PAYMENT", "PAID", "RENEWING", "FAILED", "UNKNOWN"] },
      cloudService: { providerAccountId: CLOUDNEST_ID },
      orderItem: { order: { status: { in: ["PAID", "FULFILLING", "COMPLETED"] } } },
    },
    include: { orderItem: { include: { order: { include: { payments: { select: { status: true } } } } } } },
    orderBy: { updatedAt: "asc" },
    take: 30,
  });
  for (const row of rows) {
    if (!cloudOpsPaymentVerified(row.orderItem.order)) continue;
    if (row.status === "PENDING_PAYMENT") {
      await prisma.cloudRenewal.updateMany({ where: { id: row.id, status: "PENDING_PAYMENT" }, data: { status: "PAID" } });
    }
    await renewPaidCloudNestService(row.id, finish).catch((error) =>
      log.warn({ err: error instanceof Error ? error.message : "renew failed", renewalId: row.id }, "cloudnest renewal failed"),
    );
  }
  return rows.length;
}

export async function sendCloudNestReminders(notice: Notice) {
  const now = Date.now();
  const where = {
    providerAccountId: CLOUDNEST_ID,
    status: { in: ["ACTIVE" as const, "EXPIRED" as const] },
    expiresAt: { gt: new Date(now - CLOUDOPS_VN_DELETE_AFTER_DAYS * DAY_MS), lte: new Date(now + 7 * DAY_MS) },
    renewals: { none: { status: { in: ["PAID" as const, "RENEWING" as const, "UNKNOWN" as const] } } },
  };
  const load = (cursor?: string) =>
    prisma.cloudService.findMany({
      where,
      include: { resources: { take: 1 }, notices: { select: { kind: true, expiresAt: true } } },
      orderBy: { id: "asc" },
      take: 200,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
  const services = await load();
  for (let page = services; page.length === 200; ) {
    page = await load(page[page.length - 1]!.id);
    services.push(...page);
  }
  let sent = 0;
  for (const service of services) {
    if (service.resources[0]?.status === "MISSING") continue;
    const remaining = service.expiresAt.getTime() - now;
    const until = vnDateLabel(service.expiresAt);
    const deleteOn = vnDateLabel(cloudNestDeleteAfter(service.expiresAt));
    let kind: string;
    let subject: string;
    let text: string;
    if (remaining > 0) {
      kind = remaining <= DAY_MS ? "D1" : remaining <= 3 * DAY_MS ? "D3" : "D7";
      subject = `[KEYON] Máy VPS hết hạn ngày ${until}`;
      text = `Máy VPS của bạn hết hạn ngày ${until}. Gia hạn trước thời điểm này để máy không bị tạm ngưng.`;
    } else {
      const left = cloudNestDeleteAfter(service.expiresAt).getTime() - now;
      kind = left <= DAY_MS ? "DELETE_D1" : left <= 3 * DAY_MS ? "DELETE_D3" : "EXPIRED";
      subject = kind === "EXPIRED" ? `[KEYON] Máy VPS đã tạm ngưng` : `[KEYON] Máy VPS sắp bị xóa ngày ${deleteOn}`;
      text = `Máy VPS của bạn đã hết hạn ngày ${until} và đang tạm ngưng. Máy cùng dữ liệu sẽ bị xóa vào khoảng ngày ${deleteOn} nếu chưa gia hạn.`;
    }
    if (service.notices.some((row) => row.kind === kind && row.expiresAt.getTime() === service.expiresAt.getTime())) continue;
    const ok = await notice({
      cloudServiceId: service.id,
      userId: service.userId,
      email: service.customerEmail,
      kind,
      expiresAt: service.expiresAt,
      subject,
      text,
    });
    if (ok) sent += 1;
  }
  return sent;
}

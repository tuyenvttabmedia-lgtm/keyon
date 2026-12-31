import { audit } from "@/lib/audit";
import { decryptPayload, encryptPayload } from "@/lib/crypto";
import { prisma } from "@/lib/db";
import { childLogger } from "@/lib/logger";
import {
  CLOUDOPS_MANUAL_KIND,
  cloudOpsManualDisplayHint,
  isCloudOpsManualPayload,
  serializeCloudOpsManualRecord,
  type CloudOpsManualRecord,
} from "@/lib/cloudops-manual-delivery";
import { CLOUDOPS_VN_DELETE_AFTER_DAYS, CLOUDOPS_VN_REGION_LABEL, cloudOpsVnDesktopUser } from "@/lib/cloudops-vn";
import { DAY_MS, cloudNestHostname, syncCloudNestResource, vnDate, vnDateLabel } from "@/server/cloudops/cloudnest/common";
import { notifyCloudCustomer } from "@/server/cloudops/customer-notice";
import type { ProviderAccess, ProviderMachine } from "@/server/cloudops/providers/types";
import { refreshOrderCompletion } from "@/server/fulfillment/engine";
import { emailDeliveryReady } from "@/server/mail/templates";
import { enqueueEmail } from "@/server/queue";

const log = childLogger("cloudnest-delivery");

/** Access details the customer needs besides the main login. */
export function cloudNestDeliveryNote(os: string, machine?: Pick<ProviderMachine, "desktopUser" | "remotePort" | "extraIps"> | null) {
  const parts: string[] = [];
  const desktop = machine?.desktopUser || cloudOpsVnDesktopUser(os);
  if (machine?.remotePort) parts.push(`Cổng ${os.startsWith("Windows") ? "Remote Desktop" : "SSH"}: ${machine.remotePort}.`);
  if (desktop) parts.push(`Remote Desktop: cổng 3389, tài khoản ${desktop}, dùng chung mật khẩu với root. Tài khoản root chỉ dùng cho SSH.`);
  const extra = machine?.extraIps ?? [];
  if (extra.length) parts.push(`IPv4 thêm: ${extra.map((row) => row.ip).join(", ")}.`);
  return parts.join(" ");
}

export function cloudNestDeliveryRecord(input: {
  orderItemId: string;
  ipv4: string;
  os: string;
  access: ProviderAccess;
  expiresAt: Date;
  datacenter?: string;
  machine?: ProviderMachine;
}): CloudOpsManualRecord {
  return {
    kind: CLOUDOPS_MANUAL_KIND,
    serviceName: cloudNestHostname(input.orderItemId),
    ipv4: input.ipv4,
    os: input.os,
    datacenter: input.datacenter || CLOUDOPS_VN_REGION_LABEL,
    username: input.access.username,
    password: input.access.password,
    expiresOn: vnDate(input.expiresAt),
    note: cloudNestDeliveryNote(input.os, input.machine),
  };
}

/** Stores the encrypted access record once and closes the fulfillment job. */
export async function deliverCloudNestAccess(orderItemId: string, record: CloudOpsManualRecord) {
  const job = await prisma.fulfillmentJob.findFirst({
    where: { orderItemId },
    include: { order: true, orderItem: { include: { variant: true } } },
    orderBy: { createdAt: "asc" },
  });
  if (!job) return false;
  const payloadEnc = encryptPayload(serializeCloudOpsManualRecord(record));
  const created = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "FulfillmentJob" WHERE id = ${job.id} FOR UPDATE`;
    const existing = await tx.delivery.findFirst({ where: { orderItemId }, select: { id: true } });
    if (existing) return false;
    await tx.delivery.create({
      data: {
        orderItemId,
        fulfillmentJobId: job.id,
        deliverableType: job.orderItem.variant.deliverableType,
        payloadEnc,
        displayHint: cloudOpsManualDisplayHint(record),
      },
    });
    await tx.fulfillmentJob.update({
      where: { id: job.id },
      data: { status: "SUCCEEDED", finishedAt: new Date(), notes: "CloudOps tự bàn giao VPS" },
    });
    return true;
  });
  if (!created) {
    if (job.order.status !== "COMPLETED") await refreshOrderCompletion(job.orderId);
    return true;
  }
  await audit("cloudops.auto_delivery", "FulfillmentJob", job.id, null, { ipv4: record.ipv4 });
  await refreshOrderCompletion(job.orderId);
  const mail = emailDeliveryReady({
    orderCode: job.order.code,
    orderId: job.order.id,
    productTitle: job.orderItem.title,
    customerNote: record.note || null,
  });
  await enqueueEmail({ type: "delivery_notice", to: job.order.email, ...mail }).catch((err) =>
    log.warn({ err }, "cloudnest delivery email enqueue failed"),
  );
  return true;
}

export async function readCloudNestDelivery(orderItemId: string) {
  const delivery = await prisma.delivery.findFirst({ where: { orderItemId }, orderBy: { createdAt: "desc" } });
  if (!delivery) return null;
  try {
    const plain = decryptPayload(delivery.payloadEnc);
    if (!isCloudOpsManualPayload(plain)) return null;
    return { id: delivery.id, record: JSON.parse(plain) as CloudOpsManualRecord };
  } catch {
    return null;
  }
}

export async function updateCloudNestDelivery(orderItemId: string, patch: Partial<CloudOpsManualRecord>) {
  const current = await readCloudNestDelivery(orderItemId);
  if (!current) return false;
  const next = { ...current.record, ...patch, kind: CLOUDOPS_MANUAL_KIND } as CloudOpsManualRecord;
  await prisma.delivery.update({
    where: { id: current.id },
    data: { payloadEnc: encryptPayload(serializeCloudOpsManualRecord(next)), displayHint: cloudOpsManualDisplayHint(next) },
  });
  return true;
}

/** Stores the machine state and applies the side effects of a state change. */
export async function applyCloudNestMachineState(resourceId: string, machine: ProviderMachine) {
  const before = await prisma.cloudResource.findUniqueOrThrow({ where: { id: resourceId }, include: { cloudService: true } });
  const service = before.cloudService;
  if (machine.ipv4 && machine.ipv4 !== before.ipv4) await updateCloudNestDelivery(service.orderItemId, { ipv4: machine.ipv4 });
  const row = await syncCloudNestResource(resourceId, machine);
  if (machine.state === "suspended" && before.providerState !== "suspended") {
    const deleteOn = machine.deleteAfter ?? new Date(service.expiresAt.getTime() + CLOUDOPS_VN_DELETE_AFTER_DAYS * DAY_MS);
    await notifyCloudCustomer({
      userId: service.userId,
      email: service.customerEmail,
      title: `Máy VPS đã tạm ngưng — ${before.hostname || before.ipv4}`,
      body: `Máy VPS của bạn đang tạm ngưng. Máy và dữ liệu sẽ bị xóa vào khoảng ngày ${vnDateLabel(deleteOn)} nếu chưa được khôi phục.`,
      href: `/account/assets#suspended-${service.id}-${service.expiresAt.getTime()}`,
    });
  }
  return row;
}
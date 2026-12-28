import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { decryptPayload } from "@/lib/crypto";
import {
  cloudOpsOrderFamily,
  cloudOpsOrderPlanCode,
  cloudOpsOrderSkuIn,
  isCloudOpsOrderSku,
} from "@/lib/cloudops-order";
import { cloudOpsVpsDatacenterCodeFromLabel } from "@/lib/cloudops-regions";
import { cloudOpsDatacenterCodeFromOrderTitle } from "@/lib/cloudops-manual-delivery";
import {
  isCloudOpsManualPayload,
  type CloudOpsManualRecord,
} from "@/lib/cloudops-manual-delivery";

const PROVIDER_ACCOUNT_ID = "cloudops-ovh-we";

function expiresAtFromDate(expiresOn: string): Date {
  return new Date(`${expiresOn}T23:59:59.000Z`);
}

function serviceStatus(expiresAt: Date): "ACTIVE" | "EXPIRED" {
  return expiresAt.getTime() < Date.now() ? "EXPIRED" : "ACTIVE";
}

/** Refuses a provider service that belongs to another order or differs from the one provisioned for this order. */
export async function assertCloudOpsHandoffOwner(orderItemId: string, serviceName: string) {
  const taken = await prisma.cloudResource.findFirst({
    where: {
      providerAccountId: PROVIDER_ACCOUNT_ID,
      providerResourceId: serviceName,
      cloudService: { orderItemId: { not: orderItemId } },
    },
    select: { id: true },
  });
  if (taken) throw new AppError("Dịch vụ này đã gắn với đơn khác", 409, "CLOUDOPS_RESOURCE_TAKEN");
  const attempt = await prisma.cloudProvisionAttempt.findUnique({
    where: { orderItemId },
    select: { serviceName: true, status: true },
  });
  if (attempt?.serviceName && attempt.serviceName !== serviceName) {
    throw new AppError(`Đơn này đã được cấp phát dịch vụ ${attempt.serviceName}`, 409, "CLOUDOPS_RESOURCE_MISMATCH");
  }
  if (attempt?.status === "RUNNING" || (attempt?.status === "WAITING_MACHINE" && !attempt.serviceName)) {
    throw new AppError("Lần cấp phát của đơn này chưa đối soát xong", 409, "CLOUDOPS_PROVISION_OPEN");
  }
}

export async function recordCloudOpsHandoff(input: {
  orderItemId: string;
  record: CloudOpsManualRecord;
  verified?: { hostname: string } | null;
}) {
  const item = await prisma.orderItem.findUnique({
    where: { id: input.orderItemId },
    include: {
      order: true,
      variant: true,
      cloudRenewal: { select: { id: true } },
    },
  });
  if (!item || !isCloudOpsOrderSku(item.variant.sku) || item.cloudRenewal) return null;

  const orderFamily = cloudOpsOrderFamily(item.variant.sku);
  const family = orderFamily === "dedicated" ? "DEDICATED" : orderFamily === "hosting" ? "HOSTING" : "VPS";
  const kind = orderFamily === "dedicated" ? "DEDICATED_SERVER" : orderFamily === "hosting" ? "HOSTING" : "VPS";
  const datacenter =
    orderFamily === "hosting"
      ? "HOSTING"
      : cloudOpsVpsDatacenterCodeFromLabel(input.record.datacenter) ??
        cloudOpsDatacenterCodeFromOrderTitle(item.title);
  const expiresAt = expiresAtFromDate(input.record.expiresOn);
  const status = serviceStatus(expiresAt);
  const state = input.verified
    ? {
        status: "SYNCED" as const,
        providerState: "running",
        hostname: input.verified.hostname || input.record.serviceName,
        lastSyncedAt: new Date(),
        syncNote: null,
      }
    : { status: "RECORDED" as const, providerState: null, syncNote: null };
  const existing = await prisma.cloudService.findUnique({
    where: { orderItemId: item.id },
    include: { resources: true },
  });

  if (input.verified) {
    await prisma.cloudProvisionAttempt.updateMany({
      where: { orderItemId: item.id, status: { in: ["UNKNOWN", "WAITING_MACHINE", "FAILED", "QUEUED"] } },
      data: { status: "SUCCEEDED", serviceName: input.record.serviceName, errorNote: null },
    });
  }

  if (existing) {
    await prisma.cloudService.update({
      where: { id: existing.id },
      data: {
        family,
        osImage: input.record.os,
        status,
        expiresAt,
      },
    });
    const resource = existing.resources[0];
    if (resource) {
      await prisma.cloudResource.update({
        where: { id: resource.id },
        data: {
          kind,
          providerResourceId: input.record.serviceName,
          ipv4: input.record.ipv4,
          osImage: input.record.os,
          region: datacenter,
          ...state,
        },
      });
    }
    return existing.id;
  }

  const created = await prisma.cloudService.create({
    data: {
      orderItemId: item.id,
      orderId: item.orderId,
      userId: item.order.userId,
      customerEmail: item.order.email,
      sku: item.variant.sku,
      family,
      planCode: cloudOpsOrderPlanCode(item.variant.sku) ?? item.variant.sku,
      osImage: input.record.os,
      datacenter: datacenter,
      status,
      salePriceVnd: item.unitPriceVnd,
      costVnd: item.variant.costVnd,
      startsAt: new Date(),
      expiresAt,
      resources: {
        create: {
          providerAccountId: PROVIDER_ACCOUNT_ID,
          providerResourceId: input.record.serviceName,
          kind,
          ipv4: input.record.ipv4,
          region: datacenter,
          osImage: input.record.os,
          ...state,
        },
      },
    },
  });
  return created.id;
}

export async function backfillCloudOpsHandoffs() {
  const deliveries = await prisma.delivery.findMany({
    where: {
      orderItem: {
        variant: { sku: cloudOpsOrderSkuIn() },
        cloudService: null,
        cloudRenewal: null,
      },
    },
    include: { orderItem: { include: { variant: true } } },
    take: 50,
  });

  for (const delivery of deliveries) {
    let plain = "";
    try {
      plain = decryptPayload(delivery.payloadEnc);
    } catch {
      continue;
    }
    if (!isCloudOpsManualPayload(plain)) continue;
    const record = JSON.parse(plain) as CloudOpsManualRecord;
    if (!record.serviceName || !record.ipv4 || !record.expiresOn) continue;
    await recordCloudOpsHandoff({
      orderItemId: delivery.orderItemId,
      record,
    }).catch(() => null);
  }
}

import { prisma } from "@/lib/db";
import { decryptPayload } from "@/lib/crypto";
import {
  cloudOpsOrderPlanCode,
  cloudOpsOrderSkuIn,
  isCloudOpsHostingSku,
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

export async function recordCloudOpsHandoff(input: {
  orderItemId: string;
  record: CloudOpsManualRecord;
}) {
  const item = await prisma.orderItem.findUnique({
    where: { id: input.orderItemId },
    include: {
      order: true,
      variant: true,
    },
  });
  if (!item || !isCloudOpsOrderSku(item.variant.sku) || isCloudOpsHostingSku(item.variant.sku)) return null;

  const datacenter =
    cloudOpsVpsDatacenterCodeFromLabel(input.record.datacenter) ??
    cloudOpsDatacenterCodeFromOrderTitle(item.title);
  const expiresAt = expiresAtFromDate(input.record.expiresOn);
  const status = serviceStatus(expiresAt);
  const existing = await prisma.cloudService.findUnique({
    where: { orderItemId: item.id },
    include: { resources: true },
  });

  if (existing) {
    await prisma.cloudService.update({
      where: { id: existing.id },
      data: {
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
          providerResourceId: input.record.serviceName,
          ipv4: input.record.ipv4,
          osImage: input.record.os,
          region: datacenter,
          status: "RECORDED",
          providerState: null,
          syncNote: null,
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
          ipv4: input.record.ipv4,
          region: datacenter,
          osImage: input.record.os,
          status: "RECORDED",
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
    });
  }
}

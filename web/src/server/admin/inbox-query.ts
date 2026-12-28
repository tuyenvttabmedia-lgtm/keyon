import "server-only";

import { prisma } from "@/lib/db";
import {
  deriveInboxPriority,
  INBOX_OVERDUE_MS,
  type InboxCompletedRow,
  type InboxJobRow,
  type InboxKpi,
  waitingLabelFromMs,
} from "@/lib/admin-inbox";
import { receiveFromDeliverable } from "@/storefront/lib/customer-labels";
import {
  latestCommercialRef,
} from "@/server/admin/commercial-ref";
import { isManualOpsDistributor } from "@/lib/distributor-po";
import { isCloudOpsLiveSku } from "@/lib/cloudops-order";
import { isCloudOpsVnSku } from "@/lib/cloudops-vn";
import type { DeliverableType } from "@prisma/client";

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function isPax8Job(strategy: string, supplierName: string | null) {
  if (strategy === "SEMI_AUTOMATED") return true;
  if (supplierName && /pax8/i.test(supplierName)) return true;
  return false;
}

export async function loadInboxWorkspace(): Promise<{
  jobs: InboxJobRow[];
  kpi: InboxKpi;
  completed: InboxCompletedRow[];
}> {
  const now = Date.now();
  const todayStart = startOfToday();

  // Keep include shallow — notes fetched separately (avoids nested-relation
  // validation issues on stale Prisma singletons during Next.dev HMR).
  const [rawJobs, completedToday, completedJobs] = await Promise.all([
    prisma.fulfillmentJob.findMany({
      where: {
        status: {
          in: [
            "WAITING_HUMAN",
            "WAITING_STOCK",
            "QUEUED",
            "PROCESSING",
            "FAILED",
          ],
        },
      },
      orderBy: { createdAt: "asc" },
      take: 100,
      include: {
        order: true,
        orderItem: {
          include: {
            variant: {
              include: { product: true, supplier: true },
            },
          },
        },
      },
    }),
    prisma.fulfillmentJob.count({
      where: {
        status: "SUCCEEDED",
        finishedAt: { gte: todayStart },
      },
    }),
    prisma.fulfillmentJob.findMany({
      where: {
        status: "SUCCEEDED",
        finishedAt: { gte: todayStart },
      },
      orderBy: { finishedAt: "desc" },
      take: 30,
      include: {
        order: { select: { id: true, code: true, email: true } },
        orderItem: {
          select: {
            title: true,
            variant: { select: { product: { select: { name: true } } } },
            deliveries: {
              orderBy: { createdAt: "desc" },
              take: 1,
              select: { customerNote: true },
            },
          },
        },
      },
    }),
  ]);

  const completed: InboxCompletedRow[] = completedJobs.map((job) => ({
    jobId: job.id,
    orderId: job.order.id,
    orderCode: job.order.code,
    orderEmail: job.order.email,
    productName: job.orderItem.variant.product.name || job.orderItem.title,
    finishedAt: (job.finishedAt ?? job.updatedAt).toISOString(),
    hasCustomerNote: Boolean(job.orderItem.deliveries[0]?.customerNote?.trim()),
  }));

  const orderIds = [...new Set(rawJobs.map((j) => j.orderId))];
  const notesByOrder = new Map<
    string,
    {
      id: string;
      body: string;
      createdAt: Date;
      author: { email: string; name: string | null } | null;
    }[]
  >();

  if (orderIds.length > 0) {
    try {
      const notes = await prisma.orderNote.findMany({
        where: { orderId: { in: orderIds } },
        orderBy: { createdAt: "desc" },
        include: {
          author: { select: { email: true, name: true } },
        },
      });
      for (const n of notes) {
        const list = notesByOrder.get(n.orderId) ?? [];
        if (list.length < 10) {
          list.push({
            id: n.id,
            body: n.body,
            createdAt: n.createdAt,
            author: n.author,
          });
          notesByOrder.set(n.orderId, list);
        }
      }
    } catch {
      // OrderNote table/client not ready — workspace still works without notes
    }
  }

  const provisionByItem = new Map<
    string,
    { status: string; note: string | null; serviceName: string | null; ipv4: string | null }
  >();
  const pilotItemIds = rawJobs
    .filter((job) => isCloudOpsLiveSku(job.orderItem.variant.sku))
    .map((job) => job.orderItemId);
  const renewalItemIds = new Set<string>();
  if (pilotItemIds.length > 0) {
    const renewals = await prisma.cloudRenewal.findMany({
      where: { orderItemId: { in: pilotItemIds } },
      select: { orderItemId: true },
    });
    for (const renewal of renewals) renewalItemIds.add(renewal.orderItemId);
  }
  if (pilotItemIds.length > 0) {
    const attempts = await prisma.cloudProvisionAttempt.findMany({
      where: { orderItemId: { in: pilotItemIds } },
      include: {
        orderItem: {
          include: { cloudService: { include: { resources: { take: 1 } } } },
        },
      },
    });
    for (const attempt of attempts) {
      provisionByItem.set(attempt.orderItemId, {
        status: attempt.status,
        note: attempt.errorNote,
        serviceName:
          attempt.serviceName ??
          attempt.orderItem.cloudService?.resources[0]?.providerResourceId ??
          null,
        ipv4: attempt.orderItem.cloudService?.resources[0]?.ipv4 ?? null,
      });
    }
  }

  const jobs: InboxJobRow[] = rawJobs.map((job) => {
    const variant = job.orderItem.variant;
    const deliverableType = variant.deliverableType;
    const receive = receiveFromDeliverable(deliverableType as DeliverableType);
    const waitingMs = Math.max(0, now - job.createdAt.getTime());
    const overdue =
      waitingMs >= INBOX_OVERDUE_MS &&
      ["WAITING_HUMAN", "WAITING_STOCK", "FAILED"].includes(job.status);
    const priority = deriveInboxPriority({
      status: job.status,
      waitingMs,
    });
    const supplier = variant.supplier;
    const supplierName = supplier?.name ?? null;
    const pax8 = isPax8Job(job.strategy, supplierName);
    const manualOpsDist = isManualOpsDistributor({
      supplierType: supplier?.supplierType ?? null,
      integrationMode: supplier?.integrationMode ?? null,
    });
    const orderNotes = notesByOrder.get(job.orderId) ?? [];
    const commercial = latestCommercialRef(orderNotes);

    return {
      id: job.id,
      status: job.status,
      strategy: job.strategy,
      notes: job.notes,
      createdAt: job.createdAt.toISOString(),
      startedAt: job.startedAt?.toISOString() ?? null,
      orderId: job.orderId,
      orderCode: job.order.code,
      orderEmail: job.order.email,
      orderPaidAt: job.order.paidAt?.toISOString() ?? null,
      orderCreatedAt: job.order.createdAt.toISOString(),
      productName: variant.product.name,
      variantName: variant.name,
      variantSku: variant.sku,
      orderTitle: job.orderItem.title,
      isCloudOpsPilot: isCloudOpsLiveSku(variant.sku),
      isCloudOpsRenewal: renewalItemIds.has(job.orderItemId),
      orderItemId: job.orderItemId,
      provisionStatus: provisionByItem.get(job.orderItemId)?.status ?? null,
      provisionNote: provisionByItem.get(job.orderItemId)?.note ?? null,
      provisionServiceName: provisionByItem.get(job.orderItemId)?.serviceName ?? null,
      provisionIpv4: provisionByItem.get(job.orderItemId)?.ipv4 ?? null,
      deliverableType,
      receiveLabel: receive.label,
      quantity: job.orderItem.quantity,
      supplierId: supplier?.id ?? null,
      supplierName,
      supplierType: supplier?.supplierType ?? null,
      supplierIntegrationMode: supplier?.integrationMode ?? null,
      supplierContactEmail: supplier?.contactEmail ?? null,
      isManualOpsDistributor: manualOpsDist,
      isPax8: pax8,
      commercialPo: commercial?.poNumber || null,
      commercialContract: commercial?.contractRef || null,
      priority,
      waitingMs,
      waitingLabel: waitingLabelFromMs(waitingMs, job.createdAt),
      overdue,
      actionable: ["WAITING_HUMAN", "WAITING_STOCK", "FAILED"].includes(
        job.status,
      ),
      hasUsageGuide: Boolean(variant.product.usageGuideHtml?.trim()),
      instruction: renewalItemIds.has(job.orderItemId)
        ? "Đơn gia hạn. Máy được gia hạn sau khi thanh toán. Không cấp phát máy mới và không ghi lại mật khẩu."
        : isCloudOpsVnSku(variant.sku)
          ? "VPS Việt Nam. Hệ thống tự bàn giao khi máy sẵn sàng. Không đưa mật khẩu vào ghi chú."
          : isCloudOpsLiveSku(variant.sku)
          ? "Bấm cấp phát để đặt đúng một máy. Khi máy có IP, ghi tài khoản và mật khẩu để giao khách. Không đưa mật khẩu vào ghi chú."
          : job.notes,
      notesList: orderNotes.map((n) => ({
        id: n.id,
        body: n.body,
        createdAt: n.createdAt.toISOString(),
        authorLabel: n.author?.name || n.author?.email || "Staff",
      })),
    };
  });

  jobs.sort((a, b) => {
    const rank = { high: 0, normal: 1, low: 2 };
    const d = rank[a.priority] - rank[b.priority];
    if (d !== 0) return d;
    return b.waitingMs - a.waitingMs;
  });

  const kpi: InboxKpi = {
    waiting: jobs.filter((j) => j.status === "WAITING_HUMAN").length,
    overdue: jobs.filter((j) => j.overdue).length,
    manual: jobs.filter((j) => j.strategy === "MANUAL").length,
    distributorManual: jobs.filter((j) => j.isManualOpsDistributor).length,
    pax8: jobs.filter((j) => j.isPax8).length,
    completedToday,
  };

  return { jobs, kpi, completed };
}

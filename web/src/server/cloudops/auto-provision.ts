import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { CLOUDOPS_PILOT_SKUS, isCloudOpsPilotSku } from "@/lib/cloudops-pilot";
import { childLogger } from "@/lib/logger";
import { cloudOpsAutoProvisionEnabled, cloudOpsLiveProvisionEnabled } from "@/server/cloudops/gates";
import { cloudOpsPaymentVerified } from "@/server/cloudops/payment-gate";
import {
  provisionPaidCloudOrder,
  queuePaidCloudProvisionIntents,
  reconcileOpenCloudProvisions,
} from "@/server/cloudops/provision";
import { enqueueCloudOpsSweep } from "@/server/queue";

const log = childLogger("cloudops-auto");
const RETRY_FAILED_MS = 60_000;

export { cloudOpsAutoProvisionEnabled };

function canAutoStart(attempt: { status: string; checkoutStartedAt: Date | null; updatedAt: Date } | null) {
  if (!attempt) return true;
  if (attempt.status === "QUEUED") return true;
  if (attempt.status === "FAILED" && !attempt.checkoutStartedAt) {
    return Date.now() - attempt.updatedAt.getTime() >= RETRY_FAILED_MS;
  }
  return false;
}

export async function runPaidCloudAutoProvisions() {
  if (!cloudOpsAutoProvisionEnabled() || !cloudOpsLiveProvisionEnabled()) {
    return { enabled: false, started: 0 };
  }

  const jobs = await prisma.fulfillmentJob.findMany({
    where: {
      status: "WAITING_HUMAN",
      order: { status: { in: ["PAID", "FULFILLING", "COMPLETED"] } },
      orderItem: {
        quantity: 1,
        variant: { sku: { in: [...CLOUDOPS_PILOT_SKUS] } },
      },
    },
    include: {
      order: {
        select: {
          id: true,
          status: true,
          paidAt: true,
          payments: { select: { status: true } },
        },
      },
      orderItem: {
        include: {
          variant: { select: { sku: true } },
          cloudProvisionAttempt: true,
          cloudRenewal: { select: { id: true } },
          cloudService: { include: { resources: { take: 1 } } },
        },
      },
    },
    orderBy: { createdAt: "asc" },
    take: 10,
  });

  let started = 0;
  for (const job of jobs) {
    const item = job.orderItem;
    if (!isCloudOpsPilotSku(item.variant.sku) || item.quantity !== 1) continue;
    if (item.cloudRenewal) continue;
    if (item.cloudService?.resources[0]) continue;
    if (!cloudOpsPaymentVerified(job.order)) continue;
    if (!canAutoStart(item.cloudProvisionAttempt)) continue;

    if (!item.cloudProvisionAttempt) {
      try {
        await prisma.cloudProvisionAttempt.create({
          data: {
            orderItemId: item.id,
            idempotencyKey: `cloudops-provision:${item.id}`,
            status: "QUEUED",
          },
        });
      } catch {
        // Another worker or admin click already created the attempt.
      }
    }

    try {
      const result = await provisionPaidCloudOrder(item.id);
      started += 1;
      await audit("cloudops.auto_provision", "FulfillmentJob", job.id, null, {
        status: result.status,
        serviceName: result.serviceName,
        ipv4: result.ipv4,
      });
    } catch (error) {
      log.warn(
        { err: error instanceof Error ? error.message : "auto provision failed", orderItemId: item.id },
        "cloudops auto provision failed",
      );
    }
  }

  return { enabled: true, started };
}

export function startCloudOpsAutoProvisionSweeper() {
  const everyMs = Number(process.env.CLOUDOPS_AUTO_PROVISION_MS ?? 30_000);
  if (!Number.isFinite(everyMs) || everyMs <= 0) return () => {};

  const tick = () => {
    void enqueueCloudOpsSweep().catch((err) => log.warn({ err }, "cloudops queue enqueue failed"));
    void reconcileOpenCloudProvisions()
      .then(() => queuePaidCloudProvisionIntents())
      .then(() => runPaidCloudAutoProvisions())
      .then((result) => {
        if (!result.enabled || result.started === 0) return;
        log.info({ started: result.started }, "cloudops auto provision");
      })
      .catch((err) => log.warn({ err }, "cloudops auto provision sweep failed"));
  };

  tick();
  const timer = setInterval(tick, everyMs);
  timer.unref?.();
  return () => clearInterval(timer);
}

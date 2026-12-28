import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { CLOUDOPS_ORDER_SKUS, isCloudOpsOrderSku } from "@/lib/cloudops-order";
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
const RETRY_MAX_MS = 30 * 60_000;

export { cloudOpsAutoProvisionEnabled };

/** Backs off as a failure ages, up to one retry every 30 minutes. */
function retryDelay(attempt: { createdAt: Date; updatedAt: Date }) {
  const age = attempt.updatedAt.getTime() - attempt.createdAt.getTime();
  return Math.min(RETRY_MAX_MS, Math.max(RETRY_FAILED_MS, age));
}

function canAutoStart(attempt: { status: string; checkoutStartedAt: Date | null; createdAt: Date; updatedAt: Date } | null) {
  if (!attempt) return true;
  if (attempt.status === "QUEUED") return true;
  if (attempt.status === "FAILED" && !attempt.checkoutStartedAt) {
    return Date.now() - attempt.updatedAt.getTime() >= retryDelay(attempt);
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
        variant: { sku: { in: [...CLOUDOPS_ORDER_SKUS] } },
        cloudRenewal: { is: null },
        cloudService: { is: null },
        OR: [
          { cloudProvisionAttempt: { is: null } },
          { cloudProvisionAttempt: { status: "QUEUED", checkoutStartedAt: null } },
          {
            cloudProvisionAttempt: {
              status: "FAILED",
              checkoutStartedAt: null,
              updatedAt: { lt: new Date(Date.now() - RETRY_FAILED_MS) },
            },
          },
        ],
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
    take: 100,
  });

  let started = 0;
  for (const job of jobs) {
    if (started >= 10) break;
    const item = job.orderItem;
    if (!isCloudOpsOrderSku(item.variant.sku) || item.quantity !== 1) continue;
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
      if (result.status === "FAILED") {
        // A failure before the attempt was claimed must still back off.
        await prisma.cloudProvisionAttempt.updateMany({
          where: { orderItemId: item.id, status: { in: ["QUEUED", "FAILED"] }, checkoutStartedAt: null },
          data: { status: "FAILED", errorNote: result.note?.slice(0, 180) ?? null },
        });
      }
      await audit("cloudops.auto_provision", "FulfillmentJob", job.id, null, {
        status: result.status,
        serviceName: result.serviceName,
        ipv4: result.ipv4,
      });
    } catch (error) {
      await prisma.cloudProvisionAttempt
        .updateMany({
          where: { orderItemId: item.id, status: { in: ["QUEUED", "FAILED"] }, checkoutStartedAt: null },
          data: { status: "FAILED", errorNote: (error instanceof Error ? error.message : "Cấp phát lỗi").slice(0, 180) },
        })
        .catch(() => undefined);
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

  let running = false;
  const tick = () => {
    void enqueueCloudOpsSweep().catch((err) => log.warn({ err }, "cloudops queue enqueue failed"));
    if (running) return;
    running = true;
    const warn = (err: unknown) => log.warn({ err }, "cloudops auto provision sweep failed");
    void reconcileOpenCloudProvisions()
      .catch(warn)
      .then(() => queuePaidCloudProvisionIntents())
      .catch(warn)
      .then(() => runPaidCloudAutoProvisions())
      .then((result) => {
        if (!result.enabled || result.started === 0) return;
        log.info({ started: result.started }, "cloudops auto provision");
      })
      .catch(warn)
      .finally(() => {
        running = false;
      });
  };

  tick();
  const timer = setInterval(tick, everyMs);
  timer.unref?.();
  return () => clearInterval(timer);
}

import { startWorkers } from "../src/server/queue/workers";
import { closeQueueResources } from "../src/server/queue";
import { shutdownWorkerRuntime } from "../src/server/queue/shutdown";
import { startLicenseTtlSweeper } from "../src/server/license-pool/ttl-worker";
import { startPaymentAbandonSweeper } from "../src/server/payment/abandon";
import { startCloudOpsAutoProvisionSweeper } from "../src/server/cloudops/auto-provision";
import { startCloudOpsSyncSweeper } from "../src/server/cloudops/sync-worker";
import { startCloudOpsRenewalSweeper } from "../src/server/cloudops/renewal";
import { startCloudNestSweeper } from "../src/server/cloudops/cloudnest/sync";
import { writeWorkerHeartbeat } from "../src/server/monitoring";
import { prisma } from "../src/lib/db";
import { childLogger } from "../src/lib/logger";

const log = childLogger("worker-boot");

const workers = startWorkers();
const stoppers = [
  startLicenseTtlSweeper(),
  startPaymentAbandonSweeper(),
  startCloudOpsSyncSweeper(),
  startCloudOpsAutoProvisionSweeper(),
  startCloudOpsRenewalSweeper(),
  startCloudNestSweeper(),
];

const HEARTBEAT_MS = Number(process.env.WORKER_HEARTBEAT_MS ?? 15_000);
void writeWorkerHeartbeat().catch((err) => log.warn({ err }, "heartbeat init failed"));
const hb = setInterval(() => {
  void writeWorkerHeartbeat().catch((err) => log.warn({ err }, "heartbeat failed"));
}, HEARTBEAT_MS);
hb.unref?.();

log.info("KEYON worker process ready (queues + license TTL + payment abandon + cloudops sync + auto provision + renewal + heartbeat)");

let shuttingDown = false;
const SHUTDOWN_TIMEOUT_MS = Number(process.env.WORKER_SHUTDOWN_TIMEOUT_MS ?? 20_000);

async function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  log.info({ signal }, "worker shutdown started");
  await shutdownWorkerRuntime({
    stopAccepting: [
      () => clearInterval(hb),
      ...stoppers,
    ],
    closeWorkers: async () => {
      await Promise.all([
        workers.paymentWorker.close(),
        workers.fulfillmentWorker.close(),
        workers.emailWorker.close(),
        workers.cloudOpsWorker.close(),
      ]);
    },
    closeResources: async () => {
      await closeQueueResources();
      await prisma.$disconnect();
    },
    timeoutMs: Number.isFinite(SHUTDOWN_TIMEOUT_MS) && SHUTDOWN_TIMEOUT_MS > 0 ? SHUTDOWN_TIMEOUT_MS : 20_000,
    exit: (code) => process.exit(code),
  });
}

process.on("SIGINT", () => {
  void shutdown("SIGINT");
});
process.on("SIGTERM", () => {
  void shutdown("SIGTERM");
});

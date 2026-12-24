import { startWorkers } from "../src/server/queue/workers";
import { startLicenseTtlSweeper } from "../src/server/license-pool/ttl-worker";
import { startPaymentAbandonSweeper } from "../src/server/payment/abandon";
import { startCloudOpsAutoProvisionSweeper } from "../src/server/cloudops/auto-provision";
import { startCloudOpsSyncSweeper } from "../src/server/cloudops/sync-worker";
import { startCloudOpsRenewalSweeper } from "../src/server/cloudops/renewal";
import { writeWorkerHeartbeat } from "../src/server/monitoring";
import { childLogger } from "../src/lib/logger";

const log = childLogger("worker-boot");

startWorkers();
startLicenseTtlSweeper();
startPaymentAbandonSweeper();
startCloudOpsSyncSweeper();
startCloudOpsAutoProvisionSweeper();
startCloudOpsRenewalSweeper();

const HEARTBEAT_MS = Number(process.env.WORKER_HEARTBEAT_MS ?? 15_000);
void writeWorkerHeartbeat().catch((err) => log.warn({ err }, "heartbeat init failed"));
const hb = setInterval(() => {
  void writeWorkerHeartbeat().catch((err) => log.warn({ err }, "heartbeat failed"));
}, HEARTBEAT_MS);
hb.unref?.();

log.info("KEYON worker process ready (queues + license TTL + payment abandon + cloudops sync + auto provision + renewal + heartbeat)");

process.on("SIGINT", () => process.exit(0));
process.on("SIGTERM", () => process.exit(0));

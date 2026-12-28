import { childLogger } from "@/lib/logger";
import { reconcileOpenCloudProvisions } from "@/server/cloudops/provision";
import { syncCloudOpsResources } from "@/server/cloudops/sync";

const log = childLogger("cloudops-sync");

export function startCloudOpsSyncSweeper() {
  const everyMs = Number(process.env.CLOUDOPS_SYNC_MS ?? 300_000);
  if (!Number.isFinite(everyMs) || everyMs <= 0) return;

  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    await syncCloudOpsResources()
      .then((result) => {
        if (!result.configured) return;
        log.info(
          {
            reachable: result.reachable,
            providerMachineCount: result.providerMachineCount,
            synced: result.synced,
            missing: result.missing,
            unknown: result.unknown,
          },
          "cloudops read-only sync",
        );
      })
      .catch((err) => log.warn({ err }, "cloudops read-only sync failed"));
    await reconcileOpenCloudProvisions().catch((err) =>
      log.warn({ err }, "cloudops provision reconcile failed"),
    );
    running = false;
  };

  const timer = setInterval(() => void tick(), everyMs);
  timer.unref?.();
  return () => clearInterval(timer);
}

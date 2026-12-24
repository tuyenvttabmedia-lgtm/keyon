import { childLogger } from "@/lib/logger";
import { syncCloudOpsResources } from "@/server/cloudops/sync";

const log = childLogger("cloudops-sync");

export function startCloudOpsSyncSweeper() {
  const everyMs = Number(process.env.CLOUDOPS_SYNC_MS ?? 300_000);
  if (!Number.isFinite(everyMs) || everyMs <= 0) return;

  const tick = () => {
    void syncCloudOpsResources()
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
  };

  const timer = setInterval(tick, everyMs);
  timer.unref?.();
}

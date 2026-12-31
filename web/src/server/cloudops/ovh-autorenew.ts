import { prisma } from "@/lib/db";
import { openCloudOpsAlert, resolveCloudOpsAlerts } from "@/server/cloudops/alerts";
import { cloudOpsLiveProvisionEnabled } from "@/server/cloudops/gates";
import { OvhHttpError, ovhGet, ovhRenewCall, type OvhCredentials } from "@/server/cloudops/ovh-client";

type Row = Record<string, unknown>;
type Family = "dedicated" | "hosting";
export type OvhAutoRenewState = "manual" | "ends_at_expiry" | "on" | "unknown";

const RETRY_MS = 6 * 60 * 60 * 1000;
const RETRY_WINDOW_MS = 2 * 24 * 60 * 60 * 1000;
const lastRetry = new Map<string, number>();

function asRecord(value: unknown): Row | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Row) : null;
}

function infosPath(family: Family, serviceName: string) {
  return `${family === "hosting" ? "/hosting/web" : "/dedicated/server"}/${serviceName}/serviceInfos`;
}

function correlation(serviceName: string) {
  return `ovh-autorenew:${serviceName}`;
}

export function ovhAutoRenewState(infos: unknown): OvhAutoRenewState {
  const body = asRecord(infos);
  const renew = asRecord(body?.renew);
  if (renew?.deleteAtExpiration === true) return "ends_at_expiry";
  if (renew?.automatic === false || renew?.manualPayment === true) return "manual";
  if (body?.renewalType === "manual" || body?.renewalType === "oneShot") return "manual";
  return renew?.automatic === true ? "on" : "unknown";
}

function isOff(state: OvhAutoRenewState) {
  return state === "manual" || state === "ends_at_expiry";
}

/**
 * Stops OVHcloud from charging the next term on its own. Manual renewal is preferred; services that
 * only renew automatically are set to end at expiry, which staff can undo when the customer pays.
 */
export async function disableOvhAutoRenew(credentials: OvhCredentials, family: Family, serviceName: string) {
  const path = infosPath(family, serviceName);
  let infos = asRecord(await ovhGet(credentials, path));
  const attempts: Array<(renew: Row, body: Row) => Row | null> = [
    (renew) => ({ ...renew, automatic: false, manualPayment: true, deleteAtExpiration: false, forced: renew.forced === true }),
    (renew, body) =>
      body.canDeleteAtExpiration === false ? null : { ...renew, deleteAtExpiration: true, forced: renew.forced === true },
  ];
  for (const build of attempts) {
    if (ovhAutoRenewState(infos) !== "on") break;
    const next = build(asRecord(infos?.renew) ?? {}, infos ?? {});
    if (!next) continue;
    try {
      await ovhRenewCall(credentials, "PUT", path, { renew: next });
    } catch (error) {
      // A rejected combination may still allow the next one. Anything else is retried later.
      if (!(error instanceof OvhHttpError) || error.status < 400 || error.status >= 500 || error.status === 403) throw error;
    }
    // Sending the same change twice can switch renewal back on, so read the state again.
    infos = asRecord(await ovhGet(credentials, path));
  }
  return ovhAutoRenewState(infos);
}

/** Never throws, so a delivered service is not held back. Returns a note for staff. */
export async function ensureOvhAutoRenewOff(credentials: OvhCredentials, family: Family, serviceName: string) {
  lastRetry.set(serviceName, Date.now());
  let state: OvhAutoRenewState = "unknown";
  try {
    state = await disableOvhAutoRenew(credentials, family, serviceName);
    if (isOff(state)) {
      await resolveCloudOpsAlerts(correlation(serviceName));
      return state === "ends_at_expiry"
        ? "Đã tắt tự gia hạn OVHcloud; hủy lệnh chấm dứt bên OVHcloud nếu khách gia hạn."
        : "Đã tắt tự gia hạn OVHcloud.";
    }
  } catch {
    state = "unknown";
  }
  await openCloudOpsAlert({
    level: "warn",
    code: "OVH_AUTO_RENEW",
    message: `Chưa tắt được tự gia hạn OVHcloud cho ${family === "hosting" ? "Hosting" : "máy chủ riêng"} ${serviceName}. Hệ thống sẽ thử lại; hãy kiểm tra trong trang quản lý OVHcloud.`,
    correlationId: correlation(serviceName),
  }).catch(() => undefined);
  return "Chưa tắt được tự gia hạn OVHcloud.";
}

/** Retries only services whose first attempt failed, leaving later manual changes alone. */
export async function retryOvhAutoRenewOff(
  credentials: OvhCredentials,
  family: Family,
  serviceName: string,
  infos: unknown,
  startsAt: Date | null,
) {
  if (!cloudOpsLiveProvisionEnabled()) return;
  if (!startsAt || Date.now() - startsAt.getTime() > RETRY_WINDOW_MS) return;
  if (Date.now() - (lastRetry.get(serviceName) ?? 0) < RETRY_MS) return;
  lastRetry.set(serviceName, Date.now());
  const open = await prisma.cloudOpsAlert.findFirst({
    where: { correlationId: correlation(serviceName), status: "OPEN" },
    select: { id: true },
  });
  if (!open) return;
  if (isOff(ovhAutoRenewState(infos))) await resolveCloudOpsAlerts(correlation(serviceName));
  else await ensureOvhAutoRenewOff(credentials, family, serviceName);
}

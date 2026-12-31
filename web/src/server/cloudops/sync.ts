import { prisma } from "@/lib/db";
import { resolveOvhCredentials } from "@/server/cloudops/credentials";
import { retryOvhAutoRenewOff } from "@/server/cloudops/ovh-autorenew";
import {
  CLOUDOPS_PROVIDER_ACCOUNT_ID,
  OvhHttpError,
  ovhGet,
  type OvhCredentials,
} from "@/server/cloudops/ovh-client";

export type CloudOpsSyncResult = {
  configured: boolean;
  reachable: boolean;
  providerMachineCount: number;
  recordedCount: number;
  synced: number;
  missing: number;
  unknown: number;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function ipv4FromList(value: unknown) {
  if (!Array.isArray(value)) return "";
  for (const item of value) {
    const ip = asString(item);
    if (/^(?:\d{1,3}\.){3}\d{1,3}$/.test(ip)) return ip;
  }
  return "";
}

function expiryFromDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  return new Date(`${value}T23:59:59.000Z`);
}

function note(text: string) {
  return text.replace(/\s+/g, " ").slice(0, 180);
}

async function readOptional(credentials: OvhCredentials, path: string) {
  try {
    return await ovhGet(credentials, path);
  } catch {
    return null;
  }
}

export async function readCloudOpsConnection(): Promise<{
  configured: boolean;
  reachable: boolean;
  providerMachineCount: number;
}> {
  const credentials = await resolveOvhCredentials();
  if (!credentials) {
    return { configured: false, reachable: false, providerMachineCount: 0 };
  }
  try {
    await ovhGet(credentials, "/me");
    const listed = await ovhGet(credentials, "/vps");
    const names = Array.isArray(listed) ? listed : [];
    return {
      configured: true,
      reachable: true,
      providerMachineCount: names.length,
    };
  } catch {
    return { configured: true, reachable: false, providerMachineCount: 0 };
  }
}

export async function syncCloudOpsResources(): Promise<CloudOpsSyncResult> {
  const credentials = await resolveOvhCredentials();
  const resources = await prisma.cloudResource.findMany({
    where: { providerAccountId: CLOUDOPS_PROVIDER_ACCOUNT_ID, kind: { in: ["VPS", "DEDICATED_SERVER", "HOSTING"] } },
    include: { cloudService: true },
  });

  if (!credentials) {
    return {
      configured: false,
      reachable: false,
      providerMachineCount: 0,
      recordedCount: resources.length,
      synced: 0,
      missing: 0,
      unknown: 0,
    };
  }

  let providerNames: string[] = [];
  let vpsListed = true;
  try {
    await ovhGet(credentials, "/me");
  } catch {
    const now = new Date();
    for (const resource of resources) {
      await prisma.cloudResource.update({
        where: { id: resource.id },
        data: {
          status: "UNKNOWN",
          lastSyncedAt: now,
          syncNote: note("Không đọc được tài khoản OVHcloud"),
        },
      });
    }
    return {
      configured: true,
      reachable: false,
      providerMachineCount: 0,
      recordedCount: resources.length,
      synced: 0,
      missing: 0,
      unknown: resources.length,
    };
  }
  try {
    const listed = await ovhGet(credentials, "/vps");
    providerNames = Array.isArray(listed)
      ? listed.map((item) => asString(item)).filter(Boolean)
      : [];
  } catch {
    vpsListed = false;
  }

  const providerSet = new Set(providerNames);
  let synced = 0;
  let missing = 0;
  let unknown = 0;
  const now = new Date();

  for (const resource of resources) {
    const name = resource.providerResourceId;
    if (resource.kind !== "VPS") {
      try {
        const hosting = resource.kind === "HOSTING";
        const base = hosting ? "/hosting/web" : "/dedicated/server";
        const detail = asRecord(await ovhGet(credentials, `${base}/${name}`));
        const infos = asRecord(await ovhGet(credentials, `${base}/${name}/serviceInfos`));
        const raw = asString(detail?.state);
        const ips = (hosting ? [asString(detail?.hostingIp), asString(detail?.clusterIp)] : [asString(detail?.ip)])
          .filter((ip) => /^(?:\d{1,3}\.){3}\d{1,3}$/.test(ip));
        const ipv4 = ips.includes(resource.ipv4) ? resource.ipv4 : ips[0] || resource.ipv4;
        const providerState =
          raw === "ok" || raw === "active"
            ? "running"
            : raw === "maintenance"
              ? "maintenance"
              : raw
                ? hosting ? "suspended" : "error"
                : null;
        const expiresAt = expiryFromDate(asString(infos?.expiration).slice(0, 10));
        const providerMismatch =
          Boolean(expiresAt) &&
          Math.abs(expiresAt!.getTime() - resource.cloudService.expiresAt.getTime()) > 2 * 24 * 60 * 60 * 1000;
        await prisma.cloudResource.update({
          where: { id: resource.id },
          data: {
            ipv4,
            hostname: asString(detail?.name) || asString(detail?.serviceName) || resource.hostname,
            providerState,
            providerExpiresAt: expiresAt,
            status: "SYNCED",
            lastSyncedAt: now,
            syncNote: providerState !== "running"
              ? note(`Trạng thái OVHcloud: ${raw || "chưa rõ"}`)
              : providerMismatch
                ? note("Hạn OVHcloud lệch hạn KEYON")
                : null,
          },
        });
        synced += 1;
        if (resource.cloudService.status === "ACTIVE") {
          await retryOvhAutoRenewOff(credentials, hosting ? "hosting" : "dedicated", name, infos, resource.cloudService.createdAt)
            .catch(() => undefined);
        }
      } catch (error) {
        const status = error instanceof OvhHttpError ? error.status : 0;
        await prisma.cloudResource.update({
          where: { id: resource.id },
          data: {
            status: status === 404 ? "MISSING" : "UNKNOWN",
            lastSyncedAt: now,
            syncNote: note(status === 404 ? "Không thấy dịch vụ trên tài khoản OVHcloud" : "Chưa đọc được trạng thái dịch vụ"),
          },
        });
        if (status === 404) missing += 1;
        else unknown += 1;
      }
      continue;
    }
    if (!vpsListed) {
      await prisma.cloudResource.update({
        where: { id: resource.id },
        data: {
          status: "UNKNOWN",
          lastSyncedAt: now,
          syncNote: note("Chưa đọc được danh sách máy OVHcloud"),
        },
      });
      unknown += 1;
      continue;
    }
    if (!providerSet.has(name)) {
      await prisma.cloudResource.update({
        where: { id: resource.id },
        data: {
          status: "MISSING",
          lastSyncedAt: now,
          syncNote: note("Không thấy máy trên tài khoản OVHcloud"),
        },
      });
      missing += 1;
      continue;
    }

    try {
      const detail = asRecord(await ovhGet(credentials, `/vps/${name}`));
      const ips = await ovhGet(credentials, `/vps/${name}/ips`);
      const infos = asRecord(await ovhGet(credentials, `/vps/${name}/serviceInfos`));
      const datacenter = asRecord(await readOptional(credentials, `/vps/${name}/datacenter`));
      const image = asRecord(await readOptional(credentials, `/vps/${name}/images/current`));

      const ipv4 = ipv4FromList(ips) || resource.ipv4;
      const hostname = asString(detail?.name) || asString(detail?.displayName) || resource.hostname;
      const providerState = asString(detail?.state) || null;
      const region =
        asString(datacenter?.name).toUpperCase() ||
        asString(detail?.zone).toUpperCase() ||
        resource.region;
      const osImage = asString(image?.name) || resource.osImage;
      const expiresAt = expiryFromDate(asString(infos?.expiration));
      const commercialExpiresAt = resource.cloudService.expiresAt;
      const providerMismatch =
        Boolean(expiresAt) &&
        Math.abs(expiresAt!.getTime() - commercialExpiresAt.getTime()) > 2 * 24 * 60 * 60 * 1000;
      const osMismatch = Boolean(osImage) && osImage !== resource.cloudService.osImage;
      const stateMismatch =
        (resource.cloudService.status === "EXPIRED" && providerState === "running") ||
        (resource.cloudService.status === "ACTIVE" && providerState === "stopped");
      const syncNote =
        ipv4 !== resource.ipv4
          ? note("IPv4 đã cập nhật từ OVHcloud")
          : providerMismatch
            ? note("Hạn OVHcloud lệch hạn KEYON")
            : osMismatch
              ? note("Hệ điều hành nhà cung cấp khác hệ điều hành KEYON")
              : stateMismatch
                ? note(
                    resource.cloudService.status === "EXPIRED"
                      ? "Máy nhà cung cấp đang chạy nhưng dịch vụ KEYON đã hết hạn"
                      : "Máy nhà cung cấp đang dừng trong khi dịch vụ KEYON còn hạn",
                  )
                : null;

      await prisma.cloudResource.update({
        where: { id: resource.id },
        data: {
          ipv4,
          hostname,
          region,
          osImage,
          providerState,
          providerExpiresAt: expiresAt,
          status: "SYNCED",
          lastSyncedAt: now,
          syncNote,
        },
      });

      synced += 1;
    } catch (error) {
      const status = error instanceof OvhHttpError ? error.status : 0;
      await prisma.cloudResource.update({
        where: { id: resource.id },
        data: {
          status: status === 404 ? "MISSING" : "UNKNOWN",
          lastSyncedAt: now,
          syncNote: note(
            status === 404
              ? "Không thấy máy trên tài khoản OVHcloud"
              : "Chưa đọc được trạng thái máy",
          ),
        },
      });
      if (status === 404) missing += 1;
      else unknown += 1;
    }
  }

  await prisma.cloudProviderAccount.updateMany({
    where: { id: CLOUDOPS_PROVIDER_ACCOUNT_ID },
    data: {
      lastSyncAt: now,
      lastSyncOk: vpsListed,
      lastSyncNote: `Đồng bộ ${synced} máy, thiếu ${missing}, chưa rõ ${unknown}`,
    },
  });

  return {
    configured: true,
    reachable: true,
    providerMachineCount: providerNames.length,
    recordedCount: resources.length,
    synced,
    missing,
    unknown,
  };
}

/** Queued sweeps run often; the full read-only sync follows CLOUDOPS_SYNC_MS. */
export async function syncCloudOpsResourcesIfDue() {
  const everyMs = Number(process.env.CLOUDOPS_SYNC_MS ?? 300_000);
  if (!Number.isFinite(everyMs) || everyMs <= 0) return null;
  const account = await prisma.cloudProviderAccount.findUnique({
    where: { id: CLOUDOPS_PROVIDER_ACCOUNT_ID },
    select: { lastSyncAt: true },
  });
  if (account?.lastSyncAt && Date.now() - account.lastSyncAt.getTime() < everyMs) return null;
  return syncCloudOpsResources();
}

export function cloudOpsProviderStateLabel(state: string | null | undefined) {
  switch (state) {
    case "running":
      return "Đang chạy";
    case "stopped":
      return "Đã dừng";
    case "stopping":
      return "Đang dừng";
    case "rebooting":
      return "Đang khởi động lại";
    case "installing":
      return "Đang cài đặt";
    case "rescued":
      return "Chế độ cứu hộ";
    case "maintenance":
      return "Bảo trì";
    case "upgrading":
      return "Đang nâng cấp";
    case "backuping":
      return "Đang sao lưu";
    case "resetting":
      return "Đang đổi mật khẩu";
    case "suspended":
      return "Tạm ngưng";
    case "terminated":
      return "Đã xóa";
    case "error":
      return "Cần kiểm tra";
    default:
      return null;
  }
}

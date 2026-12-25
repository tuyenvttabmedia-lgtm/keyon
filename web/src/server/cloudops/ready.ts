import { resolveOvhCredentials } from "@/server/cloudops/credentials";
import { ovhGet, OvhHttpError } from "@/server/cloudops/ovh-client";

const READY_STATES = new Set(["running"]);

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

export type CloudOpsReadyCheck = {
  ok: boolean;
  serviceName: string;
  ipv4: string;
  state: string;
  hostname: string;
  note: string;
};

export async function verifyCloudOpsMachineReady(input: {
  serviceName: string;
  ipv4: string;
}): Promise<CloudOpsReadyCheck> {
  const serviceName = input.serviceName.trim();
  const expectedIp = input.ipv4.trim();
  if (!/^[A-Za-z0-9._-]+$/.test(serviceName)) {
    return { ok: false, serviceName, ipv4: "", state: "", hostname: "", note: "Tên máy không hợp lệ" };
  }
  const credentials = await resolveOvhCredentials();
  if (!credentials) {
    return {
      ok: false,
      serviceName,
      ipv4: "",
      state: "",
      hostname: "",
      note: "Chưa cấu hình kết nối OVHcloud để xác minh máy",
    };
  }

  try {
    const detail = asRecord(await ovhGet(credentials, `/vps/${serviceName}`));
    const ips = await ovhGet(credentials, `/vps/${serviceName}/ips`);
    const ipv4 = ipv4FromList(ips);
    const state = asString(detail?.state);
    const hostname = asString(detail?.name) || asString(detail?.displayName) || serviceName;
    if (!detail) {
      return { ok: false, serviceName, ipv4, state, hostname, note: "Không đọc được máy trên OVHcloud" };
    }
    if (ipv4 !== expectedIp) {
      return { ok: false, serviceName, ipv4, state, hostname, note: "IPv4 không khớp máy trên OVHcloud" };
    }
    if (!READY_STATES.has(state)) {
      return {
        ok: false,
        serviceName,
        ipv4,
        state,
        hostname,
        note: state ? `Máy chưa READY. Trạng thái hiện tại: ${state}` : "Máy chưa READY",
      };
    }
    return { ok: true, serviceName, ipv4, state, hostname, note: "Máy READY" };
  } catch (error) {
    const missing = error instanceof OvhHttpError && error.status === 404;
    return {
      ok: false,
      serviceName,
      ipv4: "",
      state: "",
      hostname: "",
      note: missing ? "Không thấy máy trên OVHcloud" : "Chưa xác minh được máy trên OVHcloud",
    };
  }
}

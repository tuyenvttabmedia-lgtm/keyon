import { CLOUD_PROVIDER_FEATURES, CLOUDOPS_CLOUDNEST_ACCOUNT_ID } from "@/lib/cloudops-providers";
import { cloudOpsVnOsLabel, cloudOpsVnOsTemplateFromName } from "@/lib/cloudops-vn-public";
import { cloudProviderGateEnabled, type CloudProviderGate } from "@/server/cloudops/gates";
import {
  cloudNestCall,
  CloudNestHttpError,
  parseCloudNestAnyTime,
  parseCloudNestTime,
  type CloudNestCredentials,
} from "@/server/cloudops/providers/cloudnest-client";
import type {
  CloudProviderAdapter,
  ProviderAccess,
  ProviderBackup,
  ProviderBackupJob,
  ProviderMachine,
  ProviderMachineState,
  ProviderMetrics,
  ProviderMoney,
  ProviderOrderInput,
} from "@/server/cloudops/providers/types";

const TERMS = new Set([1, 2, 3, 6, 12, 24, 36]);

function rec(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}
function str(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}
function int(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? Math.round(value) : null;
}
function vnd(value: unknown): ProviderMoney | null {
  const amount = int(value);
  return amount == null ? null : { currency: "VND", amount };
}

const STATES: Record<string, ProviderMachineState> = {
  pending: "pending",
  provisioning: "provisioning",
  active: "running",
  stopped: "stopped",
  suspended: "suspended",
  error: "error",
  terminated: "terminated",
};

const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;
const BACKUP_VERSION = /^[A-Za-z0-9._:-]{1,80}$/;
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
function port(value: unknown) {
  const n = int(value);
  return n != null && n > 0 && n <= 65535 ? n : null;
}

export function cloudNestBackup(value: unknown): ProviderBackup {
  const body = rec(value);
  const state = rec(body.backup);
  const status = str(state.status);
  const tier = str(state.tier);
  const hour = int(state.hour);
  const newest = <T extends { createdAt: Date | null }>(a: T, b: T) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0);
  return {
    status: status === "trial" || status === "active" || status === "cancelled" ? status : "off",
    tier: tier === "7d" || tier === "30d" ? tier : "",
    hour: hour != null && hour <= 23 ? hour : null,
    nextRunAt: parseCloudNestAnyTime(state.next_run_at),
    lastOkAt: parseCloudNestAnyTime(state.last_ok_at),
    busy: state.busy === true,
    busyOp: str(state.busy_op),
    failing: state.failing === true,
    versions: list(body.versions)
      .flatMap((item) => {
        const row = rec(item);
        const name = str(row.name);
        if (!BACKUP_VERSION.test(name)) return [];
        const template = str(row.template_base) || cloudOpsVnOsTemplateFromName(str(row.os)) || "";
        return [{
          name,
          createdAt: parseCloudNestAnyTime(row.created_at),
          manual: row.kind === "manual",
          os: cloudOpsVnOsLabel(template) ?? "",
          restorable: row.os_match !== false,
        }];
      })
      .sort(newest),
    jobs: list(body.jobs)
      .flatMap((item): ProviderBackupJob[] => {
        const row = rec(item);
        const op = str(row.op);
        const jobStatus = str(row.status);
        if (op !== "backup" && op !== "restore") return [];
        if (jobStatus !== "queued" && jobStatus !== "running" && jobStatus !== "ok" && jobStatus !== "failed" && jobStatus !== "cancelled") return [];
        const percent = int(row.percent);
        return [{ op, status: jobStatus, percent: percent == null ? null : Math.min(100, percent), version: str(row.version), createdAt: parseCloudNestAnyTime(row.created_at) }];
      })
      .sort(newest),
  };
}

export function cloudNestMachine(value: unknown): ProviderMachine {
  const row = rec(value);
  const rawState = str(row.state);
  const renewPrice = int(row.renew_price_vnd);
  return {
    id: str(row.id),
    code: str(row.vps_code),
    state: STATES[rawState] ?? "unknown",
    rawState,
    ipv4: str(row.ip),
    hostname: str(row.hostname),
    osTemplate: str(row.os_base) || (cloudOpsVnOsTemplateFromName(str(row.os_name)) ?? ""),
    osFamily: str(row.os_family),
    expiresAt: parseCloudNestTime(row.expires_at),
    deleteAfter: parseCloudNestTime(row.delete_after),
    autoRenew: row.auto_renew === true,
    resetting: row.resetting === true,
    monthly: vnd(row.price_month_vnd),
    termMonths: int(row.term_months),
    termLocked: row.term_locked === true,
    renewPrice: renewPrice ? { currency: "VND", amount: renewPrice } : null,
    remotePort: port(row.remote_port),
    desktopUser: /^[a-z_][a-z0-9_-]{0,31}$/.test(str(row.desktop_user)) ? str(row.desktop_user) : "",
    extraIps: list(row.extra_ips).flatMap((item) => {
      const extra = rec(item);
      const ip = str(extra.ip);
      if (!IPV4.test(ip) || extra.removing === true) return [];
      const prefix = int(extra.prefix);
      return [{ ip, prefix: prefix != null && prefix <= 32 ? prefix : null, gateway: IPV4.test(str(extra.gateway)) ? str(extra.gateway) : "", configured: extra.configured === true }];
    }),
  };
}

function cloudNestAccess(value: unknown): ProviderAccess | null {
  const row = rec(value);
  const password = typeof row.root_password === "string" && row.root_password ? row.root_password : typeof row.password === "string" ? row.password : "";
  if (!password) return null;
  const username = str(row.username) || (str(row.os_family) === "windows" ? "Administrator" : "root");
  return { username, password };
}

function orderBody(input: ProviderOrderInput) {
  if (!TERMS.has(input.termMonths)) throw new Error("CloudNest term is not supported");
  if (!/^[a-z0-9_-]{2,64}$/i.test(input.planCode) || !/^[A-Za-z0-9._-]{2,64}$/.test(input.osTemplate)) {
    throw new Error("CloudNest order input is invalid");
  }
  const addCpu = input.addCpu ?? 0;
  const addRamGb = input.addRamGb ?? 0;
  const addDiskGb = input.addDiskGb ?? 0;
  const addIp = input.addIp ?? 0;
  const backup = input.backup ?? "";
  const region = input.region || "auto";
  if (![addCpu, addRamGb, addDiskGb, addIp].every((n) => Number.isInteger(n) && n >= 0) || addDiskGb % 10 !== 0) {
    throw new Error("CloudNest order input is invalid");
  }
  if (backup !== "" && backup !== "7d" && backup !== "30d") throw new Error("CloudNest order input is invalid");
  if (region !== "auto" && region !== "hcm" && region !== "hn") throw new Error("CloudNest order input is invalid");
  return {
    plan: input.planCode,
    os: input.osTemplate,
    term_months: input.termMonths,
    quantity: 1,
    region,
    ...(addCpu ? { add_cpu: addCpu } : {}),
    ...(addRamGb ? { add_ram_gb: addRamGb } : {}),
    ...(addDiskGb ? { add_disk: addDiskGb } : {}),
    ...(addIp ? { add_ip: addIp } : {}),
    ...(backup ? { backup } : {}),
    ...(input.hostname && /^[a-z0-9-]{3,40}$/.test(input.hostname) ? { hostname: input.hostname } : {}),
  };
}

function quoteMatches(input: ProviderOrderInput, config: Record<string, unknown>) {
  const disk = input.addDiskGb ?? 0;
  return (
    (int(config.add_cpu) ?? 0) === (input.addCpu ?? 0) &&
    (int(config.add_ram_gb) ?? 0) === (input.addRamGb ?? 0) &&
    (int(config.add_disk) ?? 0) === disk &&
    (int(config.add_ip) ?? 0) === (input.addIp ?? 0) &&
    str(config.backup) === (input.backup ?? "") &&
    config.monitor !== true
  );
}

export function createCloudNestAdapter(credentials: CloudNestCredentials): CloudProviderAdapter {
  const accountId = CLOUDOPS_CLOUDNEST_ACCOUNT_ID;
  const get = (path: string) => cloudNestCall(credentials, "GET", path);
  const post = (path: string, body?: unknown, key?: string) => cloudNestCall(credentials, "POST", path, body, key);
  const gate = (name: CloudProviderGate) => {
    if (credentials.mode === "LIVE" && !cloudProviderGateEnabled(accountId, name)) {
      throw new Error(`CloudNest ${name} gate is off`);
    }
  };

  return {
    kind: "cloudnest",
    accountId,
    mode: credentials.mode,
    features: CLOUD_PROVIDER_FEATURES.cloudnest,

    async balance() {
      const { body } = await get("/api/v1/balance");
      return vnd(body.available_vnd);
    },

    async plans() {
      const { body } = await get("/api/v1/plans");
      const numbers = (value: unknown) =>
        Object.fromEntries(
          Object.entries(rec(value)).flatMap(([key, raw]) => {
            const n = int(raw);
            return n == null ? [] : [[key, n] as const];
          }),
        );
      return (Array.isArray(body.plans) ? body.plans : []).map((item) => {
        const row = rec(item);
        const table = rec(row.term_table);
        return {
          code: str(row.code),
          soldOut: row.sold_out === true,
          monthly: vnd(row.price_month_vnd),
          termDiscounts: numbers(row.term_discounts),
          termPrices: numbers(table.prices),
          termsOff: Object.entries(rec(table.off)).flatMap(([key, off]) => (off === true ? [key] : [])),
        };
      });
    },

    async quote(input) {
      const { body } = await post("/api/v1/quote", orderBody(input));
      const total = vnd(body.total_vnd);
      if (!total) throw new CloudNestHttpError(0, "invalid_response");
      const minimum = rec(body.os_minimum);
      const config = rec(body.config);
      return { total, affordable: body.affordable === true, osFits: minimum.applied !== true && quoteMatches(input, config) };
    },

    async provision(input, idempotencyKey) {
      gate("provision");
      const { body } = await post("/api/v1/vps", orderBody(input), idempotencyKey);
      const orderId = str(body.order_no) || null;
      const charged = vnd(body.charged_vnd);
      const list = Array.isArray(body.vps) ? body.vps : [];
      const machine = list.length === 1 ? cloudNestMachine(list[0]) : null;
      if (!orderId || !charged || !machine?.id || str(body.state) === "pending" || body.partial === true) {
        return { outcome: "unknown", orderId, charged };
      }
      return { outcome: "created", orderId, charged, machine, access: cloudNestAccess(list[0]) };
    },

    async readMachine(id) {
      const { body } = await get(`/api/v1/vps/${id}`);
      const machine = cloudNestMachine(body);
      if (!machine.id) throw new CloudNestHttpError(0, "invalid_response");
      return machine;
    },

    async listMachines() {
      const machines: ProviderMachine[] = [];
      for (let offset = 0; offset < 2_000; offset += 100) {
        const { body } = await get(`/api/v1/vps?limit=100&offset=${offset}`);
        const rows = Array.isArray(body.vps) ? body.vps : [];
        for (const row of rows) {
          const machine = cloudNestMachine(row);
          if (machine.id) machines.push(machine);
        }
        if (body.has_more !== true || rows.length === 0) break;
      }
      return machines;
    },

    async readAccess(id) {
      const { body } = await get(`/api/v1/vps/${id}`);
      return cloudNestAccess(body);
    },

    async renew(id, termMonths, idempotencyKey) {
      gate("renewal");
      if (!TERMS.has(termMonths)) throw new Error("CloudNest term is not supported");
      const { body } = await post(`/api/v1/vps/${id}/renew`, { term_months: termMonths }, idempotencyKey);
      const charged = vnd(body.charged_vnd);
      const expiresAt = parseCloudNestTime(body.expires_at);
      if (!charged || !expiresAt) throw new CloudNestHttpError(0, "invalid_response");
      return { charged, expiresAt };
    },

    async disableAutoRenew(id) {
      const { body } = await post(`/api/v1/vps/${id}/auto-renew`, { enabled: false });
      if (body.auto_renew !== false) throw new CloudNestHttpError(0, "invalid_response");
    },

    async power(id, action) {
      gate("lifecycle");
      await post(`/api/v1/vps/${id}/action`, { action });
    },

    async resetPassword(id) {
      gate("lifecycle");
      await post(`/api/v1/vps/${id}/reset-password`, {});
    },

    async reinstall(id, osTemplate) {
      gate("reinstall");
      await post(`/api/v1/vps/${id}/rebuild`, { os: osTemplate });
    },

    async readBackup(id) {
      const { body } = await get(`/api/v1/vps/${id}/backup`);
      return cloudNestBackup(body);
    },

    async restoreBackup(id, version, machineCode) {
      gate("lifecycle");
      if (!BACKUP_VERSION.test(version) || !machineCode) throw new CloudNestHttpError(400, "invalid_request");
      await post(`/api/v1/vps/${id}/backup/restore`, { version, confirm: machineCode });
    },

    async metrics(id, range) {
      const { body } = await get(`/api/v1/vps/${id}/metrics?range=${range}`);
      const times = Array.isArray(body.times) ? body.times.filter((t): t is number => typeof t === "number") : [];
      const series: ProviderMetrics["series"] = {};
      for (const [key, values] of Object.entries(rec(body.series))) {
        if (!Array.isArray(values)) continue;
        series[key] = values.map((v) => (typeof v === "number" && Number.isFinite(v) ? v : null));
      }
      const disks = (Array.isArray(body.disks) ? body.disks : []).map((item) => {
        const disk = rec(item);
        return { path: str(disk.path), capacityBytes: int(disk.capacity_bytes) ?? 0, freeBytes: int(disk.free_bytes) ?? 0 };
      });
      return { range, intervalSec: int(body.interval_s) ?? 0, times, series, disks };
    },

    async console(id) {
      gate("lifecycle");
      const { body } = await get(`/api/v1/vps/${id}/console`);
      const wsUrl = str(body.ws_url);
      const wsProtocol = str(body.ws_protocol);
      const expiresInSec = int(body.expires_in) ?? 0;
      let host = "";
      try {
        const url = new URL(wsUrl);
        if (url.protocol === "wss:") host = url.hostname;
      } catch {
        host = "";
      }
      if (host !== "sportal.cloudnest.vn" || !wsProtocol || expiresInSec <= 0) {
        throw new CloudNestHttpError(0, "invalid_response");
      }
      return { kind: "wmks", wsUrl, wsProtocol, expiresInSec };
    },
  };
}

import type { CloudProviderFeature, CloudProviderKind, CloudProviderMode } from "@/lib/cloudops-providers";

export type ProviderMoney = { currency: "VND" | "USD"; amount: number };

export type ProviderOrderInput = {
  planCode: string;
  osTemplate: string;
  termMonths: number;
  region: string;
  hostname?: string;
  addCpu?: number;
  addRamGb?: number;
  addDiskGb?: number;
  addIp?: number;
  backup?: "" | "7d" | "30d";
};

export type ProviderPlan = {
  code: string;
  soldOut: boolean;
  monthly: ProviderMoney | null;
  termDiscounts: Record<string, number>;
  termPrices: Record<string, number>;
  termsOff: string[];
};

export type ProviderQuote = {
  total: ProviderMoney;
  affordable: boolean;
  osFits: boolean;
};

export type ProviderMachineState =
  | "pending"
  | "provisioning"
  | "running"
  | "stopped"
  | "suspended"
  | "error"
  | "terminated"
  | "unknown";

/** Machine view without credentials. */
export type ProviderMachine = {
  id: string;
  code: string;
  state: ProviderMachineState;
  rawState: string;
  ipv4: string;
  hostname: string;
  osTemplate: string;
  osFamily: string;
  expiresAt: Date | null;
  deleteAfter: Date | null;
  autoRenew: boolean;
  resetting: boolean;
  monthly: ProviderMoney | null;
  termMonths: number | null;
  termLocked: boolean;
  renewPrice: ProviderMoney | null;
  remotePort?: number | null;
  desktopUser?: string;
  extraIps?: ProviderExtraIp[];
};

export type ProviderExtraIp = { ip: string; prefix: number | null; gateway: string; configured: boolean };

export type ProviderBackupJob = {
  op: "backup" | "restore";
  status: "queued" | "running" | "ok" | "failed" | "cancelled";
  percent: number | null;
  version: string;
  createdAt: Date | null;
};

/** Backup view without provider prices. */
export type ProviderBackup = {
  status: "off" | "trial" | "active" | "cancelled";
  tier: "" | "7d" | "30d";
  hour: number | null;
  nextRunAt: Date | null;
  lastOkAt: Date | null;
  busy: boolean;
  busyOp: string;
  failing: boolean;
  versions: Array<{ name: string; createdAt: Date | null; manual: boolean; os: string; restorable: boolean }>;
  jobs: ProviderBackupJob[];
};

export type ProviderAccess = { username: string; password: string };

export type ProviderProvisionResult =
  | { outcome: "created"; orderId: string; charged: ProviderMoney; machine: ProviderMachine; access: ProviderAccess | null }
  | { outcome: "unknown"; orderId: string | null; charged: ProviderMoney | null };

export type ProviderRenewResult = { charged: ProviderMoney; expiresAt: Date };

export type ProviderMetricsRange = "1h" | "24h" | "7d";

export type ProviderMetrics = {
  range: ProviderMetricsRange;
  intervalSec: number;
  times: number[];
  series: Record<string, Array<number | null>>;
  disks: Array<{ path: string; capacityBytes: number; freeBytes: number }>;
};

export type ProviderConsole =
  | { kind: "url"; url: string }
  | { kind: "wmks"; wsUrl: string; wsProtocol: string; expiresInSec: number };

export class CloudProviderUnsupportedError extends Error {
  constructor(public feature: string) {
    super(`Provider does not support ${feature}`);
    this.name = "CloudProviderUnsupportedError";
  }
}

export interface CloudProviderAdapter {
  readonly kind: CloudProviderKind;
  readonly accountId: string;
  readonly mode: CloudProviderMode;
  readonly features: readonly CloudProviderFeature[];
  balance(): Promise<ProviderMoney | null>;
  plans?(): Promise<ProviderPlan[]>;
  quote(input: ProviderOrderInput): Promise<ProviderQuote>;
  provision(input: ProviderOrderInput, idempotencyKey: string): Promise<ProviderProvisionResult>;
  readMachine(id: string): Promise<ProviderMachine>;
  /** Account machines without credentials. Used only to recover an unclear provision. */
  listMachines?(): Promise<ProviderMachine[]>;
  readAccess(id: string): Promise<ProviderAccess | null>;
  renew(id: string, termMonths: number, idempotencyKey: string): Promise<ProviderRenewResult>;
  disableAutoRenew(id: string): Promise<void>;
  power(id: string, action: "start" | "stop" | "reboot"): Promise<void>;
  resetPassword(id: string): Promise<void>;
  reinstall(id: string, osTemplate: string): Promise<void>;
  readBackup?(id: string): Promise<ProviderBackup>;
  restoreBackup?(id: string, version: string, machineCode: string): Promise<void>;
  metrics(id: string, range: ProviderMetricsRange): Promise<ProviderMetrics>;
  console(id: string): Promise<ProviderConsole>;
}

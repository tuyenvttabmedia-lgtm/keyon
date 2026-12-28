import { CLOUD_PROVIDER_FEATURES, CLOUDOPS_OVH_ACCOUNT_ID } from "@/lib/cloudops-providers";
import { cloudProviderGateEnabled } from "@/server/cloudops/gates";
import { ovhGet, ovhPowerCall, ovhRecoveryCall, type OvhCredentials } from "@/server/cloudops/ovh-client";
import { safeConsoleUrl } from "@/server/cloudops/recovery";
import { CloudProviderUnsupportedError, type CloudProviderAdapter, type ProviderMachineState } from "@/server/cloudops/providers/types";

function rec(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}
function str(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

const STATES: Record<string, ProviderMachineState> = {
  running: "running",
  stopped: "stopped",
  installing: "provisioning",
  rebooting: "provisioning",
  stopping: "provisioning",
  maintenance: "provisioning",
};

/**
 * Thin wrapper over the existing OVHcloud client.
 * OVHcloud purchase and renewal keep their dedicated workflows in provision.ts and renewal.ts.
 */
export function createOvhAdapter(credentials: OvhCredentials): CloudProviderAdapter {
  const accountId = CLOUDOPS_OVH_ACCOUNT_ID;
  const unsupported = (feature: string) => async (): Promise<never> => {
    throw new CloudProviderUnsupportedError(feature);
  };
  const lifecycle = () => {
    if (!cloudProviderGateEnabled(accountId, "lifecycle")) throw new Error("OVHcloud lifecycle gate is off");
  };

  return {
    kind: "ovhcloud",
    accountId,
    mode: "LIVE",
    features: CLOUD_PROVIDER_FEATURES.ovhcloud,
    balance: async () => null,
    quote: unsupported("quote"),
    provision: unsupported("provision"),
    renew: unsupported("renew"),
    readAccess: async () => null,
    disableAutoRenew: unsupported("auto_renew"),
    resetPassword: unsupported("password_reset"),
    reinstall: unsupported("reinstall"),
    metrics: unsupported("metrics"),

    async readMachine(id) {
      const [detail, ips, infos] = await Promise.all([
        ovhGet(credentials, `/vps/${id}`),
        ovhGet(credentials, `/vps/${id}/ips`),
        ovhGet(credentials, `/vps/${id}/serviceInfos`),
      ]);
      const rawState = str(rec(detail).state);
      const ipv4 = Array.isArray(ips) ? ips.map(str).find((ip) => /^(?:\d{1,3}\.){3}\d{1,3}$/.test(ip)) ?? "" : "";
      const expiration = str(rec(infos).expiration);
      return {
        id,
        code: id,
        state: STATES[rawState] ?? "unknown",
        rawState,
        ipv4,
        hostname: id,
        osTemplate: "",
        osFamily: "",
        expiresAt: /^\d{4}-\d{2}-\d{2}$/.test(expiration) ? new Date(`${expiration}T23:59:59.000Z`) : null,
        deleteAfter: null,
        autoRenew: rec(rec(infos).renew).automatic === true,
        resetting: false,
        monthly: null,
        termMonths: null,
        termLocked: false,
        renewPrice: null,
      };
    },

    async power(id, action) {
      lifecycle();
      await ovhPowerCall(credentials, `/vps/${id}/${action}`);
    },

    async console(id) {
      lifecycle();
      const url = safeConsoleUrl(await ovhRecoveryCall(credentials, "POST", `/vps/${id}/getConsoleUrl`));
      if (!url) throw new Error("OVHcloud console URL rejected");
      return { kind: "url", url };
    },
  };
}

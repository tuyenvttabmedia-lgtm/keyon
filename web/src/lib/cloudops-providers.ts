/** CloudOps provider accounts. Existing OVHcloud rows keep the original account id. */

export const CLOUDOPS_OVH_ACCOUNT_ID = "cloudops-ovh-we";
export const CLOUDOPS_CLOUDNEST_ACCOUNT_ID = "cloudops-cloudnest";

export type CloudProviderKind = "ovhcloud" | "cloudnest";
export type CloudProviderMode = "LIVE" | "SANDBOX";

export function cloudProviderKindForAccount(accountId: string | null | undefined): CloudProviderKind | null {
  if (!accountId || accountId === CLOUDOPS_OVH_ACCOUNT_ID) return "ovhcloud";
  if (accountId === CLOUDOPS_CLOUDNEST_ACCOUNT_ID) return "cloudnest";
  return null;
}

export function isOvhCloudAccount(accountId: string | null | undefined) {
  return cloudProviderKindForAccount(accountId) === "ovhcloud";
}

export type CloudProviderFeature =
  | "provision"
  | "renew"
  | "power"
  | "password_reset"
  | "reinstall"
  | "metrics"
  | "console"
  | "snapshot"
  | "backup";

export const CLOUD_PROVIDER_FEATURES: Record<CloudProviderKind, readonly CloudProviderFeature[]> = {
  ovhcloud: ["provision", "renew", "power", "console", "snapshot", "backup"],
  cloudnest: ["provision", "renew", "power", "password_reset", "reinstall", "metrics", "console", "backup"],
};

export function cloudProviderSupports(accountId: string | null | undefined, feature: CloudProviderFeature) {
  const kind = cloudProviderKindForAccount(accountId);
  return kind ? CLOUD_PROVIDER_FEATURES[kind].includes(feature) : false;
}

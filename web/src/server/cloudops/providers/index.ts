import { prisma } from "@/lib/db";
import {
  CLOUDOPS_CLOUDNEST_ACCOUNT_ID,
  cloudProviderKindForAccount,
} from "@/lib/cloudops-providers";
import { CLOUDOPS_VN_REGION, cloudOpsVnCatalog, cloudOpsVnOsTemplate, parseCloudOpsVnSku } from "@/lib/cloudops-vn";
import { resolveOvhCredentials } from "@/server/cloudops/credentials";
import { createCloudNestAdapter } from "@/server/cloudops/providers/cloudnest";
import { createOvhAdapter } from "@/server/cloudops/providers/ovh";
import { readCloudProviderSecret } from "@/server/cloudops/providers/secrets";
import type { CloudProviderAdapter } from "@/server/cloudops/providers/types";

export type { CloudProviderAdapter } from "@/server/cloudops/providers/types";

/** Sandbox keys are refused in production unless explicitly allowed. */
export function cloudProviderModeAllowed(mode: "LIVE" | "SANDBOX") {
  if (mode === "LIVE") return true;
  if (process.env.NODE_ENV !== "production") return true;
  return (process.env.CLOUDOPS_ALLOW_SANDBOX_PROVIDER ?? "0").trim() === "1";
}

export async function resolveCloudProvider(accountId: string): Promise<CloudProviderAdapter | null> {
  const kind = cloudProviderKindForAccount(accountId);
  if (!kind) return null;
  const account = await prisma.cloudProviderAccount.findUnique({
    where: { id: accountId },
    select: { active: true, provider: true },
  });
  if (!account?.active || account.provider !== kind) return null;
  if (kind === "ovhcloud") {
    const credentials = await resolveOvhCredentials();
    return credentials ? createOvhAdapter(credentials) : null;
  }
  const secret = await readCloudProviderSecret(accountId, "API_KEY");
  if (!secret || !cloudProviderModeAllowed(secret.mode)) return null;
  return createCloudNestAdapter({ apiKey: secret.value, mode: secret.mode });
}

export type MappedCloudPlan = {
  sku: string;
  providerAccountId: string;
  planCode: string;
  region: string;
  termMonths: number;
  osImages: string[];
  enabled: boolean;
};

/** Mapping-driven plan for the Vietnam VPS line. */
export async function readMappedVnPlan(sku: string): Promise<MappedCloudPlan | null> {
  const parsed = parseCloudOpsVnSku(sku);
  if (!parsed) return null;
  const mapping = await prisma.cloudPlanMapping.findUnique({ where: { sku } });
  if (!mapping || mapping.providerAccountId !== CLOUDOPS_CLOUDNEST_ACCOUNT_ID || mapping.family !== "VPS") return null;
  if (mapping.durationMonths !== parsed.term) return null;
  const osImages = Array.isArray(mapping.osImages)
    ? mapping.osImages.filter((item): item is string => typeof item === "string" && cloudOpsVnOsTemplate(item) !== null)
    : [];
  if (osImages.length === 0) return null;
  return {
    sku,
    providerAccountId: mapping.providerAccountId,
    planCode: mapping.planCode,
    region: mapping.region || mapping.datacenter,
    termMonths: mapping.durationMonths,
    osImages,
    enabled: mapping.enabled,
  };
}

/** Creates missing Vietnam VPS mappings as disabled. Existing mappings are left unchanged. */
export async function seedVnPlanMappings() {
  const rows = cloudOpsVnCatalog().map((row) => ({
    sku: row.sku,
    providerAccountId: CLOUDOPS_CLOUDNEST_ACCOUNT_ID,
    family: "VPS" as const,
    enabled: false,
    providerProduct: "cloud-vps",
    planCode: row.plan.planCode,
    datacenter: CLOUDOPS_VN_REGION,
    region: CLOUDOPS_VN_REGION,
    durationMonths: row.term,
    osImages: row.osImages,
  }));
  const result = await prisma.cloudPlanMapping.createMany({ data: rows, skipDuplicates: true });
  return result.count;
}

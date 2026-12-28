import { cloudOpsSecretNeedsReencrypt, decryptCloudOpsSecret, encryptCloudOpsSecret } from "@/lib/crypto";
import { prisma } from "@/lib/db";
import { CLOUDOPS_CLOUDNEST_ACCOUNT_ID, type CloudProviderMode } from "@/lib/cloudops-providers";
import { cloudNestKeyMode } from "@/server/cloudops/providers/cloudnest-client";

export type CloudProviderSecretKind = "API_KEY" | "WEBHOOK_SECRET";

function secretHint(value: string) {
  return value.length > 8 ? `••••${value.slice(-4)}` : "••••";
}

export async function storeCloudProviderSecret(input: {
  providerAccountId: string;
  kind: CloudProviderSecretKind;
  mode: CloudProviderMode;
  value: string;
}) {
  const value = input.value.trim();
  if (value.length < 16) throw new Error("Khóa nhà cung cấp không hợp lệ");
  if (input.providerAccountId === CLOUDOPS_CLOUDNEST_ACCOUNT_ID && input.kind === "API_KEY") {
    if (cloudNestKeyMode(value) !== input.mode) throw new Error("Khóa CloudNest không khớp chế độ đã chọn");
  }
  const data = { mode: input.mode, secretEnc: encryptCloudOpsSecret(value), hint: secretHint(value) };
  const row = await prisma.cloudProviderSecret.upsert({
    where: { providerAccountId_kind: { providerAccountId: input.providerAccountId, kind: input.kind } },
    create: { providerAccountId: input.providerAccountId, kind: input.kind, ...data },
    update: data,
  });
  return { kind: input.kind, mode: input.mode, hint: row.hint };
}

export async function readCloudProviderSecret(providerAccountId: string, kind: CloudProviderSecretKind) {
  const row = await prisma.cloudProviderSecret.findUnique({
    where: { providerAccountId_kind: { providerAccountId, kind } },
  });
  if (!row) return null;
  let value = "";
  try {
    value = decryptCloudOpsSecret(row.secretEnc).trim();
  } catch {
    return null;
  }
  if (!value) return null;
  if (cloudOpsSecretNeedsReencrypt(row.secretEnc)) {
    await prisma.cloudProviderSecret
      .update({ where: { id: row.id }, data: { secretEnc: encryptCloudOpsSecret(value) } })
      .catch(() => undefined);
  }
  const mode: CloudProviderMode = row.mode === "LIVE" ? "LIVE" : "SANDBOX";
  return { value, mode };
}

/** Safe summary for admin screens. Never includes the secret. */
export async function listCloudProviderSecrets(providerAccountId: string) {
  return prisma.cloudProviderSecret.findMany({
    where: { providerAccountId },
    select: { kind: true, mode: true, hint: true, updatedAt: true },
    orderBy: { kind: "asc" },
  });
}

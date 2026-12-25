import {
  cloudOpsSecretNeedsReencrypt,
  decryptCloudOpsSecret,
  encryptCloudOpsSecret,
} from "@/lib/crypto";
import { prisma } from "@/lib/db";
import {
  CLOUDOPS_OVH_ENDPOINT,
  CLOUDOPS_PROVIDER_ACCOUNT_ID,
  type OvhCredentials,
} from "@/server/cloudops/ovh-client";

const CREDENTIAL_ID = "cloudops-ovh-we-cred";

function envCredentials(): OvhCredentials | null {
  const applicationKey = (process.env.OVH_APPLICATION_KEY ?? "").trim();
  const applicationSecret = (process.env.OVH_APPLICATION_SECRET ?? "").trim();
  const consumerKey = (process.env.OVH_CONSUMER_KEY ?? "").trim();
  if (!applicationKey || !applicationSecret || !consumerKey) return null;
  return {
    applicationKey,
    applicationSecret,
    consumerKey,
    endpoint: (process.env.OVH_API_ENDPOINT ?? CLOUDOPS_OVH_ENDPOINT).trim() || CLOUDOPS_OVH_ENDPOINT,
  };
}

function decryptField(value: string) {
  try {
    return decryptCloudOpsSecret(value).trim();
  } catch {
    return "";
  }
}

async function reencryptLegacyCredential(row: {
  id: string;
  applicationKeyEnc: string;
  applicationSecretEnc: string;
  consumerKeyEnc: string;
}) {
  if (
    !cloudOpsSecretNeedsReencrypt(row.applicationKeyEnc) &&
    !cloudOpsSecretNeedsReencrypt(row.applicationSecretEnc) &&
    !cloudOpsSecretNeedsReencrypt(row.consumerKeyEnc)
  ) {
    return;
  }
  const applicationKey = decryptField(row.applicationKeyEnc);
  const applicationSecret = decryptField(row.applicationSecretEnc);
  const consumerKey = decryptField(row.consumerKeyEnc);
  if (!applicationKey || !applicationSecret || !consumerKey) return;
  await prisma.cloudProviderCredential.update({
    where: { id: row.id },
    data: {
      applicationKeyEnc: encryptCloudOpsSecret(applicationKey),
      applicationSecretEnc: encryptCloudOpsSecret(applicationSecret),
      consumerKeyEnc: encryptCloudOpsSecret(consumerKey),
    },
  });
}

export async function sealOvhCredentialsFromEnv() {
  const env = envCredentials();
  if (!env) return false;
  try {
    await prisma.cloudProviderCredential.upsert({
      where: { providerAccountId: CLOUDOPS_PROVIDER_ACCOUNT_ID },
      create: {
        id: CREDENTIAL_ID,
        providerAccountId: CLOUDOPS_PROVIDER_ACCOUNT_ID,
        applicationKeyEnc: encryptCloudOpsSecret(env.applicationKey),
        applicationSecretEnc: encryptCloudOpsSecret(env.applicationSecret),
        consumerKeyEnc: encryptCloudOpsSecret(env.consumerKey),
      },
      update: {
        applicationKeyEnc: encryptCloudOpsSecret(env.applicationKey),
        applicationSecretEnc: encryptCloudOpsSecret(env.applicationSecret),
        consumerKeyEnc: encryptCloudOpsSecret(env.consumerKey),
      },
    });
    return true;
  } catch {
    return false;
  }
}

export async function resolveOvhCredentials(): Promise<OvhCredentials | null> {
  await sealOvhCredentialsFromEnv();
  const account = await prisma.cloudProviderAccount.findUnique({
    where: { id: CLOUDOPS_PROVIDER_ACCOUNT_ID },
    include: { credential: true },
  });
  const endpoint = account?.apiEndpoint?.trim() || CLOUDOPS_OVH_ENDPOINT;
  if (account?.credential) {
    const applicationKey = decryptField(account.credential.applicationKeyEnc);
    const applicationSecret = decryptField(account.credential.applicationSecretEnc);
    const consumerKey = decryptField(account.credential.consumerKeyEnc);
    if (applicationKey && applicationSecret && consumerKey) {
      await reencryptLegacyCredential(account.credential).catch(() => undefined);
      return { applicationKey, applicationSecret, consumerKey, endpoint };
    }
  }
  const env = envCredentials();
  if (!env) return null;
  return { ...env, endpoint };
}

export async function ovhCredentialsConfigured() {
  const resolved = await resolveOvhCredentials();
  return Boolean(resolved);
}

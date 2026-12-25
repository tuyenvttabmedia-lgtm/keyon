import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "crypto";

const CLOUDOPS_CIPHER_PREFIX = "ck1.";

function getKey(): Buffer {
  const raw = process.env.DELIVERY_ENCRYPTION_KEY;
  if (!raw || raw.length < 32) {
    throw new Error("DELIVERY_ENCRYPTION_KEY must be at least 32 characters");
  }
  return scryptSync(raw, "keyon-delivery", 32);
}

function cloudOpsKeyMaterial() {
  const raw = process.env.CLOUDOPS_CREDENTIAL_ENCRYPTION_KEY?.trim() ?? "";
  if (!raw) return null;
  if (raw.length < 32) {
    throw new Error("CLOUDOPS_CREDENTIAL_ENCRYPTION_KEY must be at least 32 characters");
  }
  return scryptSync(raw, "keyon-cloudops", 32);
}

function encryptWithKey(plain: string, key: Buffer) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, enc]).toString("base64url");
}

function decryptWithKey(payloadEnc: string, key: Buffer) {
  const buf = Buffer.from(payloadEnc, "base64url");
  const iv = buf.subarray(0, 12);
  const tag = buf.subarray(12, 28);
  const data = buf.subarray(28);
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}

/** Encrypt sensitive deliverable payload (key/password/JSON). */
export function encryptPayload(plain: string): string {
  return encryptWithKey(plain, getKey());
}

export function decryptPayload(payloadEnc: string): string {
  return decryptWithKey(payloadEnc, getKey());
}

export function cloudOpsCredentialKeyReady() {
  const raw = process.env.CLOUDOPS_CREDENTIAL_ENCRYPTION_KEY?.trim() ?? "";
  return raw.length >= 32;
}

/**
 * Encrypt an OVHcloud credential field.
 * New writes use CLOUDOPS_CREDENTIAL_ENCRYPTION_KEY when it is configured.
 * If that key is absent, legacy delivery-key ciphertext is kept so existing installs can still seal.
 * A configured but short key fails closed and never falls back to an invented key.
 */
export function encryptCloudOpsSecret(plain: string): string {
  const key = cloudOpsKeyMaterial();
  if (!key) return encryptPayload(plain);
  return `${CLOUDOPS_CIPHER_PREFIX}${encryptWithKey(plain, key)}`;
}

/** Dual-read CloudOps ciphertext and legacy delivery-key blobs. */
export function decryptCloudOpsSecret(payloadEnc: string): string {
  if (payloadEnc.startsWith(CLOUDOPS_CIPHER_PREFIX)) {
    const key = cloudOpsKeyMaterial();
    if (!key) {
      throw new Error("CLOUDOPS_CREDENTIAL_ENCRYPTION_KEY is required to decrypt CloudOps credentials");
    }
    return decryptWithKey(payloadEnc.slice(CLOUDOPS_CIPHER_PREFIX.length), key);
  }
  return decryptPayload(payloadEnc);
}

export function cloudOpsSecretNeedsReencrypt(payloadEnc: string) {
  return cloudOpsCredentialKeyReady() && !payloadEnc.startsWith(CLOUDOPS_CIPHER_PREFIX);
}

export function maskHint(value: string, visible = 4): string {
  if (value.length <= visible) return "*".repeat(value.length);
  return `${value.slice(0, visible)}${"*".repeat(Math.min(8, value.length - visible))}`;
}

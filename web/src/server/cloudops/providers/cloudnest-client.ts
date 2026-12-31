import { createHmac, timingSafeEqual } from "crypto";
import type { CloudProviderMode } from "@/lib/cloudops-providers";

export const CLOUDNEST_ENDPOINT = "https://sportal.cloudnest.vn";

export function cloudNestKeyMode(apiKey: string): CloudProviderMode | null {
  const key = apiKey.trim();
  if (!/^cnk_[A-Za-z0-9_-]{16,200}$/.test(key)) return null;
  return key.startsWith("cnk_test_") ? "SANDBOX" : "LIVE";
}

const ID = "[A-Za-z0-9_-]{1,64}";
const GET_PATH = new RegExp(
  `^/api/v1/(?:balance|plans|categories|os|regions|addons|vps(?:\\?limit=\\d{1,3}&offset=\\d{1,6})?|vps/${ID}(?:/(?:console|backup|metrics\\?range=(?:1h|24h|7d)))?|webhooks/deliveries)$`,
);
const POST_PATH = new RegExp(
  `^/api/v1/(?:quote|vps|vps/${ID}/(?:action|rebuild|backup/restore|reset-password|renew|auto-renew|suspend|unsuspend))$`,
);
const PAID_PATH = new RegExp(`^/api/v1/vps(?:/${ID}/renew)?$`);

export class CloudNestHttpError extends Error {
  constructor(
    public status: number,
    public code: string,
    public retryAfterSec: number | null = null,
  ) {
    super(`CloudNest request failed (${status} ${code})`);
    this.name = "CloudNestHttpError";
  }

  /** The provider may have executed the request. */
  get outcomeUnknown() {
    return this.status === 0 || this.status === 408 || (this.status >= 500 && (this.status !== 503 || this.code === "http_error")) ||
      this.code === "order_already_charged" || this.code === "idempotency_key_in_progress";
  }
}

export type CloudNestCredentials = { apiKey: string; mode: CloudProviderMode };

type Transport = (input: string, init?: RequestInit) => Promise<Response>;
let transport: Transport = (input, init) => fetch(input, init);

export function setCloudNestTransportForTest(next: Transport | null) {
  transport = next ?? ((input, init) => fetch(input, init));
}

export function assertCloudNestCall(method: "GET" | "POST", path: string, idempotencyKey?: string) {
  const allowed = method === "GET" ? GET_PATH.test(path) : POST_PATH.test(path);
  if (!allowed) throw new Error("CloudNest path is not allowed for CloudOps");
  if (method === "POST" && PAID_PATH.test(path) && !idempotencyKey) {
    throw new Error("CloudNest paid calls require an Idempotency-Key");
  }
  if (idempotencyKey && !/^[A-Za-z0-9._:-]{8,200}$/.test(idempotencyKey)) {
    throw new Error("CloudNest Idempotency-Key is invalid");
  }
}

export async function cloudNestCall(
  credentials: CloudNestCredentials,
  method: "GET" | "POST",
  path: string,
  payload?: unknown,
  idempotencyKey?: string,
): Promise<{ status: number; body: Record<string, unknown>; replay: boolean }> {
  assertCloudNestCall(method, path, idempotencyKey);
  if (cloudNestKeyMode(credentials.apiKey) !== credentials.mode) {
    throw new Error("CloudNest key mode mismatch");
  }
  const headers: Record<string, string> = {
    Authorization: `Bearer ${credentials.apiKey}`,
    Accept: "application/json",
  };
  if (method === "POST") headers["Content-Type"] = "application/json";
  if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey;

  let response: Response;
  let text: string;
  try {
    response = await transport(`${CLOUDNEST_ENDPOINT}${path}`, {
      method,
      headers,
      body: method === "POST" ? JSON.stringify(payload ?? {}) : undefined,
      redirect: "error",
      signal: AbortSignal.timeout(method === "POST" ? 30_000 : 15_000),
    });
    text = await response.text();
  } catch {
    throw new CloudNestHttpError(0, "unreachable");
  }

  let body: Record<string, unknown> = {};
  if (text) {
    try {
      const parsed = JSON.parse(text) as unknown;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) body = parsed as Record<string, unknown>;
    } catch {
      if (response.ok) throw new CloudNestHttpError(0, "invalid_response");
    }
  }
  if (!response.ok) {
    const code = typeof body.error === "string" && /^[a-z0-9_ ]{1,64}$/i.test(body.error) ? body.error : "http_error";
    const retry = Number(response.headers.get("retry-after"));
    throw new CloudNestHttpError(response.status, code, Number.isFinite(retry) && retry > 0 ? retry : null);
  }
  if (credentials.mode === "LIVE" && body.mode === "test") {
    throw new CloudNestHttpError(0, "mode_mismatch");
  }
  return { status: response.status, body, replay: response.headers.get("idempotent-replay") === "true" };
}

/** CloudNest timestamps are Vietnam local time, "YYYY-MM-DD HH:MM". */
export function parseCloudNestTime(value: unknown): Date | null {
  if (typeof value !== "string") return null;
  const match = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const date = new Date(`${match[1]}-${match[2]}-${match[3]}T${match[4]}:${match[5]}:00+07:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Backup timestamps are ISO 8601. */
export function parseCloudNestAnyTime(value: unknown): Date | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const local = parseCloudNestTime(value);
  if (local) return local;
  if (!/^\d{4}-\d{2}-\d{2}T/.test(value.trim())) return null;
  const date = new Date(value.trim());
  return Number.isNaN(date.getTime()) || date.getUTCFullYear() < 2000 ? null : date;
}

export function verifyCloudNestWebhook(rawBody: string, header: string | null, secret: string, nowMs = Date.now()) {
  if (!secret || !header) return false;
  const match = /^t=(\d{1,12}),v1=([a-f0-9]{64})$/.exec(header.trim());
  if (!match) return false;
  const timestamp = Number(match[1]);
  if (Math.abs(nowMs / 1000 - timestamp) > 300) return false;
  const expected = createHmac("sha256", secret).update(`${match[1]}.${rawBody}`).digest();
  const actual = Buffer.from(match[2], "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

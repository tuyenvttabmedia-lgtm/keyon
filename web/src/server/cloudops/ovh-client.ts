import { createHash } from "crypto";

export const CLOUDOPS_OVH_ENDPOINT = "https://ca.api.ovh.com/1.0";
export const CLOUDOPS_PROVIDER_ACCOUNT_ID = "cloudops-ovh-we";

const READ_PATH =
  /^\/(?:auth\/time|me|vps|vps\/[A-Za-z0-9._-]+(?:\/(?:ips|serviceInfos|datacenter|images\/current))?|(?:dedicated\/server|hosting\/web)\/[A-Za-z0-9._-]+(?:\/serviceInfos)?)$/;

const PROVISION_GET =
  /^\/(?:me\/payment\/method|me\/order\/[0-9]+(?:\/(?:status|details|details\/[0-9]+))?|order\/cart\/[A-Za-z0-9-]+(?:\/(?:vps|vps\/options\?planCode=[A-Za-z0-9._-]+|eco|webHosting|webHosting\/options\?planCode=[A-Za-z0-9._-]+|checkout|item\/[0-9]+\/requiredConfiguration))?|dedicated\/server\/[A-Za-z0-9._-]+(?:\/serviceInfos)?|hosting\/web\/[A-Za-z0-9._-]+(?:\/serviceInfos)?)$/;

const PROVISION_POST =
  /^\/order\/cart(?:\/[A-Za-z0-9-]+\/(?:assign|vps|vps\/options|eco|webHosting|webHosting\/options|checkout|item\/[0-9]+\/configuration))?$/;

const POWER_POST = /^\/vps\/[A-Za-z0-9._-]+\/(?:start|stop|reboot)$/;

const RENEW_GET =
  /^\/(?:me\/payment\/method(?:\/[0-9]+)?|me\/order\/[0-9]+\/status|service\/[0-9]+\/renew(?:\?includeOptions=true)?|vps\/[A-Za-z0-9._-]+\/serviceInfos)$/;

const RENEW_POST =
  /^\/(?:service\/[0-9]+\/renew|me\/order\/[0-9]+\/(?:payWithRegisteredPaymentMean|pay))$/;

const RENEW_PUT = /^\/(?:vps|dedicated\/server|hosting\/web)\/[A-Za-z0-9._-]+\/serviceInfos$/;

const RECOVERY_GET =
  /^\/vps\/[A-Za-z0-9._-]+\/(?:option|snapshot|automatedBackup|automatedBackup\/restorePoints\?state=available|tasks|tasks\/[0-9]+)$/;

const RECOVERY_POST =
  /^\/vps\/[A-Za-z0-9._-]+\/(?:getConsoleUrl|createSnapshot|snapshot\/revert|automatedBackup\/restore)$/;

const RECOVERY_DELETE = /^\/vps\/[A-Za-z0-9._-]+\/snapshot$/;

export class OvhHttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = "OvhHttpError";
  }
}

export type OvhCredentials = {
  applicationKey: string;
  applicationSecret: string;
  consumerKey: string;
  endpoint: string;
};

type OvhTransport = (input: string, init?: RequestInit) => Promise<Response>;

let transport: OvhTransport = (input, init) => fetch(input, init);
let timeDeltaSec = 0;
let timeLoaded = false;

let transportMocked = false;

export function ovhTransportMocked() {
  return transportMocked;
}

export function setOvhTransportForTest(next: OvhTransport | null) {
  transportMocked = Boolean(next);
  transport = next ?? ((input, init) => fetch(input, init));
  timeDeltaSec = 0;
  timeLoaded = false;
}

export function signOvhRequest(input: {
  applicationSecret: string;
  consumerKey: string;
  method: string;
  url: string;
  body: string;
  timestamp: number;
}) {
  const raw = [
    input.applicationSecret,
    input.consumerKey,
    input.method,
    input.url,
    input.body,
    String(input.timestamp),
  ].join("+");
  return `$1$${createHash("sha1").update(raw).digest("hex")}`;
}

export function assertOvhReadPath(path: string) {
  if (!READ_PATH.test(path)) {
    throw new Error("OVH path is not allowed for read-only CloudOps");
  }
}

function endpointBase(endpoint: string) {
  return endpoint.replace(/\/+$/, "");
}

async function loadTimeDelta(endpoint: string) {
  if (timeLoaded) return;
  const response = await transport(`${endpointBase(endpoint)}/auth/time`, {
    method: "GET",
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    throw new OvhHttpError(response.status, "OVH time unavailable");
  }
  const serverTime = Number((await response.text()).trim());
  if (!Number.isFinite(serverTime)) {
    throw new Error("OVH time invalid");
  }
  timeDeltaSec = serverTime - Math.floor(Date.now() / 1000);
  timeLoaded = true;
}

async function ovhSigned(
  credentials: OvhCredentials,
  method: "GET" | "POST" | "PUT" | "DELETE",
  path: string,
  body: string,
  timeoutMs: number,
): Promise<unknown> {
  if (method !== "GET") return ovhSignedOnce(credentials, method, path, body, timeoutMs);
  try {
    return await ovhSignedOnce(credentials, method, path, body, timeoutMs);
  } catch (error) {
    if (!transportMocked && error instanceof OvhHttpError && (error.message === "OVH response interrupted" || error.message === "OVH unreachable")) {
      return ovhSignedOnce(credentials, method, path, body, timeoutMs);
    }
    throw error;
  }
}

async function ovhSignedOnce(
  credentials: OvhCredentials,
  method: "GET" | "POST" | "PUT" | "DELETE",
  path: string,
  body: string,
  timeoutMs: number,
): Promise<unknown> {
  await loadTimeDelta(credentials.endpoint);
  const url = `${endpointBase(credentials.endpoint)}${path}`;
  const timestamp = Math.floor(Date.now() / 1000) + timeDeltaSec;
  const signature = signOvhRequest({
    applicationSecret: credentials.applicationSecret,
    consumerKey: credentials.consumerKey,
    method,
    url,
    body,
    timestamp,
  });

  let response: Response;
  try {
    response = await transport(url, {
      method,
      headers: {
        "Content-Type": "application/json",
        "X-Ovh-Application": credentials.applicationKey,
        "X-Ovh-Consumer": credentials.consumerKey,
        "X-Ovh-Timestamp": String(timestamp),
        "X-Ovh-Signature": signature,
      },
      body: method === "GET" ? undefined : body,
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    if (name === "TimeoutError" || name === "AbortError") {
      throw new OvhHttpError(0, "OVH timeout");
    }
    throw new OvhHttpError(0, "OVH unreachable");
  }

  let text: string;
  try {
    text = await response.text();
  } catch {
    throw new OvhHttpError(0, "OVH response interrupted");
  }
  if (!response.ok) {
    throw new OvhHttpError(response.status, `OVH request failed (${response.status})`);
  }
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new OvhHttpError(0, "OVH response invalid");
  }
}

export async function ovhGet(
  credentials: OvhCredentials,
  path: string,
): Promise<unknown> {
  assertOvhReadPath(path);
  return ovhSigned(credentials, "GET", path, "", 15_000);
}

export async function ovhCatalogGet(credentials: OvhCredentials, path: string): Promise<unknown> {
  if (path !== "/order/catalog/public/vps?ovhSubsidiary=WE") {
    throw new Error("OVH path is not allowed for CloudOps catalog");
  }
  return ovhSigned(credentials, "GET", path, "", 15_000);
}

export function assertOvhProvisionCall(method: "GET" | "POST", path: string) {
  const allowed = method === "GET" ? PROVISION_GET.test(path) : PROVISION_POST.test(path);
  if (!allowed) {
    throw new Error("OVH path is not allowed for CloudOps provision");
  }
}

export function assertOvhPowerPath(path: string) {
  if (!POWER_POST.test(path)) {
    throw new Error("OVH path is not allowed for CloudOps power");
  }
}

export async function ovhPowerCall(
  credentials: OvhCredentials,
  path: string,
): Promise<unknown> {
  assertOvhPowerPath(path);
  return ovhSigned(credentials, "POST", path, "", 25_000);
}

export function assertOvhRenewCall(method: "GET" | "POST" | "PUT", path: string) {
  const allowed =
    method === "GET" ? RENEW_GET.test(path) : method === "POST" ? RENEW_POST.test(path) : RENEW_PUT.test(path);
  if (!allowed) {
    throw new Error("OVH path is not allowed for CloudOps renew");
  }
}

export async function ovhRenewCall(
  credentials: OvhCredentials,
  method: "GET" | "POST" | "PUT",
  path: string,
  payload?: unknown,
): Promise<unknown> {
  assertOvhRenewCall(method, path);
  const body = method === "GET" ? "" : JSON.stringify(payload ?? {});
  return ovhSigned(credentials, method, path, body, method === "GET" ? 15_000 : 25_000);
}

export function assertOvhRecoveryCall(method: "GET" | "POST" | "DELETE", path: string) {
  const allowed =
    method === "GET" ? RECOVERY_GET.test(path) : method === "POST" ? RECOVERY_POST.test(path) : RECOVERY_DELETE.test(path);
  if (!allowed) {
    throw new Error("OVH path is not allowed for CloudOps recovery");
  }
}

export async function ovhRecoveryCall(
  credentials: OvhCredentials,
  method: "GET" | "POST" | "DELETE",
  path: string,
  payload?: unknown,
): Promise<unknown> {
  assertOvhRecoveryCall(method, path);
  const body = method === "GET" || method === "DELETE" ? "" : JSON.stringify(payload ?? {});
  return ovhSigned(credentials, method, path, body, method === "GET" ? 15_000 : 25_000);
}

export async function ovhProvisionCall(
  credentials: OvhCredentials,
  method: "GET" | "POST",
  path: string,
  payload?: unknown,
): Promise<unknown> {
  assertOvhProvisionCall(method, path);
  const body = method === "POST" ? JSON.stringify(payload ?? {}) : "";
  // Cart offer lists regularly take more than ten seconds.
  const timeoutMs = method === "POST" ? 25_000 : path.startsWith("/order/cart/") ? 40_000 : 15_000;
  return ovhSigned(credentials, method, path, body, timeoutMs);
}

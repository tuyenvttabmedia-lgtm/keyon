import { createHash } from "crypto";

export const CLOUDOPS_OVH_ENDPOINT = "https://ca.api.ovh.com/1.0";
export const CLOUDOPS_PROVIDER_ACCOUNT_ID = "cloudops-ovh-we";

const READ_PATH =
  /^\/(?:auth\/time|me|vps|vps\/[A-Za-z0-9._-]+(?:\/(?:ips|serviceInfos|datacenter|images\/current))?)$/;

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

export function setOvhTransportForTest(next: OvhTransport | null) {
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

export async function ovhGet(
  credentials: OvhCredentials,
  path: string,
): Promise<unknown> {
  assertOvhReadPath(path);
  await loadTimeDelta(credentials.endpoint);
  const url = `${endpointBase(credentials.endpoint)}${path}`;
  const timestamp = Math.floor(Date.now() / 1000) + timeDeltaSec;
  const signature = signOvhRequest({
    applicationSecret: credentials.applicationSecret,
    consumerKey: credentials.consumerKey,
    method: "GET",
    url,
    body: "",
    timestamp,
  });

  let response: Response;
  try {
    response = await transport(url, {
      method: "GET",
      headers: {
        "X-Ovh-Application": credentials.applicationKey,
        "X-Ovh-Consumer": credentials.consumerKey,
        "X-Ovh-Timestamp": String(timestamp),
        "X-Ovh-Signature": signature,
      },
      signal: AbortSignal.timeout(15_000),
    });
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    if (name === "TimeoutError" || name === "AbortError") {
      throw new OvhHttpError(0, "OVH timeout");
    }
    throw new OvhHttpError(0, "OVH unreachable");
  }

  if (!response.ok) {
    throw new OvhHttpError(response.status, `OVH read failed (${response.status})`);
  }
  const text = await response.text();
  if (!text) return null;
  return JSON.parse(text) as unknown;
}

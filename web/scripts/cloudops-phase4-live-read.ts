/**
 * Read-only OVHcloud probe. Prints status only. Does not read the VPS catalog.
 * Keys come from env or CLOUDOPS_OVH_KEY_FILE. Never prints secrets.
 */
import { readFileSync } from "fs";
import {
  CLOUDOPS_OVH_ENDPOINT,
  ovhGet,
  type OvhCredentials,
} from "../src/server/cloudops/ovh-client";

function parseKeyFile(path: string): OvhCredentials {
  const lines = readFileSync(path, "utf8")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const valueAfter = (label: string) => {
    const line = lines.find((item) => item.toLowerCase().startsWith(label.toLowerCase()));
    if (!line) throw new Error(`missing ${label}`);
    const split = line.search(/[:=]/);
    const value = split >= 0 ? line.slice(split + 1).trim() : "";
    if (!value) throw new Error(`missing ${label}`);
    return value;
  };
  return {
    applicationKey: valueAfter("Application key"),
    applicationSecret: valueAfter("Application secret"),
    consumerKey: valueAfter("Consumer Key"),
    endpoint: CLOUDOPS_OVH_ENDPOINT,
  };
}

function credentials(): OvhCredentials {
  const file = process.env.CLOUDOPS_OVH_KEY_FILE?.trim();
  if (file) return parseKeyFile(file);
  const applicationKey = (process.env.OVH_APPLICATION_KEY ?? "").trim();
  const applicationSecret = (process.env.OVH_APPLICATION_SECRET ?? "").trim();
  const consumerKey = (process.env.OVH_CONSUMER_KEY ?? "").trim();
  if (!applicationKey || !applicationSecret || !consumerKey) {
    throw new Error("OVH credentials missing");
  }
  return {
    applicationKey,
    applicationSecret,
    consumerKey,
    endpoint: (process.env.OVH_API_ENDPOINT ?? CLOUDOPS_OVH_ENDPOINT).trim(),
  };
}

async function main() {
  const creds = credentials();
  const me = (await ovhGet(creds, "/me")) as {
    subsidiary?: string;
    ovhSubsidiary?: string;
    country?: string;
  };
  const listed = await ovhGet(creds, "/vps");
  const count = Array.isArray(listed) ? listed.length : -1;
  console.log(
    JSON.stringify({
      me: "ok",
      subsidiary: me.ovhSubsidiary ?? me.subsidiary ?? null,
      country: me.country ?? null,
      vpsCount: count,
    }),
  );
}

main().catch((error) => {
  const message = error instanceof Error ? error.message : "read failed";
  console.error(message);
  process.exit(1);
});

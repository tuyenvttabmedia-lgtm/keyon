import { CLOUDNEST_ENDPOINT } from "@/server/cloudops/providers/cloudnest-client";
import { CLOUDOPS_CONSOLE_VENDOR, isCloudOpsConsoleVendorName } from "@/lib/cloudops-console-relay";

export const dynamic = "force-dynamic";

const cache = new Map<string, { body: string; until: number }>();
const TTL_MS = 4 * 60 * 60 * 1000;

export async function GET(_req: Request, context: { params: Promise<{ name: string }> }) {
  const { name } = await context.params;
  if (!isCloudOpsConsoleVendorName(name)) return new Response("Not found", { status: 404 });
  const hit = cache.get(name);
  if (hit && hit.until > Date.now()) {
    return script(hit.body);
  }
  const upstream = await fetch(`${CLOUDNEST_ENDPOINT}${CLOUDOPS_CONSOLE_VENDOR[name]}`, {
    signal: AbortSignal.timeout(20_000),
    headers: { Accept: "application/javascript" },
  });
  if (!upstream.ok) return new Response("Console unavailable", { status: 502 });
  const body = await upstream.text();
  if (/sportal\.cloudnest\.vn|cloudnest/i.test(body)) return new Response("Console unavailable", { status: 502 });
  cache.set(name, { body, until: Date.now() + TTL_MS });
  return script(body);
}

function script(body: string) {
  return new Response(body, {
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex",
    },
  });
}

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jwtVerify } from "jose";
import type { UserRole } from "@prisma/client";
import { staffCanSeeAdminPath } from "@/lib/staff-access";

/**
 * Resolve public origin behind nginx/Cloudflare.
 * Next behind `next start -H 127.0.0.1` often has req.url host=localhost —
 * absolute redirects must NOT use that host.
 */
function publicOrigin(req: NextRequest): string {
  const envBase = (process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/\/$/, "");
  const forwardedHost = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const hostHeader = req.headers.get("host")?.split(",")[0]?.trim();
  const host = forwardedHost || hostHeader || "";
  const protoHeader = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const proto = protoHeader === "http" || protoHeader === "https" ? protoHeader : "https";

  const hostIsLoopback =
    !host ||
    host.startsWith("localhost") ||
    host.startsWith("127.0.0.1") ||
    host.startsWith("[::1]");

  if (hostIsLoopback) {
    return envBase || "https://keyon.vn";
  }
  return `${proto}://${host}`;
}

function redirectPublic(req: NextRequest, path: string) {
  return NextResponse.redirect(new URL(path, publicOrigin(req)));
}

/** Permanent redirect (308) for legacy Knowledge URLs — one hop before slash normalize. */
function permanentRedirectPublic(req: NextRequest, path: string) {
  return NextResponse.redirect(new URL(path, publicOrigin(req)), 308);
}

/**
 * Server-side Admin path gate (complements client AdminPathGuard).
 * Role from JWT only — APIs still enforce capabilities + DB session + TOTP.
 * Also blocks cross-site cookie mutations on /api/* (CSRF).
 */
export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const method = req.method.toUpperCase();

  // Phase A Hotfix 1 — Knowledge trailing-slash + hub: single-hop 308 (scoped; not global slash policy).
  if (pathname === "/knowledge" || pathname === "/knowledge/") {
    return permanentRedirectPublic(req, "/kien-thuc");
  }
  if (pathname === "/knowledge/news" || pathname === "/knowledge/news/") {
    return permanentRedirectPublic(req, "/kien-thuc/tin-tuc");
  }

  // Design-system demos — not part of public storefront in production.
  if (pathname === "/demo" || pathname.startsWith("/demo/")) {
    const allow =
      process.env.ALLOW_DEMO === "1" || process.env.ALLOW_DEMO === "true";
    if (process.env.NODE_ENV === "production" && !allow) {
      return new NextResponse("Not Found", { status: 404 });
    }
    return NextResponse.next();
  }

  if (
    pathname.startsWith("/api/") &&
    method !== "GET" &&
    method !== "HEAD" &&
    method !== "OPTIONS"
  ) {
    // Webhooks / public payment callbacks must stay Origin-agnostic
    const csrfExempt =
      pathname.startsWith("/api/payments/webhook") ||
      pathname.startsWith("/api/webhooks") ||
      pathname.startsWith("/api/health");
    if (!csrfExempt) {
      const secFetchSite = (req.headers.get("sec-fetch-site") ?? "").toLowerCase();
      if (secFetchSite === "cross-site") {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      const origin = req.headers.get("origin");
      if (origin) {
        try {
          const hostname = new URL(origin).hostname.toLowerCase();
          const envBase = (process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/\/$/, "");
          const allowed = new Set(["keyon.vn", "www.keyon.vn"]);
          if (envBase) {
            try {
              allowed.add(new URL(envBase).hostname.toLowerCase());
            } catch {
              /* ignore */
            }
          }
          if (process.env.NODE_ENV !== "production") {
            allowed.add("localhost");
            allowed.add("127.0.0.1");
          }
          if (!allowed.has(hostname)) {
            return NextResponse.json({ error: "Forbidden" }, { status: 403 });
          }
        } catch {
          return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }
      }
    }
  }

  if (!pathname.startsWith("/admin")) {
    return NextResponse.next();
  }

  const token = req.cookies.get("keyon_session")?.value;
  if (!token) {
    return redirectPublic(req, "/login");
  }

  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 16) {
    // Fail closed — never open /admin if Edge cannot verify JWT
    return redirectPublic(req, "/login");
  }

  try {
    const { payload } = await jwtVerify(
      token,
      new TextEncoder().encode(secret),
    );
    const role = payload.role;
    if (typeof role !== "string") {
      return redirectPublic(req, "/login");
    }
    if (!staffCanSeeAdminPath(role as UserRole, pathname)) {
      return redirectPublic(req, "/admin");
    }
  } catch {
    return redirectPublic(req, "/login");
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/admin",
    "/admin/:path*",
    "/api/:path*",
    "/demo",
    "/demo/:path*",
    "/knowledge",
    "/knowledge/",
    "/knowledge/news",
    "/knowledge/news/",
  ],
};

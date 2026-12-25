import { createHash, randomBytes } from "crypto";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import type { UserRole } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  CLOUDOPS_PORTAL_AUDIENCE,
  CLOUDOPS_PORTAL_COOKIE,
} from "@/lib/cloudops-portal";
import {
  createAuthSession,
  isAuthSessionActive,
  newSessionJti,
  touchAuthSession,
} from "@/server/auth/sessions";

const TICKET_TTL_MS = 60_000;

export type PortalSessionUser = {
  id: string;
  email: string;
  role: UserRole;
  name?: string | null;
  jti: string;
  parentJti?: string | null;
};

function secret() {
  const value = process.env.SESSION_SECRET;
  if (!value || value.length < 16) throw new Error("SESSION_SECRET missing");
  return new TextEncoder().encode(value);
}

function hashCode(code: string) {
  return createHash("sha256").update(code).digest("hex");
}

export async function createPortalTicket(userId: string, parentJti?: string | null) {
  const code = randomBytes(32).toString("base64url");
  await prisma.cloudPortalTicket.create({
    data: {
      userId,
      parentJti: parentJti || null,
      codeHash: hashCode(code),
      expiresAt: new Date(Date.now() + TICKET_TTL_MS),
    },
  });
  return code;
}

export async function consumePortalTicket(code: string) {
  const trimmed = code.trim();
  if (!trimmed) return null;
  const ticket = await prisma.cloudPortalTicket.findUnique({
    where: { codeHash: hashCode(trimmed) },
  });
  if (!ticket || ticket.usedAt || ticket.expiresAt.getTime() <= Date.now()) return null;
  const updated = await prisma.cloudPortalTicket.updateMany({
    where: { id: ticket.id, usedAt: null },
    data: { usedAt: new Date() },
  });
  if (updated.count !== 1) return null;
  const user = await prisma.user.findUnique({
    where: { id: ticket.userId },
    select: { id: true, email: true, role: true, name: true, disabledAt: true },
  });
  if (!user || user.disabledAt) return null;
  return { ...user, parentJti: ticket.parentJti };
}

export async function createPortalSessionToken(user: {
  id: string;
  email: string;
  role: UserRole;
  name?: string | null;
  jti: string;
  parentJti?: string | null;
}) {
  return new SignJWT({
    email: user.email,
    role: user.role,
    name: user.name ?? null,
    jti: user.jti,
    parentJti: user.parentJti ?? null,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setJti(user.jti)
    .setAudience(CLOUDOPS_PORTAL_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(secret());
}

export async function issuePortalSession(input: {
  userId: string;
  parentJti?: string | null;
  userAgent?: string | null;
  ip?: string | null;
}) {
  const user = await prisma.user.findUnique({
    where: { id: input.userId },
    select: { id: true, email: true, role: true, name: true, disabledAt: true },
  });
  if (!user || user.disabledAt) return null;
  if (input.parentJti) {
    const parentActive = await isAuthSessionActive(input.parentJti);
    if (!parentActive) return null;
  }
  const jti = newSessionJti();
  await createAuthSession({
    userId: user.id,
    jti,
    userAgent: input.userAgent,
    ip: input.ip,
  });
  const token = await createPortalSessionToken({ ...user, jti, parentJti: input.parentJti ?? null });
  return { token, user };
}

export async function readPortalSession(): Promise<PortalSessionUser | null> {
  const jar = await cookies();
  const token = jar.get(CLOUDOPS_PORTAL_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), {
      audience: CLOUDOPS_PORTAL_AUDIENCE,
    });
    if (!payload.sub || typeof payload.email !== "string" || typeof payload.role !== "string") {
      return null;
    }
    const jti = typeof payload.jti === "string" ? payload.jti : "";
    if (!jti) return null;
    const active = await isAuthSessionActive(jti);
    if (!active) return null;
    const parentJti = typeof payload.parentJti === "string" ? payload.parentJti : "";
    if (parentJti) {
      const parentActive = await isAuthSessionActive(parentJti);
      if (!parentActive) return null;
    }
    void touchAuthSession(jti);
    const account = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: { disabledAt: true, role: true, email: true, name: true },
    });
    if (!account || account.disabledAt) return null;
    return {
      id: payload.sub,
      email: account.email,
      role: account.role,
      name: account.name,
      jti,
      parentJti: typeof payload.parentJti === "string" ? payload.parentJti : null,
    };
  } catch {
    return null;
  }
}

export function portalSessionCookie(token: string) {
  return {
    name: CLOUDOPS_PORTAL_COOKIE,
    value: token,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  };
}

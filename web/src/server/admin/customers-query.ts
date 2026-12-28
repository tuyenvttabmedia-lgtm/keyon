import "server-only";

import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  parseVndBound,
  type AdminCustomerListRow,
  type CustomersListQuery,
} from "@/lib/admin-customers";
import { normalizeCustomerEmail } from "@/lib/admin-customer-orders";

const NEW_CUSTOMER_DAYS = 7;

const AWAITING_ORDER_STATUSES = [
  "PENDING_PAYMENT",
  "PAID",
  "FULFILLING",
] as const;

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function endOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return x;
}

function parseYmd(s: string | undefined): Date | null {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(`${s}T00:00:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

function buildWhere(
  input: CustomersListQuery,
  awaitingUser?: Prisma.UserWhereInput,
): Prisma.UserWhereInput {
  const parts: Prisma.UserWhereInput[] = [{ role: "CUSTOMER" }];
  const q = (input.q ?? "").trim();
  if (q) {
    parts.push({
      OR: [
        { email: { contains: q, mode: "insensitive" } },
        { name: { contains: q, mode: "insensitive" } },
        { phone: { contains: q, mode: "insensitive" } },
      ],
    });
  }

  if (input.verified === "verified") {
    parts.push({ emailVerifiedAt: { not: null } });
  } else if (input.verified === "unverified") {
    parts.push({ emailVerifiedAt: null });
  }

  if (input.isNew === "yes") {
    const since = new Date();
    since.setDate(since.getDate() - NEW_CUSTOMER_DAYS);
    parts.push({ createdAt: { gte: since } });
  } else if (input.isNew === "no") {
    const since = new Date();
    since.setDate(since.getDate() - NEW_CUSTOMER_DAYS);
    parts.push({ createdAt: { lt: since } });
  }

  const from = parseYmd(input.from);
  const to = parseYmd(input.to);
  if (from || to) {
    parts.push({
      createdAt: {
        ...(from ? { gte: startOfDay(from) } : {}),
        ...(to ? { lte: endOfDay(to) } : {}),
      },
    });
  }

  if (input.awaiting === "yes" && awaitingUser) {
    parts.push(awaitingUser);
  } else if (input.awaiting === "no" && awaitingUser) {
    parts.push({ NOT: awaitingUser });
  }

  if (input.ticket === "yes") {
    parts.push({
      tickets: { some: { status: { in: ["OPEN", "IN_PROGRESS"] } } },
    });
  } else if (input.ticket === "no") {
    parts.push({
      NOT: {
        tickets: { some: { status: { in: ["OPEN", "IN_PROGRESS"] } } },
      },
    });
  }

  if (parts.length === 1) return parts[0]!;
  return { AND: parts };
}

export async function queryAdminCustomers(input: CustomersListQuery): Promise<{
  rows: AdminCustomerListRow[];
  totalMatched: number;
}> {
  const awaitingOrders = await prisma.order.findMany({
    where: {
      OR: [
        { status: { in: [...AWAITING_ORDER_STATUSES] } },
        {
          fulfillmentJobs: {
            some: {
              status: {
                in: ["WAITING_HUMAN", "WAITING_STOCK", "FAILED", "QUEUED", "PROCESSING"],
              },
            },
          },
        },
      ],
    },
    select: { userId: true, email: true },
  });
  const awaitingIds = [...new Set(awaitingOrders.map((o) => o.userId).filter(Boolean))] as string[];
  const awaitingEmails = [
    ...new Set(
      awaitingOrders
        .filter((o) => !o.userId)
        .map((o) => normalizeCustomerEmail(o.email)),
    ),
  ];
  const awaitingUser: Prisma.UserWhereInput = {
    OR: [
      ...(awaitingIds.length ? [{ id: { in: awaitingIds } }] : []),
      ...awaitingEmails.map((email) => ({
        email: { equals: email, mode: "insensitive" as const },
      })),
    ],
  };
  if (awaitingUser.OR && awaitingUser.OR.length === 0) {
    awaitingUser.OR = [{ id: "__none__" }];
  }

  const where = buildWhere(input, awaitingUser);
  const users = await prisma.user.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 200,
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      createdAt: true,
      emailVerifiedAt: true,
      totpEnabledAt: true,
      tickets: {
        where: { status: { in: ["OPEN", "IN_PROGRESS"] } },
        select: { id: true },
        take: 5,
      },
      authSessions: {
        where: { revokedAt: null },
        orderBy: { lastSeenAt: "desc" },
        take: 1,
        select: { lastSeenAt: true },
      },
    },
  });

  const ids = users.map((u) => u.id);
  const ownedOrders =
    ids.length === 0
      ? []
      : await prisma.order.findMany({
          where: {
            OR: [
              { userId: { in: ids } },
              { userId: null },
            ],
          },
          orderBy: { createdAt: "desc" },
          select: {
            userId: true,
            email: true,
            code: true,
            status: true,
            totalVnd: true,
            createdAt: true,
            fulfillmentJobs: {
              where: {
                status: {
                  in: ["WAITING_HUMAN", "WAITING_STOCK", "FAILED", "QUEUED", "PROCESSING"],
                },
              },
              select: { id: true },
              take: 1,
            },
          },
        });

  const ordersByUser = new Map<string, typeof ownedOrders>();
  const userIdByEmail = new Map(
    users.map((u) => [normalizeCustomerEmail(u.email), u.id]),
  );
  for (const order of ownedOrders) {
    const ownerId =
      order.userId ?? userIdByEmail.get(normalizeCustomerEmail(order.email));
    if (!ownerId) continue;
    const list = ordersByUser.get(ownerId) ?? [];
    list.push(order);
    ordersByUser.set(ownerId, list);
  }

  const minSpend = parseVndBound(input.minSpend);
  const maxSpend = parseVndBound(input.maxSpend);

  let rows: AdminCustomerListRow[] = users.map((u) => {
    const orders = ordersByUser.get(u.id) ?? [];
    const last = orders[0];
    const paid = orders.filter((o) =>
      ["COMPLETED", "PAID", "FULFILLING"].includes(o.status),
    );
    const totalSpendVnd = paid.reduce((sum, o) => sum + o.totalVnd, 0);
    const hasAwaiting = orders.some(
      (o) =>
        (AWAITING_ORDER_STATUSES as readonly string[]).includes(o.status) ||
        o.fulfillmentJobs.length > 0,
    );
    return {
      id: u.id,
      name: u.name,
      email: u.email,
      phone: u.phone,
      createdAt: u.createdAt.toISOString(),
      emailVerified: Boolean(u.emailVerifiedAt),
      totpEnabled: Boolean(u.totpEnabledAt),
      orderCount: orders.length,
      totalSpendVnd,
      lastOrderAt: last?.createdAt.toISOString() ?? null,
      lastOrderCode: last?.code ?? null,
      hasAwaiting,
      openTicketCount: u.tickets.length,
      lastSeenAt: u.authSessions[0]?.lastSeenAt.toISOString() ?? null,
    };
  });

  if (minSpend != null) {
    rows = rows.filter((r) => r.totalSpendVnd >= minSpend);
  }
  if (maxSpend != null) {
    rows = rows.filter((r) => r.totalSpendVnd <= maxSpend);
  }

  const totalMatched = rows.length;
  return { rows: rows.slice(0, 100), totalMatched };
}

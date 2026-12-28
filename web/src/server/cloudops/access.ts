import { prisma } from "@/lib/db";
import {
  customerCanAccessOrder,
  customerOrderWhere,
  type CustomerActor,
} from "@/server/org/customer-order-access";
import { PORTAL_PENDING_TAKE, PORTAL_SERVICE_TAKE } from "@/lib/portal-copy";
import { cloudOpsCustomerSkuPrefixes, cloudOpsLiveSkuIn } from "@/lib/cloudops-order";

export async function countCustomerCloudServices(
  actor: CustomerActor,
  opts?: {
    family?: "VPS" | "DEDICATED" | "PUBLIC_CLOUD";
    active?: boolean;
    expiringDays?: number;
    providerState?: string;
  },
) {
  const orderWhere = await customerOrderWhere(actor);
  const now = new Date();
  return prisma.cloudService.count({
    where: {
      order: orderWhere,
      ...(opts?.family ? { family: opts.family } : {}),
      ...(opts?.active ? { status: "ACTIVE", expiresAt: { gte: now } } : {}),
      ...(opts?.expiringDays
        ? {
            status: "ACTIVE",
            expiresAt: {
              gte: now,
              lte: new Date(now.getTime() + opts.expiringDays * 24 * 60 * 60 * 1000),
            },
          }
        : {}),
      ...(opts?.providerState
        ? {
            resources: {
              some: {
                providerState: opts.providerState,
                ...(opts.family === "VPS" ? { kind: "VPS" } : {}),
                ...(opts.family === "DEDICATED" ? { kind: "DEDICATED_SERVER" } : {}),
              },
            },
          }
        : {}),
    },
  });
}

export async function countCustomerPublicCloudResources(actor: CustomerActor) {
  const orderWhere = await customerOrderWhere(actor);
  return prisma.cloudResource.count({
    where: {
      cloudService: { order: orderWhere, family: "PUBLIC_CLOUD" },
      kind: { not: "PROJECT" },
    },
  });
}

export async function countCustomerCloudOperations(
  actor: CustomerActor,
  opts?: { open?: boolean; failed?: boolean },
) {
  const orderWhere = await customerOrderWhere(actor);
  return prisma.cloudOperation.count({
    where: {
      cloudService: { order: orderWhere },
      ...(opts?.open ? { status: { in: ["RUNNING", "UNKNOWN", "PENDING"] } } : {}),
      ...(opts?.failed ? { status: "FAILED" } : {}),
    },
  });
}

export async function listCustomerCloudOperations(actor: CustomerActor, take = 80) {
  const orderWhere = await customerOrderWhere(actor);
  return prisma.cloudOperation.findMany({
    where: { cloudService: { order: orderWhere } },
    orderBy: { createdAt: "desc" },
    take,
    include: {
      cloudService: {
        select: {
          id: true,
          sku: true,
          family: true,
          osImage: true,
          order: { select: { code: true } },
          resources: {
            take: 1,
            orderBy: { createdAt: "asc" },
            select: { hostname: true, ipv4: true, providerResourceId: true },
          },
        },
      },
    },
  });
}

const CUSTOMER_RENEWALS = {
  NOT: {
    status: { in: ["PENDING_PAYMENT" as const, "FAILED" as const] },
    orderItem: { order: { status: { in: ["CANCELLED" as const, "PAYMENT_FAILED" as const] }, paidAt: null } },
  },
};

export async function listCustomerCloudServices(actor: CustomerActor) {
  const orderWhere = await customerOrderWhere(actor);
  return prisma.cloudService.findMany({
    where: { order: orderWhere },
    include: {
      resources: {
        orderBy: { createdAt: "asc" },
        include: { dedicatedSpec: true },
      },
      usageRecords: { orderBy: { periodStart: "desc" }, take: 40 },
      order: { select: { code: true, status: true, paidAt: true } },
      orderItem: { select: { variant: { select: { planSpecs: true, name: true, product: { select: { name: true } } } } } },
      operations: {
        take: 4,
        orderBy: { createdAt: "desc" },
        select: { id: true, type: true, status: true },
      },
      renewals: {
        where: CUSTOMER_RENEWALS,
        take: 8,
        orderBy: { createdAt: "desc" },
        include: {
          orderItem: {
            select: { order: { select: { id: true, code: true, status: true, paidAt: true } } },
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: PORTAL_SERVICE_TAKE,
  });
}

export async function getCustomerCloudService(actor: CustomerActor, id: string) {
  const service = await prisma.cloudService.findUnique({
    where: { id },
    include: {
      resources: {
        orderBy: { createdAt: "asc" },
        include: { dedicatedSpec: true },
      },
      usageRecords: { orderBy: { periodStart: "desc" }, take: 40 },
      order: { select: { id: true, userId: true, email: true, code: true, status: true, paidAt: true } },
      orderItem: { select: { variant: { select: { planSpecs: true, name: true, product: { select: { name: true } } } } } },
      renewals: {
        where: CUSTOMER_RENEWALS,
        take: 12,
        orderBy: { createdAt: "desc" },
        include: {
          orderItem: {
            select: {
              order: {
                select: {
                  id: true,
                  code: true,
                  status: true,
                  paidAt: true,
                  payments: { select: { status: true }, orderBy: { createdAt: "desc" }, take: 1 },
                },
              },
            },
          },
        },
      },
    },
  });
  if (!service) return null;
  const allowed = await customerCanAccessOrder(actor, service.order);
  if (!allowed) return null;
  return service;
}

export async function listCustomerPendingCloudOrders(actor: CustomerActor) {
  const orderWhere = await customerOrderWhere(actor);
  return prisma.orderItem.findMany({
    where: {
      variant: { sku: cloudOpsLiveSkuIn() },
      cloudRenewal: { is: null },
      deliveries: { none: {} },
      order: {
        ...orderWhere,
        status: { in: ["PAID", "FULFILLING", "PENDING_PAYMENT"] },
      },
    },
    include: {
      order: {
        select: {
          id: true,
          code: true,
          status: true,
          paidAt: true,
          payments: { select: { status: true } },
        },
      },
      fulfillmentJobs: { orderBy: { createdAt: "desc" }, take: 1 },
      cloudProvisionAttempt: { select: { status: true } },
      cloudService: {
        select: {
          id: true,
          resources: { select: { status: true, providerState: true, ipv4: true, providerAccountId: true }, take: 1 },
        },
      },
      variant: { select: { sku: true, name: true, product: { select: { name: true } } } },
    },
    orderBy: { order: { createdAt: "desc" } },
    take: PORTAL_PENDING_TAKE,
  });
}

export async function customerHasCloudPortalAccess(actor: CustomerActor) {
  const orderWhere = await customerOrderWhere(actor);
  const paidOrders = await prisma.order.count({
    where: {
      AND: [
        orderWhere,
        { status: { in: ["PAID", "FULFILLING", "COMPLETED"] } },
        { paidAt: { not: null } },
        { payments: { some: { status: "SUCCEEDED" } } },
        {
          OR: [
            { items: { some: { variant: { sku: cloudOpsLiveSkuIn() } } } },
            ...cloudOpsCustomerSkuPrefixes().map((prefix) => ({
              items: { some: { variant: { sku: { startsWith: prefix } } } },
            })),
            { items: { some: { cloudRenewal: { isNot: null } } } },
            { items: { some: { cloudService: { isNot: null } } } },
          ],
        },
      ],
    },
  });
  return paidOrders > 0;
}

export async function listAdminCloudServices() {
  return prisma.cloudService.findMany({
    include: {
      resources: { take: 1, orderBy: { createdAt: "asc" } },
      renewals: { take: 1, orderBy: { createdAt: "desc" } },
      order: { select: { id: true, code: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
}

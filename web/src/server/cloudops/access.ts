import { prisma } from "@/lib/db";
import {
  customerCanAccessOrder,
  customerOrderWhere,
  type CustomerActor,
} from "@/server/org/customer-order-access";
import { PORTAL_PENDING_TAKE, PORTAL_SERVICE_TAKE } from "@/lib/portal-copy";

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
      variant: { sku: { startsWith: "KYN-CS-VPS2-" } },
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
          resources: { select: { status: true, providerState: true, ipv4: true }, take: 1 },
        },
      },
      variant: { select: { sku: true, name: true, product: { select: { name: true } } } },
    },
    orderBy: { order: { createdAt: "desc" } },
    take: PORTAL_PENDING_TAKE,
  });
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

import { prisma } from "@/lib/db";
import {
  customerCanAccessOrder,
  customerOrderWhere,
  type CustomerActor,
} from "@/server/org/customer-order-access";

export async function listCustomerCloudServices(actor: CustomerActor) {
  const orderWhere = await customerOrderWhere(actor);
  return prisma.cloudService.findMany({
    where: { order: orderWhere },
    include: {
      resources: { take: 1, orderBy: { createdAt: "asc" } },
      order: { select: { code: true, status: true } },
      orderItem: { select: { variant: { select: { planSpecs: true } } } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
}

export async function getCustomerCloudService(actor: CustomerActor, id: string) {
  const service = await prisma.cloudService.findUnique({
    where: { id },
    include: {
      resources: { take: 1, orderBy: { createdAt: "asc" } },
      order: { select: { id: true, userId: true, email: true, code: true, status: true } },
      orderItem: { select: { variant: { select: { planSpecs: true, name: true } } } },
    },
  });
  if (!service) return null;
  const allowed = await customerCanAccessOrder(actor, service.order);
  if (!allowed) return null;
  return service;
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

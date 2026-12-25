import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { customerOrderWhere, type CustomerActor } from "@/server/org/customer-order-access";
import { cloudOrderPaymentLabel } from "@/lib/cloudops-labels";

export type PortalPurchaseRow = {
  id: string;
  orderId: string;
  orderCode: string;
  name: string;
  plan: string;
  sku: string;
  productSlug: string;
  status: string;
  statusLabel: string;
  paid: boolean;
  paidAt: Date | null;
  createdLabel: string;
  totalVnd: number;
};

export type PortalTicketRow = {
  id: string;
  subject: string;
  body: string;
  status: string;
  statusLabel: string;
  adminNote: string | null;
  createdLabel: string;
};

export type PortalNotificationRow = {
  id: string;
  title: string;
  body: string;
  href: string | null;
  read: boolean;
  createdLabel: string;
};

function ticketStatusLabel(status: string) {
  if (status === "OPEN") return "Mới mở";
  if (status === "IN_PROGRESS") return "Đang xử lý";
  if (status === "RESOLVED") return "Đã xử lý";
  if (status === "CLOSED") return "Đã đóng";
  return "Đã ghi nhận";
}

function matchesHosting(product: { categoryKey: string | null; slug: string; name: string }) {
  const key = (product.categoryKey ?? "").toLowerCase();
  const slug = product.slug.toLowerCase();
  const name = product.name.toLowerCase();
  if (slug.includes("vps") || name.includes("vps")) return false;
  return key === "hosting" || slug.includes("hosting") || name.includes("hosting");
}

function matchesDomain(product: { categoryKey: string | null; slug: string; name: string }) {
  const key = (product.categoryKey ?? "").toLowerCase();
  const slug = product.slug.toLowerCase();
  const name = product.name.toLowerCase();
  return key === "domain" || key === "domains" || slug.includes("ten-mien") || name.includes("tên miền") || name.includes("ten mien");
}

function matchesSsl(product: { categoryKey: string | null; slug: string; name: string }) {
  const key = (product.categoryKey ?? "").toLowerCase();
  const slug = product.slug.toLowerCase();
  const name = product.name.toLowerCase();
  return key === "ssl" || slug.includes("ssl") || /\bssl\b/.test(name);
}

async function loadPurchases(
  actor: CustomerActor,
  match: (product: { categoryKey: string | null; slug: string; name: string }) => boolean,
  productWhere: Prisma.ProductWhereInput,
) {
  const orderWhere = await customerOrderWhere(actor);
  const items = await prisma.orderItem.findMany({
    where: {
      order: {
        ...orderWhere,
        status: { notIn: ["CANCELLED", "DRAFT"] },
      },
      variant: { product: productWhere },
    },
    orderBy: { order: { createdAt: "desc" } },
    take: 80,
    select: {
      id: true,
      order: {
        select: {
          id: true,
          code: true,
          status: true,
          paidAt: true,
          createdAt: true,
          totalVnd: true,
        },
      },
      variant: {
        select: {
          sku: true,
          name: true,
          product: { select: { name: true, slug: true, categoryKey: true } },
        },
      },
    },
  });

  return items
    .filter((item) => match(item.variant.product))
    .map((item) => {
      const paid = Boolean(item.order.paidAt) || item.order.status === "PAID" || item.order.status === "COMPLETED" || item.order.status === "FULFILLING";
      return {
        id: item.id,
        orderId: item.order.id,
        orderCode: item.order.code,
        name: item.variant.product.name,
        plan: item.variant.name,
        sku: item.variant.sku,
        productSlug: item.variant.product.slug,
        status: item.order.status,
        statusLabel: cloudOrderPaymentLabel(item.order.status, item.order.paidAt),
        paid,
        paidAt: item.order.paidAt,
        createdLabel: item.order.createdAt.toLocaleDateString("vi-VN"),
        totalVnd: item.order.totalVnd,
      } satisfies PortalPurchaseRow;
    });
}

export async function loadPortalHostingPurchases(actor: CustomerActor) {
  return loadPurchases(actor, matchesHosting, {
    OR: [
      { categoryKey: "hosting" },
      { slug: { contains: "hosting", mode: "insensitive" } },
      { name: { contains: "hosting", mode: "insensitive" } },
    ],
  });
}

export async function loadPortalDomainPurchases(actor: CustomerActor) {
  return loadPurchases(actor, matchesDomain, {
    OR: [
      { categoryKey: { in: ["domain", "domains"] } },
      { slug: { contains: "ten-mien", mode: "insensitive" } },
      { name: { contains: "tên miền", mode: "insensitive" } },
      { name: { contains: "ten mien", mode: "insensitive" } },
    ],
  });
}

export async function loadPortalSslPurchases(actor: CustomerActor) {
  return loadPurchases(actor, matchesSsl, {
    OR: [
      { categoryKey: "ssl" },
      { slug: { contains: "ssl", mode: "insensitive" } },
      { name: { contains: "ssl", mode: "insensitive" } },
    ],
  });
}

export async function loadPortalCatalogOffers(kind: "domain" | "ssl") {
  const products = await prisma.product.findMany({
    where: { active: true },
    orderBy: { name: "asc" },
    select: {
      slug: true,
      name: true,
      categoryKey: true,
      variants: {
        where: { active: true },
        orderBy: { priceVnd: "asc" },
        take: 1,
        select: { priceVnd: true },
      },
    },
  });
  const match = kind === "domain" ? matchesDomain : matchesSsl;
  return products
    .filter((product) => match(product) && product.variants[0])
    .map((product) => ({
      slug: product.slug,
      name: product.name,
      priceVnd: product.variants[0]?.priceVnd ?? 0,
    }));
}

export async function loadPortalTickets(actor: CustomerActor) {
  const rows = await prisma.supportTicket.findMany({
    where: { userId: actor.id },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  return rows.map((row) => ({
    id: row.id,
    subject: row.subject,
    body: row.body,
    status: row.status,
    statusLabel: ticketStatusLabel(row.status),
    adminNote: row.adminNote,
    createdLabel: row.createdAt.toLocaleString("vi-VN"),
  })) satisfies PortalTicketRow[];
}

export async function loadPortalNotifications(actor: CustomerActor) {
  const rows = await prisma.userNotification.findMany({
    where: { userId: actor.id },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    body: row.body,
    href: row.href,
    read: Boolean(row.readAt),
    createdLabel: row.createdAt.toLocaleString("vi-VN"),
  })) satisfies PortalNotificationRow[];
}

export async function countPortalUnreadNotifications(userId: string) {
  return prisma.userNotification.count({
    where: { userId, readAt: null },
  });
}

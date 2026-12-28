import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { customerOrderWhere, type CustomerActor } from "@/server/org/customer-order-access";
import { cloudOrderPaymentLabel } from "@/lib/cloudops-labels";
import { portalPlanLabel } from "@/server/cloudops/portal-view";
import {
  PORTAL_CLOUD_ORDER_TAKE,
  PORTAL_NOTIFICATION_TAKE,
  PORTAL_PURCHASE_TAKE,
  PORTAL_TICKET_TAKE,
  portalTicketStatusLabel,
} from "@/lib/portal-copy";
import { cloudOpsHostingDomainFromTitle, cloudOpsLiveSkuIn, isCloudOpsHostingSku } from "@/lib/cloudops-order";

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
  createdAt: Date;
  createdLabel: string;
  totalVnd: number;
  lineVnd: number;
};

export type PortalCloudOrderRow = {
  id: string;
  code: string;
  status: string;
  paid: boolean;
  paidAt: Date | null;
  createdAt: Date;
  createdLabel: string;
  totalVnd: number;
  kind: string;
};

export type PortalTicketRow = {
  id: string;
  subject: string;
  body: string;
  status: string;
  statusLabel: string;
  adminNote: string | null;
  orderId: string | null;
  createdLabel: string;
  updatedLabel: string;
  updated: boolean;
};

export type PortalNotificationRow = {
  id: string;
  title: string;
  body: string;
  href: string | null;
  read: boolean;
  createdLabel: string;
};

function mapPortalTicket(row: {
  id: string;
  subject: string;
  body: string;
  status: string;
  adminNote: string | null;
  orderId: string | null;
  createdAt: Date;
  updatedAt: Date;
}): PortalTicketRow {
  return {
    id: row.id,
    subject: row.subject,
    body: row.body,
    status: row.status,
    statusLabel: portalTicketStatusLabel(row.status),
    adminNote: row.adminNote,
    orderId: row.orderId,
    createdLabel: row.createdAt.toLocaleString("vi-VN"),
    updatedLabel: row.updatedAt.toLocaleString("vi-VN"),
    updated: row.updatedAt.getTime() - row.createdAt.getTime() > 1000,
  };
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
    take: PORTAL_PURCHASE_TAKE,
    select: {
      id: true,
      quantity: true,
      unitPriceVnd: true,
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
        plan: portalPlanLabel(item.variant.product.name, item.variant.name),
        sku: item.variant.sku,
        productSlug: item.variant.product.slug,
        status: item.order.status,
        statusLabel: cloudOrderPaymentLabel(item.order.status, item.order.paidAt),
        paid,
        paidAt: item.order.paidAt,
        createdAt: item.order.createdAt,
        createdLabel: item.order.createdAt.toLocaleDateString("vi-VN"),
        totalVnd: item.order.totalVnd,
        lineVnd: item.unitPriceVnd * item.quantity,
      } satisfies PortalPurchaseRow;
    });
}

export async function loadPortalCloudOrders(actor: CustomerActor) {
  const orderWhere = await customerOrderWhere(actor);
  const orders = await prisma.order.findMany({
    where: {
      AND: [orderWhere],
      status: { notIn: ["CANCELLED", "DRAFT"] },
      OR: [
        { items: { some: { cloudService: { isNot: null } } } },
        { items: { some: { cloudRenewal: { isNot: null } } } },
        { items: { some: { variant: { sku: cloudOpsLiveSkuIn() } } } },
      ],
    },
    orderBy: { createdAt: "desc" },
    take: PORTAL_CLOUD_ORDER_TAKE,
    select: {
      id: true,
      code: true,
      status: true,
      paidAt: true,
      createdAt: true,
      totalVnd: true,
      items: {
        take: 8,
        select: {
          cloudRenewal: { select: { id: true } },
          variant: { select: { sku: true, name: true, product: { select: { name: true } } } },
        },
      },
    },
  });
  return orders.map((order) => {
    const renewal = order.items.some((item) => item.cloudRenewal);
    const first = order.items[0]?.variant;
    const plan = portalPlanLabel(first?.product.name, first?.name);
    const sku = first?.sku?.trim();
    const extra = order.items
      .slice(1)
      .map((item) => portalPlanLabel(item.variant.product.name, item.variant.name))
      .filter((name, index, rows) => name && rows.indexOf(name) === index && name !== plan);
    const base = renewal ? "Gia hạn VPS" : plan || "VPS / cloud";
    const withSku = sku ? `${base} · Mã gói ${sku}` : base;
    return {
      id: order.id,
      code: order.code,
      status: order.status,
      paid: Boolean(order.paidAt) || order.status === "PAID" || order.status === "COMPLETED" || order.status === "FULFILLING",
      paidAt: order.paidAt,
      createdAt: order.createdAt,
      createdLabel: order.createdAt.toLocaleDateString("vi-VN"),
      totalVnd: order.totalVnd,
      kind: extra.length > 0 ? `${withSku} · ${extra.join(" · ")}` : withSku,
    } satisfies PortalCloudOrderRow;
  });
}

async function countPurchases(
  actor: CustomerActor,
  productWhere: Prisma.ProductWhereInput,
  paid?: boolean,
) {
  const orderWhere = await customerOrderWhere(actor);
  return prisma.orderItem.count({
    where: {
      order: {
        AND: [orderWhere],
        status: { notIn: ["CANCELLED", "DRAFT"] },
        ...(paid === true
          ? { OR: [{ paidAt: { not: null } }, { status: { in: ["PAID", "COMPLETED", "FULFILLING"] } }] }
          : {}),
        ...(paid === false
          ? { paidAt: null, status: { notIn: ["PAID", "COMPLETED", "FULFILLING", "CANCELLED", "DRAFT"] } }
          : {}),
      },
      variant: { product: productWhere },
    },
  });
}

const HOSTING_PRODUCT_WHERE: Prisma.ProductWhereInput = {
  AND: [
    {
      OR: [
        { categoryKey: "hosting" },
        { slug: { contains: "hosting", mode: "insensitive" } },
        { name: { contains: "hosting", mode: "insensitive" } },
      ],
    },
    {
      NOT: {
        OR: [
          { slug: { contains: "vps", mode: "insensitive" } },
          { name: { contains: "vps", mode: "insensitive" } },
        ],
      },
    },
  ],
};

const DOMAIN_PRODUCT_WHERE: Prisma.ProductWhereInput = {
  OR: [
    { categoryKey: { in: ["domain", "domains"] } },
    { slug: { contains: "ten-mien", mode: "insensitive" } },
    { name: { contains: "tên miền", mode: "insensitive" } },
    { name: { contains: "ten mien", mode: "insensitive" } },
  ],
};

const SSL_PRODUCT_WHERE: Prisma.ProductWhereInput = {
  OR: [
    { categoryKey: "ssl" },
    { slug: { contains: "ssl", mode: "insensitive" } },
    { name: { contains: "ssl", mode: "insensitive" } },
  ],
};

export async function countPortalHostingPurchases(actor: CustomerActor, paid?: boolean) {
  return countPurchases(actor, HOSTING_PRODUCT_WHERE, paid);
}

export async function countPortalDomainPurchases(actor: CustomerActor, paid?: boolean) {
  return countPurchases(actor, DOMAIN_PRODUCT_WHERE, paid);
}

export async function countPortalSslPurchases(actor: CustomerActor, paid?: boolean) {
  return countPurchases(actor, SSL_PRODUCT_WHERE, paid);
}

const PORTAL_BILLING_ORDER_WHERE: Prisma.OrderWhereInput = {
  OR: [
    { items: { some: { cloudService: { isNot: null } } } },
    { items: { some: { cloudRenewal: { isNot: null } } } },
    { items: { some: { variant: { sku: cloudOpsLiveSkuIn() } } } },
    { items: { some: { variant: { product: HOSTING_PRODUCT_WHERE } } } },
    { items: { some: { variant: { product: DOMAIN_PRODUCT_WHERE } } } },
    { items: { some: { variant: { product: SSL_PRODUCT_WHERE } } } },
  ],
};

const PAID_ORDER_WHERE: Prisma.OrderWhereInput = {
  OR: [{ paidAt: { not: null } }, { status: { in: ["PAID", "COMPLETED", "FULFILLING"] } }],
};

const UNPAID_ORDER_WHERE: Prisma.OrderWhereInput = {
  paidAt: null,
  status: { notIn: ["PAID", "COMPLETED", "FULFILLING", "CANCELLED", "DRAFT"] },
};

export async function countPortalBillingOrders(actor: CustomerActor, paid?: boolean) {
  const orderWhere = await customerOrderWhere(actor);
  return prisma.order.count({
    where: {
      AND: [
        orderWhere,
        { status: { notIn: ["CANCELLED", "DRAFT"] } },
        PORTAL_BILLING_ORDER_WHERE,
        ...(paid === true ? [PAID_ORDER_WHERE] : []),
        ...(paid === false ? [UNPAID_ORDER_WHERE] : []),
      ],
    },
  });
}

export async function sumPortalPaidBilling(actor: CustomerActor) {
  const orderWhere = await customerOrderWhere(actor);
  const result = await prisma.order.aggregate({
    where: {
      AND: [orderWhere, { status: { notIn: ["CANCELLED", "DRAFT"] } }, PORTAL_BILLING_ORDER_WHERE, PAID_ORDER_WHERE],
    },
    _sum: { totalVnd: true },
  });
  return result._sum.totalVnd ?? 0;
}

export async function loadPortalHostingPurchases(actor: CustomerActor) {
  return loadPurchases(actor, matchesHosting, HOSTING_PRODUCT_WHERE);
}

/** Domain and service details for hosting purchases already scoped to the customer. */
export async function loadPortalHostingDetails(rows: Array<{ id: string; sku: string }>) {
  const ids = rows.filter((row) => isCloudOpsHostingSku(row.sku)).map((row) => row.id);
  if (ids.length === 0) return new Map<string, { domain: string | null; service: { id: string; status: string; expiresAt: Date } | null }>();
  const items = await prisma.orderItem.findMany({
    where: { id: { in: ids } },
    select: { id: true, title: true, cloudService: { select: { id: true, status: true, expiresAt: true, osImage: true } } },
  });
  return new Map(
    items.map((item) => [
      item.id,
      {
        domain: item.cloudService?.osImage || cloudOpsHostingDomainFromTitle(item.title),
        service: item.cloudService
          ? { id: item.cloudService.id, status: item.cloudService.status, expiresAt: item.cloudService.expiresAt }
          : null,
      },
    ]),
  );
}

export async function loadPortalDomainPurchases(actor: CustomerActor) {
  return loadPurchases(actor, matchesDomain, DOMAIN_PRODUCT_WHERE);
}

export async function loadPortalSslPurchases(actor: CustomerActor) {
  return loadPurchases(actor, matchesSsl, SSL_PRODUCT_WHERE);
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
        select: { id: true, sku: true, priceVnd: true },
      },
    },
  });
  const match = kind === "domain" ? matchesDomain : matchesSsl;
  return products
    .filter((product) => match(product) && product.variants[0])
    .map((product) => ({
      slug: product.slug,
      name: product.name,
      variantId: product.variants[0]?.id ?? "",
      sku: product.variants[0]?.sku ?? "",
      priceVnd: product.variants[0]?.priceVnd ?? 0,
    }));
}

export async function countPortalTickets(userId: string) {
  return prisma.supportTicket.count({ where: { userId } });
}

export async function countPortalTicketsByPrefix(userId: string, prefix: string) {
  return prisma.supportTicket.count({ where: { userId, subject: { startsWith: prefix } } });
}

export async function countPortalNotifications(userId: string) {
  return prisma.userNotification.count({ where: { userId } });
}

export async function loadPortalTicketsByPrefix(actor: CustomerActor, prefix: string) {
  const rows = await prisma.supportTicket.findMany({
    where: { userId: actor.id, subject: { startsWith: prefix } },
    orderBy: { createdAt: "desc" },
    take: PORTAL_TICKET_TAKE,
  });
  return rows.map(mapPortalTicket);
}

export async function loadPortalTickets(actor: CustomerActor) {
  const rows = await prisma.supportTicket.findMany({
    where: { userId: actor.id },
    orderBy: { createdAt: "desc" },
    take: PORTAL_TICKET_TAKE,
  });
  return rows.map(mapPortalTicket);
}

export async function loadPortalRelatedTickets(
  actor: CustomerActor,
  opts: { orderId: string; prefix: string },
) {
  const rows = await prisma.supportTicket.findMany({
    where: {
      userId: actor.id,
      OR: [{ orderId: opts.orderId }, { subject: { startsWith: opts.prefix } }],
    },
    orderBy: { createdAt: "desc" },
    take: PORTAL_TICKET_TAKE,
  });
  return rows.map(mapPortalTicket);
}

export async function loadPortalNotifications(actor: CustomerActor) {
  const rows = await prisma.userNotification.findMany({
    where: { userId: actor.id },
    orderBy: { createdAt: "desc" },
    take: PORTAL_NOTIFICATION_TAKE,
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

export async function countPortalOpenTickets(userId: string) {
  return prisma.supportTicket.count({
    where: { userId, status: { in: ["OPEN", "IN_PROGRESS"] } },
  });
}

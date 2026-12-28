import type { CloudOperationStatus, CloudOperationType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { cloudOpsGraceMs } from "@/server/cloudops/gates";
import { cloudFxProviderStatus, readLatestCloudFx } from "@/server/cloudops/fx";
import { mappingOsImages } from "@/server/cloudops/pricing";
import { isCloudProductFamily } from "@/server/cloudops/family";
import { CLOUDOPS_CAPABILITIES } from "@/server/cloudops/capabilities";
import { cloudOpsCustomerSkuPrefixes } from "@/lib/cloudops-order";

export const CLOUDOPS_ADMIN_PAGE_SIZE = 25;
const CLOUD_VARIANT_WHERE: Prisma.ProductVariantWhereInput = { OR: cloudOpsCustomerSkuPrefixes().map((prefix) => ({ sku: { startsWith: prefix } })) };
const STALE_SYNC_MS = 15 * 60 * 1000;
const EXPIRING_MS = 7 * 24 * 60 * 60 * 1000;

export const CLOUDOPS_ADMIN_SECTIONS = [
  ["overview", "Tổng quan"],
  ["orders", "Đơn và giao máy"],
  ["services", "Dịch vụ"],
  ["resources", "Tài nguyên"],
  ["operations", "Thao tác"],
  ["provider", "Nhà cung cấp"],
  ["pricing", "Catalog và giá"],
  ["renewals", "Gia hạn"],
  ["alerts", "Cảnh báo"],
] as const;

export type CloudOpsAdminSection = (typeof CLOUDOPS_ADMIN_SECTIONS)[number][0];

export type CloudOpsAdminQuery = {
  section: CloudOpsAdminSection;
  q: string;
  status: string;
  type: string;
  family: string;
  page: number;
};

function pageNumber(value: string | undefined) {
  const parsed = Number(value ?? "1");
  if (!Number.isFinite(parsed) || parsed < 1) return 1;
  return Math.floor(parsed);
}

export function parseCloudOpsAdminQuery(input: {
  section?: string;
  q?: string;
  status?: string;
  type?: string;
  family?: string;
  page?: string;
}): CloudOpsAdminQuery {
  const section = CLOUDOPS_ADMIN_SECTIONS.some(([id]) => id === input.section)
    ? (input.section as CloudOpsAdminSection)
    : "overview";
  return {
    section,
    q: (input.q ?? "").trim(),
    status: (input.status ?? "").trim(),
    type: (input.type ?? "").trim(),
    family: isCloudProductFamily((input.family ?? "").trim()) ? (input.family ?? "").trim() : "",
    page: pageNumber(input.page),
  };
}

export function cloudOpsAdminHref(
  section: CloudOpsAdminSection,
  extra?: { q?: string; status?: string; type?: string; family?: string; page?: number },
) {
  const params = new URLSearchParams({ section });
  if (extra?.q) params.set("q", extra.q);
  if (extra?.status) params.set("status", extra.status);
  if (extra?.type) params.set("type", extra.type);
  if (extra?.family) params.set("family", extra.family);
  if (extra?.page && extra.page > 1) params.set("page", String(extra.page));
  return `/admin/cloudops?${params.toString()}`;
}

function contains(query: string): Prisma.StringFilter {
  return { contains: query, mode: "insensitive" };
}

function pageSlice(page: number) {
  return {
    skip: (page - 1) * CLOUDOPS_ADMIN_PAGE_SIZE,
    take: CLOUDOPS_ADMIN_PAGE_SIZE,
  };
}

export async function loadCloudOpsOverview() {
  const now = Date.now();
  const expiringBefore = new Date(now + EXPIRING_MS);
  const [
    serviceCount,
    pendingJobs,
    runningMachines,
    failedMachines,
    runningOps,
    unknownOps,
    expiring,
    money,
    account,
    fx,
    snapshots,
    backupFees,
  ] = await Promise.all([
    prisma.cloudService.count(),
    prisma.fulfillmentJob.count({
      where: {
        status: "WAITING_HUMAN",
        orderItem: {
          variant: CLOUD_VARIANT_WHERE,
          cloudRenewal: { is: null },
        },
      },
    }),
    prisma.cloudResource.count({ where: { providerState: "running" } }),
    prisma.cloudResource.count({
      where: {
        OR: [{ status: { in: ["MISSING", "UNKNOWN"] } }, { providerState: { in: ["error", "unknown"] } }],
      },
    }),
    prisma.cloudOperation.count({ where: { status: { in: ["PENDING", "RUNNING"] } } }),
    prisma.cloudOperation.count({ where: { status: "UNKNOWN" } }),
    prisma.cloudService.count({
      where: { status: "ACTIVE", expiresAt: { lte: expiringBefore, gte: new Date(now) } },
    }),
    prisma.cloudService.findMany({
      select: { id: true, sku: true, salePriceVnd: true, costVnd: true },
    }),
    prisma.cloudProviderAccount.findFirst({
      where: { id: "cloudops-ovh-we" },
      select: {
        lastSyncAt: true,
        lastSyncOk: true,
        lastSyncNote: true,
        lastCatalogSyncAt: true,
        lastCatalogSyncNote: true,
      },
    }),
    readLatestCloudFx(),
    prisma.cloudCostSnapshot.findMany({
      orderBy: { createdAt: "desc" },
      select: { cloudServiceId: true, sku: true, marginComplete: true, estimatedCostVnd: true, backupFeeStatus: true },
    }),
    prisma.cloudBackupFee.findMany({ select: { sku: true, status: true, amountCents: true } }),
  ]);

  const sale = money.reduce((sum, row) => sum + row.salePriceVnd, 0);
  const cost = money.reduce((sum, row) => sum + row.costVnd, 0);
  const hasMoney = money.length > 0;
  const latestByService = new Map<string, (typeof snapshots)[number]>();
  for (const snapshot of snapshots) {
    if (snapshot.cloudServiceId && !latestByService.has(snapshot.cloudServiceId)) {
      latestByService.set(snapshot.cloudServiceId, snapshot);
    }
  }
  const backupBySku = new Map(backupFees.map((row) => [row.sku, row]));
  const marginComplete =
    hasMoney &&
    !fx.stale &&
    money.every((row) => {
      const snapshot = latestByService.get(row.id);
      const backup = backupBySku.get(row.sku);
      return (
        row.costVnd > 0 &&
        Boolean(snapshot?.marginComplete) &&
        snapshot?.estimatedCostVnd != null &&
        backup?.status === "RECORDED" &&
        backup.amountCents != null
      );
    });
  const syncStale =
    !account?.lastSyncAt || Date.now() - account.lastSyncAt.getTime() > STALE_SYNC_MS || account.lastSyncOk === false;

  return {
    serviceCount,
    pendingJobs,
    runningMachines,
    failedMachines,
    runningOps,
    unknownOps,
    expiring,
    hasMoney,
    saleVnd: sale,
    costVnd: cost,
    profitVnd: marginComplete ? sale - cost : null,
    marginComplete,
    account,
    syncStale,
    fx,
    graceHours: Math.round(cloudOpsGraceMs() / 3_600_000),
  };
}

export async function loadCloudOpsOrders(query: CloudOpsAdminQuery) {
  const family = isCloudProductFamily(query.family) ? query.family : null;
  const familySkus = family
    ? (
        await prisma.cloudPlanMapping.findMany({
          where: { family },
          select: { sku: true },
        })
      ).map((row) => row.sku)
    : [];
  const where: Prisma.OrderItemWhereInput = {
    AND: [
      { variant: CLOUD_VARIANT_WHERE },
      query.q
        ? {
            OR: [
              { title: contains(query.q) },
              { order: { code: contains(query.q) } },
              { order: { email: contains(query.q) } },
              { variant: { sku: contains(query.q) } },
            ],
          }
        : {},
      query.status === "pending"
        ? {
            cloudRenewal: { is: null },
            fulfillmentJobs: { some: { status: "WAITING_HUMAN" } },
            OR: [{ cloudProvisionAttempt: { is: null } }, { cloudProvisionAttempt: { status: "QUEUED" } }],
          }
        : query.status === "running"
          ? { cloudProvisionAttempt: { status: { in: ["RUNNING", "WAITING_MACHINE"] } } }
          : query.status === "unknown"
            ? { cloudProvisionAttempt: { status: "UNKNOWN" } }
            : query.status === "failed"
              ? { cloudProvisionAttempt: { status: "FAILED" } }
              : query.status === "ready"
                ? { cloudProvisionAttempt: { status: "SUCCEEDED" } }
                : query.status
                  ? { order: { status: query.status as Prisma.EnumOrderStatusFilter["equals"] } }
                  : {},
      family
        ? {
            OR: [
              { cloudService: { family } },
              { cloudRenewal: { cloudService: { family } } },
              { variant: { sku: { in: familySkus.length > 0 ? familySkus : ["__none__"] } } },
            ],
          }
        : {},
    ],
  };

  const [total, rows] = await Promise.all([
    prisma.orderItem.count({ where }),
    prisma.orderItem.findMany({
      where,
      include: {
        variant: { select: { sku: true, name: true } },
        order: {
          select: {
            id: true,
            code: true,
            email: true,
            status: true,
            paidAt: true,
            payments: { select: { status: true, provider: true }, orderBy: { createdAt: "desc" }, take: 1 },
          },
        },
        fulfillmentJobs: { orderBy: { createdAt: "desc" }, take: 1 },
        cloudProvisionAttempt: true,
        cloudRenewal: true,
        cloudService: { include: { resources: { take: 1, orderBy: { createdAt: "asc" } } } },
      },
      orderBy: { order: { createdAt: "desc" } },
      ...pageSlice(query.page),
    }),
  ]);
  return { total, rows };
}

export async function loadCloudOpsServices(query: CloudOpsAdminQuery) {
  const where: Prisma.CloudServiceWhereInput = {
    ...(query.q
      ? {
          OR: [
            { customerEmail: contains(query.q) },
            { sku: contains(query.q) },
            { order: { code: contains(query.q) } },
            { resources: { some: { OR: [{ providerResourceId: contains(query.q) }, { ipv4: contains(query.q) }, { hostname: contains(query.q) }] } } },
          ],
        }
      : {}),
    ...(query.status === "expiring"
      ? { status: "ACTIVE", expiresAt: { lte: new Date(Date.now() + EXPIRING_MS), gte: new Date() } }
      : query.status
        ? { status: query.status as Prisma.EnumCloudServiceStatusFilter["equals"] }
        : {}),
    ...(query.family ? { family: query.family as "VPS" | "DEDICATED" | "PUBLIC_CLOUD" } : {}),
  };
  const [total, rows] = await Promise.all([
    prisma.cloudService.count({ where }),
    prisma.cloudService.findMany({
      where,
      include: {
        order: { select: { id: true, code: true, status: true } },
        resources: { take: 1, orderBy: { createdAt: "asc" } },
        renewals: { take: 1, orderBy: { createdAt: "desc" } },
      },
      orderBy: { createdAt: "desc" },
      ...pageSlice(query.page),
    }),
  ]);
  return { total, rows };
}

export async function loadCloudOpsResourceFindings() {
  const [unlinked, missing, stale, duplicates] = await Promise.all([
    prisma.cloudService.count({ where: { resources: { none: {} } } }),
    prisma.cloudResource.count({ where: { status: "MISSING" } }),
    prisma.cloudResource.count({
      where: {
        OR: [{ lastSyncedAt: null }, { lastSyncedAt: { lt: new Date(Date.now() - STALE_SYNC_MS) } }],
      },
    }),
    prisma.$queryRaw<Array<{ providerResourceId: string; total: bigint }>>`
      SELECT "providerResourceId", COUNT(*)::bigint AS total
      FROM "CloudResource"
      GROUP BY "providerResourceId"
      HAVING COUNT(*) > 1
    `,
  ]);
  return { unlinked, missing, stale, duplicates: duplicates.length };
}

export async function loadCloudOpsResources(query: CloudOpsAdminQuery) {
  const where: Prisma.CloudResourceWhereInput = {
    ...(query.q
      ? {
          OR: [
            { providerResourceId: contains(query.q) },
            { ipv4: contains(query.q) },
            { hostname: contains(query.q) },
            { cloudService: { customerEmail: contains(query.q) } },
          ],
        }
      : {}),
    ...(query.status ? { status: query.status as Prisma.EnumCloudResourceStatusFilter["equals"] } : {}),
    ...(query.family ? { cloudService: { family: query.family as "VPS" | "DEDICATED" | "PUBLIC_CLOUD" } } : {}),
  };
  const [total, rows] = await Promise.all([
    prisma.cloudResource.count({ where }),
    prisma.cloudResource.findMany({
      where,
      include: {
        cloudService: { select: { id: true, customerEmail: true, status: true, expiresAt: true, sku: true, family: true } },
        providerAccount: { select: { label: true, provider: true } },
      },
      orderBy: { updatedAt: "desc" },
      ...pageSlice(query.page),
    }),
  ]);
  return { total, rows };
}

const OPERATION_STATUSES = new Set(["PENDING", "RUNNING", "SUCCEEDED", "FAILED", "UNKNOWN", "CANCELLED"]);
const OPERATION_TYPES = new Set([
  "PROVISION",
  "SYNC",
  "CATALOG_SYNC",
  "START",
  "STOP",
  "REBOOT",
  "CONSOLE",
  "SNAPSHOT_CREATE",
  "SNAPSHOT_REVERT",
  "SNAPSHOT_DELETE",
  "BACKUP_RESTORE",
  "RENEW",
  "EXPIRE_STOP",
  "REINSTALL",
  "PASSWORD_RESET",
  "HANDOFF_BACKFILL",
  "READY_CHECK",
  "FX_REFRESH",
]);

export async function loadCloudOpsOperations(query: CloudOpsAdminQuery) {
  const where: Prisma.CloudOperationWhereInput = {
    ...(query.status && OPERATION_STATUSES.has(query.status)
      ? { status: query.status as CloudOperationStatus }
      : {}),
    ...(query.type && OPERATION_TYPES.has(query.type) ? { type: query.type as CloudOperationType } : {}),
    ...(query.q
      ? {
          OR: [
            { providerResourceId: contains(query.q) },
            { providerReference: contains(query.q) },
            { safeErrorMessage: contains(query.q) },
            { cloudService: { customerEmail: contains(query.q) } },
            { cloudService: { order: { code: contains(query.q) } } },
          ],
        }
      : {}),
  };
  const [total, rows] = await Promise.all([
    prisma.cloudOperation.count({ where }),
    prisma.cloudOperation.findMany({
      where,
      include: {
        actor: { select: { email: true } },
        cloudService: { select: { id: true, customerEmail: true, order: { select: { code: true } } } },
      },
      orderBy: { createdAt: "desc" },
      ...pageSlice(query.page),
    }),
  ]);
  return { total, rows };
}

export async function loadCloudOpsProvider() {
  const [accounts, syncOps] = await Promise.all([
    prisma.cloudProviderAccount.findMany({
      select: {
        id: true,
        provider: true,
        label: true,
        apiEndpoint: true,
        subsidiary: true,
        active: true,
        lastSyncAt: true,
        lastSyncOk: true,
        lastSyncNote: true,
        lastCatalogSyncAt: true,
        lastCatalogSyncNote: true,
        credential: { select: { updatedAt: true } },
        secrets: { where: { kind: "API_KEY" }, select: { updatedAt: true, mode: true } },
      },
      orderBy: [{ active: "desc" }, { label: "asc" }],
    }),
    prisma.cloudOperation.findMany({
      where: { type: { in: ["SYNC", "CATALOG_SYNC"] } },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: {
        id: true,
        type: true,
        status: true,
        createdAt: true,
        finishedAt: true,
        safeErrorMessage: true,
        reconciliationNote: true,
      },
    }),
  ]);
  return { accounts, syncOps };
}

export async function loadCloudOpsPricing() {
  const [mappings, catalog, fx, snapshots, variants, backupFees] = await Promise.all([
    prisma.cloudPlanMapping.findMany({ orderBy: { sku: "asc" } }),
    prisma.cloudCatalogPlan.findMany({ orderBy: [{ planCode: "asc" }, { duration: "asc" }] }),
    readLatestCloudFx(),
    prisma.cloudCostSnapshot.findMany({ orderBy: { createdAt: "desc" }, take: 30 }),
    prisma.productVariant.findMany({
      where: CLOUD_VARIANT_WHERE,
      select: { sku: true, name: true, priceVnd: true, costVnd: true, active: true },
      orderBy: { sku: "asc" },
    }),
    prisma.cloudBackupFee.findMany({ orderBy: { sku: "asc" } }),
  ]);
  return {
    mappings: mappings.map((row) => ({ ...row, osImages: mappingOsImages(row.osImages) })),
    catalog,
    fx,
    fxProvider: cloudFxProviderStatus(),
    snapshots,
    variants,
    backupFees,
    capabilities: CLOUDOPS_CAPABILITIES,
  };
}

export async function loadCloudOpsRenewals(query: CloudOpsAdminQuery) {
  const now = Date.now();
  const graceMs = cloudOpsGraceMs();
  const customer = query.q ? { customerEmail: contains(query.q) } : {};
  const [expiring, grace, expired] = await Promise.all([
    prisma.cloudService.findMany({
      where: {
        status: "ACTIVE",
        expiresAt: { gt: new Date(now), lte: new Date(now + EXPIRING_MS) },
        ...customer,
      },
      include: { renewals: { take: 1, orderBy: { createdAt: "desc" } }, order: { select: { code: true } } },
      orderBy: { expiresAt: "asc" },
      take: 50,
    }),
    graceMs > 0
      ? prisma.cloudService.findMany({
          where: {
            status: "ACTIVE",
            expiresAt: { lt: new Date(now), gte: new Date(now - graceMs) },
            ...customer,
          },
          include: { renewals: { take: 1, orderBy: { createdAt: "desc" } }, order: { select: { code: true } } },
          orderBy: { expiresAt: "asc" },
          take: 50,
        })
      : Promise.resolve([]),
    prisma.cloudService.findMany({
      where: { status: "EXPIRED", ...customer },
      include: { renewals: { take: 1, orderBy: { createdAt: "desc" } }, order: { select: { code: true } } },
      orderBy: { expiresAt: "asc" },
      take: 50,
    }),
  ]);
  const where: Prisma.CloudRenewalWhereInput = {
    ...(query.status ? { status: query.status as Prisma.EnumCloudRenewalStatusFilter["equals"] } : {}),
    ...(query.q
      ? {
          OR: [
            { sku: contains(query.q) },
            { cloudService: { customerEmail: contains(query.q) } },
            { orderItem: { order: { code: contains(query.q) } } },
          ],
        }
      : {}),
  };
  const [total, rows] = await Promise.all([
    prisma.cloudRenewal.count({ where }),
    prisma.cloudRenewal.findMany({
      where,
      include: {
        cloudService: { select: { id: true, customerEmail: true, expiresAt: true, status: true } },
        orderItem: {
          select: {
            order: {
              select: {
                id: true,
                code: true,
                status: true,
                payments: { select: { status: true }, orderBy: { createdAt: "desc" }, take: 1 },
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      ...pageSlice(query.page),
    }),
  ]);
  return { expiring, grace, expired, total, rows, graceHours: Math.round(cloudOpsGraceMs() / 3_600_000) };
}

export async function loadCloudOpsAlerts(query: CloudOpsAdminQuery) {
  const alertWhere: Prisma.CloudOpsAlertWhereInput = {
    status: query.status === "RESOLVED" ? "RESOLVED" : { in: ["OPEN", "ACKNOWLEDGED"] },
    ...(query.q
      ? {
          OR: [{ code: contains(query.q) }, { message: contains(query.q) }, { correlationId: contains(query.q) }],
        }
      : {}),
  };
  const [alerts, audits] = await Promise.all([
    prisma.cloudOpsAlert.findMany({
      where: alertWhere,
      orderBy: { createdAt: "desc" },
      take: 80,
    }),
    prisma.auditLog.findMany({
      where: {
        action: { startsWith: "cloudops." },
        ...(query.q ? { action: contains(query.q) } : {}),
      },
      include: { actor: { select: { email: true } } },
      orderBy: { createdAt: "desc" },
      take: 60,
    }),
  ]);
  return { alerts, audits };
}

export async function loadCloudOpsServiceDetail(id: string) {
  return prisma.cloudService.findUnique({
    where: { id },
    include: {
      order: { select: { id: true, code: true, status: true, email: true, paidAt: true } },
      resources: { orderBy: { createdAt: "asc" }, include: { dedicatedSpec: true } },
      usageRecords: { orderBy: { periodStart: "desc" }, take: 40 },
      renewals: {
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
      notices: { orderBy: { sentAt: "desc" } },
      operations: { orderBy: { createdAt: "desc" }, take: 40, include: { actor: { select: { email: true } } } },
      costSnapshots: { orderBy: { createdAt: "desc" }, take: 10 },
    },
  });
}

export async function loadCloudOpsResourceDetail(id: string) {
  return prisma.cloudResource.findUnique({
    where: { id },
    include: {
      providerAccount: { select: { label: true, provider: true, subsidiary: true } },
      cloudService: {
        select: {
          id: true,
          customerEmail: true,
          sku: true,
          planCode: true,
          status: true,
          startsAt: true,
          expiresAt: true,
          osImage: true,
          datacenter: true,
          order: { select: { id: true, code: true } },
          orderItem: { select: { variant: { select: { name: true, planSpecs: true } } } },
          operations: {
            orderBy: { createdAt: "desc" },
            take: 20,
            include: { actor: { select: { email: true } } },
          },
        },
      },
    },
  });
}

export async function loadCloudOpsOperationDetail(id: string) {
  return prisma.cloudOperation.findUnique({
    where: { id },
    include: {
      actor: { select: { email: true, name: true } },
      cloudService: { select: { id: true, customerEmail: true, sku: true, order: { select: { id: true, code: true } } } },
      alerts: { orderBy: { createdAt: "desc" } },
    },
  });
}

export async function loadCloudOpsOrderDetail(orderItemId: string) {
  return prisma.orderItem.findUnique({
    where: { id: orderItemId },
    include: {
      variant: { select: { sku: true, name: true, priceVnd: true } },
      order: {
        select: {
          id: true,
          code: true,
          email: true,
          status: true,
          paidAt: true,
          createdAt: true,
          payments: { select: { status: true, provider: true, createdAt: true }, orderBy: { createdAt: "desc" }, take: 5 },
        },
      },
      fulfillmentJobs: { orderBy: { createdAt: "desc" } },
      cloudProvisionAttempt: { include: { cost: true } },
      cloudRenewal: true,
      cloudService: { include: { resources: true } },
    },
  });
}

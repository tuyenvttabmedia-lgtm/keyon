-- CreateEnum
CREATE TYPE "CloudOperationType" AS ENUM ('PROVISION', 'SYNC', 'CATALOG_SYNC', 'START', 'STOP', 'REBOOT', 'CONSOLE', 'SNAPSHOT_CREATE', 'SNAPSHOT_REVERT', 'SNAPSHOT_DELETE', 'BACKUP_RESTORE', 'RENEW', 'EXPIRE_STOP', 'REINSTALL', 'HANDOFF_BACKFILL', 'READY_CHECK', 'FX_REFRESH');

-- CreateEnum
CREATE TYPE "CloudOperationStatus" AS ENUM ('PENDING', 'RUNNING', 'SUCCEEDED', 'FAILED', 'UNKNOWN', 'CANCELLED');

-- CreateEnum
CREATE TYPE "CloudOpsAlertStatus" AS ENUM ('OPEN', 'ACKNOWLEDGED', 'RESOLVED');

-- AlterTable
ALTER TABLE "CloudProviderAccount" ADD COLUMN "lastSyncAt" TIMESTAMP(3),
ADD COLUMN "lastSyncOk" BOOLEAN,
ADD COLUMN "lastSyncNote" TEXT,
ADD COLUMN "lastCatalogSyncAt" TIMESTAMP(3),
ADD COLUMN "lastCatalogSyncNote" TEXT;

-- AlterTable
ALTER TABLE "CloudResource" ADD COLUMN "hostname" TEXT;

-- CreateTable
CREATE TABLE "CloudOperation" (
    "id" TEXT NOT NULL,
    "type" "CloudOperationType" NOT NULL,
    "status" "CloudOperationStatus" NOT NULL DEFAULT 'PENDING',
    "idempotencyKey" TEXT NOT NULL,
    "actorId" TEXT,
    "actorSource" TEXT NOT NULL,
    "cloudServiceId" TEXT,
    "cloudResourceId" TEXT,
    "orderId" TEXT,
    "orderItemId" TEXT,
    "fulfillmentJobId" TEXT,
    "providerResourceId" TEXT,
    "providerReference" TEXT,
    "attemptCount" INTEGER NOT NULL DEFAULT 1,
    "safeErrorCode" TEXT,
    "safeErrorMessage" TEXT,
    "reconciliationNote" TEXT,
    "retryEligible" BOOLEAN NOT NULL DEFAULT false,
    "startedAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CloudOperation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CloudOpsAlert" (
    "id" TEXT NOT NULL,
    "level" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "status" "CloudOpsAlertStatus" NOT NULL DEFAULT 'OPEN',
    "correlationId" TEXT NOT NULL,
    "operationId" TEXT,
    "cloudServiceId" TEXT,
    "acknowledgedAt" TIMESTAMP(3),
    "acknowledgedBy" TEXT,
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CloudOpsAlert_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CloudFxSnapshot" (
    "id" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "baseCurrency" TEXT NOT NULL,
    "quoteCurrency" TEXT NOT NULL,
    "rateVnd" INTEGER NOT NULL,
    "capturedAt" TIMESTAMP(3) NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CloudFxSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CloudCatalogPlan" (
    "id" TEXT NOT NULL,
    "planCode" TEXT NOT NULL,
    "datacenter" TEXT NOT NULL,
    "duration" TEXT NOT NULL,
    "currency" TEXT NOT NULL,
    "amountCents" INTEGER,
    "priceText" TEXT,
    "osImages" JSONB,
    "syncedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CloudCatalogPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CloudCostSnapshot" (
    "id" TEXT NOT NULL,
    "cloudServiceId" TEXT,
    "orderItemId" TEXT,
    "sku" TEXT NOT NULL,
    "providerCurrency" TEXT,
    "providerAmountCents" INTEGER,
    "fxRateVnd" INTEGER,
    "fxCapturedAt" TIMESTAMP(3),
    "fxSource" TEXT,
    "estimatedCostVnd" INTEGER,
    "salePriceVnd" INTEGER NOT NULL,
    "backupFeeStatus" TEXT NOT NULL,
    "marginComplete" BOOLEAN NOT NULL DEFAULT false,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CloudCostSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CloudOperation_idempotencyKey_key" ON "CloudOperation"("idempotencyKey");

-- CreateIndex
CREATE INDEX "CloudOperation_status_updatedAt_idx" ON "CloudOperation"("status", "updatedAt");

-- CreateIndex
CREATE INDEX "CloudOperation_cloudServiceId_createdAt_idx" ON "CloudOperation"("cloudServiceId", "createdAt");

-- CreateIndex
CREATE INDEX "CloudOperation_type_status_idx" ON "CloudOperation"("type", "status");

-- CreateIndex
CREATE INDEX "CloudOperation_orderItemId_idx" ON "CloudOperation"("orderItemId");

-- CreateIndex
CREATE INDEX "CloudOpsAlert_status_createdAt_idx" ON "CloudOpsAlert"("status", "createdAt");

-- CreateIndex
CREATE INDEX "CloudOpsAlert_code_status_idx" ON "CloudOpsAlert"("code", "status");

-- CreateIndex
CREATE INDEX "CloudFxSnapshot_capturedAt_idx" ON "CloudFxSnapshot"("capturedAt");

-- CreateIndex
CREATE UNIQUE INDEX "CloudCatalogPlan_planCode_datacenter_duration_key" ON "CloudCatalogPlan"("planCode", "datacenter", "duration");

-- CreateIndex
CREATE INDEX "CloudCostSnapshot_sku_createdAt_idx" ON "CloudCostSnapshot"("sku", "createdAt");

-- CreateIndex
CREATE INDEX "CloudCostSnapshot_cloudServiceId_createdAt_idx" ON "CloudCostSnapshot"("cloudServiceId", "createdAt");

-- AddForeignKey
ALTER TABLE "CloudOperation" ADD CONSTRAINT "CloudOperation_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CloudOperation" ADD CONSTRAINT "CloudOperation_cloudServiceId_fkey" FOREIGN KEY ("cloudServiceId") REFERENCES "CloudService"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CloudOpsAlert" ADD CONSTRAINT "CloudOpsAlert_operationId_fkey" FOREIGN KEY ("operationId") REFERENCES "CloudOperation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CloudOpsAlert" ADD CONSTRAINT "CloudOpsAlert_cloudServiceId_fkey" FOREIGN KEY ("cloudServiceId") REFERENCES "CloudService"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CloudCostSnapshot" ADD CONSTRAINT "CloudCostSnapshot_cloudServiceId_fkey" FOREIGN KEY ("cloudServiceId") REFERENCES "CloudService"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Locked planning FX from 2026-12-24. Sale prices stay fixed. This is the last approved snapshot, not a live daily rate.
INSERT INTO "CloudFxSnapshot" ("id", "source", "baseCurrency", "quoteCurrency", "rateVnd", "capturedAt", "note", "createdAt")
VALUES ('cloudops-fx-vcb-20261224', 'Vietcombank USD sell', 'USD', 'VND', 26150, '2026-12-24T00:00:00.000Z', 'Tỷ giá chốt giá bán pilot. Giá vốn ngày chỉ dùng snapshot này cho đến khi có nguồn FX được duyệt.', CURRENT_TIMESTAMP);

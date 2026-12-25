-- Product family foundation. Existing VPS rows stay VPS. No sell prices change.

CREATE TYPE "CloudProductFamily" AS ENUM ('VPS', 'DEDICATED', 'PUBLIC_CLOUD');
CREATE TYPE "CloudResourceKind" AS ENUM ('VPS', 'DEDICATED_SERVER', 'PROJECT', 'INSTANCE', 'VOLUME', 'NETWORK', 'PUBLIC_IP', 'SNAPSHOT', 'BACKUP');
CREATE TYPE "CloudUsageMeter" AS ENUM ('COMPUTE', 'STORAGE', 'NETWORK', 'PUBLIC_IP', 'SNAPSHOT', 'BACKUP');
CREATE TYPE "CloudUsageReconcileStatus" AS ENUM ('IMPORTED', 'RECONCILED', 'MISMATCH', 'BLOCKED');

ALTER TABLE "CloudPlanMapping"
  ADD COLUMN "family" "CloudProductFamily" NOT NULL DEFAULT 'VPS',
  ADD COLUMN "enabled" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "providerProduct" TEXT,
  ADD COLUMN "region" TEXT,
  ADD COLUMN "billingModel" TEXT NOT NULL DEFAULT 'TERM',
  ADD COLUMN "setupFeeCents" INTEGER,
  ADD COLUMN "recurringFeeCents" INTEGER,
  ADD COLUMN "usageBased" BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX "CloudPlanMapping_family_enabled_idx" ON "CloudPlanMapping"("family", "enabled");

ALTER TABLE "CloudService"
  ADD COLUMN "family" "CloudProductFamily" NOT NULL DEFAULT 'VPS',
  ADD COLUMN "providerRef" TEXT,
  ADD COLUMN "tenantRef" TEXT,
  ADD COLUMN "projectRef" TEXT,
  ADD COLUMN "lifecyclePhase" TEXT;

CREATE INDEX "CloudService_family_status_idx" ON "CloudService"("family", "status");

ALTER TABLE "CloudResource"
  ADD COLUMN "kind" "CloudResourceKind" NOT NULL DEFAULT 'VPS',
  ADD COLUMN "parentResourceId" TEXT,
  ADD COLUMN "providerProjectId" TEXT;

CREATE INDEX "CloudResource_kind_idx" ON "CloudResource"("kind");
CREATE INDEX "CloudResource_parentResourceId_idx" ON "CloudResource"("parentResourceId");

ALTER TABLE "CloudResource"
  ADD CONSTRAINT "CloudResource_parentResourceId_fkey"
  FOREIGN KEY ("parentResourceId") REFERENCES "CloudResource"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "CloudCatalogPlan" ADD COLUMN "family" "CloudProductFamily" NOT NULL DEFAULT 'VPS';
DROP INDEX "CloudCatalogPlan_planCode_datacenter_duration_key";
CREATE UNIQUE INDEX "CloudCatalogPlan_family_planCode_datacenter_duration_key"
  ON "CloudCatalogPlan"("family", "planCode", "datacenter", "duration");

CREATE TABLE "CloudDedicatedSpec" (
  "id" TEXT NOT NULL,
  "cloudResourceId" TEXT NOT NULL,
  "serverModel" TEXT,
  "cpu" TEXT,
  "ram" TEXT,
  "storage" TEXT,
  "raid" TEXT,
  "network" TEXT,
  "bandwidth" TEXT,
  "osOptions" JSONB,
  "setupFeeCents" INTEGER,
  "monthlyCostCents" INTEGER,
  "currency" TEXT,
  "contractTerm" TEXT,
  "availabilityStatus" TEXT,
  "installationStatus" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CloudDedicatedSpec_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CloudDedicatedSpec_cloudResourceId_key" ON "CloudDedicatedSpec"("cloudResourceId");

ALTER TABLE "CloudDedicatedSpec"
  ADD CONSTRAINT "CloudDedicatedSpec_cloudResourceId_fkey"
  FOREIGN KEY ("cloudResourceId") REFERENCES "CloudResource"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "CloudUsageRecord" (
  "id" TEXT NOT NULL,
  "cloudServiceId" TEXT NOT NULL,
  "cloudResourceId" TEXT,
  "source" TEXT NOT NULL,
  "providerResourceId" TEXT NOT NULL,
  "meter" "CloudUsageMeter" NOT NULL,
  "quantity" DECIMAL(18,6) NOT NULL,
  "unit" TEXT NOT NULL,
  "periodStart" TIMESTAMP(3) NOT NULL,
  "periodEnd" TIMESTAMP(3) NOT NULL,
  "unitCostCents" INTEGER,
  "currency" TEXT,
  "fxRateVnd" INTEGER,
  "fxCapturedAt" TIMESTAMP(3),
  "importedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "reconcileStatus" "CloudUsageReconcileStatus" NOT NULL DEFAULT 'IMPORTED',
  "providerInvoiceRef" TEXT,
  "dedupeKey" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CloudUsageRecord_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CloudUsageRecord_dedupeKey_key" ON "CloudUsageRecord"("dedupeKey");
CREATE INDEX "CloudUsageRecord_cloudServiceId_periodStart_idx" ON "CloudUsageRecord"("cloudServiceId", "periodStart");
CREATE INDEX "CloudUsageRecord_reconcileStatus_importedAt_idx" ON "CloudUsageRecord"("reconcileStatus", "importedAt");

ALTER TABLE "CloudUsageRecord"
  ADD CONSTRAINT "CloudUsageRecord_cloudServiceId_fkey"
  FOREIGN KEY ("cloudServiceId") REFERENCES "CloudService"("id") ON DELETE CASCADE ON UPDATE CASCADE;

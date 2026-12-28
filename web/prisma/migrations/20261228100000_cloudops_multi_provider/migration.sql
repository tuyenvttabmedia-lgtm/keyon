-- Multi-provider CloudOps foundation. Existing rows stay on OVHcloud.

INSERT INTO "CloudProviderAccount" ("id", "provider", "label", "apiEndpoint", "subsidiary", "active", "createdAt", "updatedAt")
VALUES ('cloudops-cloudnest', 'cloudnest', 'cloudops', 'https://sportal.cloudnest.vn', 'VN', false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;

-- AlterEnum
ALTER TYPE "CloudOperationType" ADD VALUE 'PASSWORD_RESET';

-- DropIndex
DROP INDEX "CloudCatalogPlan_family_planCode_datacenter_duration_key";

-- AlterTable
ALTER TABLE "CloudCatalogPlan" ADD COLUMN     "providerAccountId" TEXT NOT NULL DEFAULT 'cloudops-ovh-we';

-- AlterTable
ALTER TABLE "CloudPlanMapping" ADD COLUMN     "providerAccountId" TEXT NOT NULL DEFAULT 'cloudops-ovh-we';

-- AlterTable
ALTER TABLE "CloudProvisionAttempt" ADD COLUMN     "providerAccountId" TEXT NOT NULL DEFAULT 'cloudops-ovh-we';

-- AlterTable
ALTER TABLE "CloudService" ADD COLUMN     "providerAccountId" TEXT NOT NULL DEFAULT 'cloudops-ovh-we';

-- CreateTable
CREATE TABLE "CloudProviderSecret" (
    "id" TEXT NOT NULL,
    "providerAccountId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "mode" TEXT NOT NULL,
    "secretEnc" TEXT NOT NULL,
    "hint" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CloudProviderSecret_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CloudProviderWebhookEvent" (
    "id" TEXT NOT NULL,
    "providerAccountId" TEXT NOT NULL,
    "deliveryId" TEXT NOT NULL,
    "event" TEXT NOT NULL,
    "providerResourceId" TEXT,
    "mode" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "errorNote" TEXT,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processedAt" TIMESTAMP(3),

    CONSTRAINT "CloudProviderWebhookEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CloudProviderSecret_providerAccountId_kind_key" ON "CloudProviderSecret"("providerAccountId", "kind");

-- CreateIndex
CREATE INDEX "CloudProviderWebhookEvent_status_receivedAt_idx" ON "CloudProviderWebhookEvent"("status", "receivedAt");

-- CreateIndex
CREATE INDEX "CloudProviderWebhookEvent_providerResourceId_idx" ON "CloudProviderWebhookEvent"("providerResourceId");

-- CreateIndex
CREATE UNIQUE INDEX "CloudProviderWebhookEvent_providerAccountId_deliveryId_key" ON "CloudProviderWebhookEvent"("providerAccountId", "deliveryId");

-- CreateIndex
CREATE UNIQUE INDEX "CloudCatalogPlan_provider_plan_key" ON "CloudCatalogPlan"("providerAccountId", "family", "planCode", "datacenter", "duration");

-- CreateIndex
CREATE INDEX "CloudPlanMapping_providerAccountId_idx" ON "CloudPlanMapping"("providerAccountId");

-- CreateIndex
CREATE INDEX "CloudProvisionAttempt_providerAccountId_idx" ON "CloudProvisionAttempt"("providerAccountId");

-- CreateIndex
CREATE INDEX "CloudService_providerAccountId_idx" ON "CloudService"("providerAccountId");

-- AddForeignKey
ALTER TABLE "CloudProviderSecret" ADD CONSTRAINT "CloudProviderSecret_providerAccountId_fkey" FOREIGN KEY ("providerAccountId") REFERENCES "CloudProviderAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CloudProviderWebhookEvent" ADD CONSTRAINT "CloudProviderWebhookEvent_providerAccountId_fkey" FOREIGN KEY ("providerAccountId") REFERENCES "CloudProviderAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CloudPlanMapping" ADD CONSTRAINT "CloudPlanMapping_providerAccountId_fkey" FOREIGN KEY ("providerAccountId") REFERENCES "CloudProviderAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CloudService" ADD CONSTRAINT "CloudService_providerAccountId_fkey" FOREIGN KEY ("providerAccountId") REFERENCES "CloudProviderAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CloudProvisionAttempt" ADD CONSTRAINT "CloudProvisionAttempt_providerAccountId_fkey" FOREIGN KEY ("providerAccountId") REFERENCES "CloudProviderAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CloudCatalogPlan" ADD CONSTRAINT "CloudCatalogPlan_providerAccountId_fkey" FOREIGN KEY ("providerAccountId") REFERENCES "CloudProviderAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


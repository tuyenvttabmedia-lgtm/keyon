-- CreateEnum
CREATE TYPE "CloudServiceStatus" AS ENUM ('ACTIVE', 'EXPIRED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "CloudResourceStatus" AS ENUM ('RECORDED', 'UNKNOWN');

-- CreateTable
CREATE TABLE "CloudProviderAccount" (
    "id" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "apiEndpoint" TEXT NOT NULL,
    "subsidiary" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CloudProviderAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CloudPlanMapping" (
    "id" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "planCode" TEXT NOT NULL,
    "datacenter" TEXT NOT NULL,
    "durationMonths" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CloudPlanMapping_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CloudService" (
    "id" TEXT NOT NULL,
    "orderItemId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "userId" TEXT,
    "customerEmail" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "planCode" TEXT NOT NULL,
    "osImage" TEXT NOT NULL,
    "datacenter" TEXT NOT NULL,
    "status" "CloudServiceStatus" NOT NULL DEFAULT 'ACTIVE',
    "salePriceVnd" INTEGER NOT NULL,
    "costVnd" INTEGER NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CloudService_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CloudResource" (
    "id" TEXT NOT NULL,
    "cloudServiceId" TEXT NOT NULL,
    "providerAccountId" TEXT NOT NULL,
    "providerResourceId" TEXT NOT NULL,
    "ipv4" TEXT NOT NULL,
    "region" TEXT NOT NULL,
    "osImage" TEXT NOT NULL,
    "status" "CloudResourceStatus" NOT NULL DEFAULT 'RECORDED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CloudResource_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CloudProviderAccount_provider_label_key" ON "CloudProviderAccount"("provider", "label");

-- CreateIndex
CREATE UNIQUE INDEX "CloudPlanMapping_sku_key" ON "CloudPlanMapping"("sku");

-- CreateIndex
CREATE UNIQUE INDEX "CloudService_orderItemId_key" ON "CloudService"("orderItemId");

-- CreateIndex
CREATE INDEX "CloudService_customerEmail_idx" ON "CloudService"("customerEmail");

-- CreateIndex
CREATE INDEX "CloudService_userId_idx" ON "CloudService"("userId");

-- CreateIndex
CREATE INDEX "CloudService_status_expiresAt_idx" ON "CloudService"("status", "expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "CloudResource_providerAccountId_providerResourceId_key" ON "CloudResource"("providerAccountId", "providerResourceId");

-- CreateIndex
CREATE INDEX "CloudResource_cloudServiceId_idx" ON "CloudResource"("cloudServiceId");

-- CreateIndex
CREATE INDEX "CloudResource_ipv4_idx" ON "CloudResource"("ipv4");

-- AddForeignKey
ALTER TABLE "CloudService" ADD CONSTRAINT "CloudService_orderItemId_fkey" FOREIGN KEY ("orderItemId") REFERENCES "OrderItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CloudService" ADD CONSTRAINT "CloudService_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CloudService" ADD CONSTRAINT "CloudService_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CloudResource" ADD CONSTRAINT "CloudResource_cloudServiceId_fkey" FOREIGN KEY ("cloudServiceId") REFERENCES "CloudService"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CloudResource" ADD CONSTRAINT "CloudResource_providerAccountId_fkey" FOREIGN KEY ("providerAccountId") REFERENCES "CloudProviderAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

INSERT INTO "CloudProviderAccount" ("id", "provider", "label", "apiEndpoint", "subsidiary", "active", "createdAt", "updatedAt")
VALUES ('cloudops-ovh-we', 'ovhcloud', 'cloudops', 'https://ca.api.ovh.com/1.0', 'WE', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

INSERT INTO "CloudPlanMapping" ("id", "sku", "planCode", "datacenter", "durationMonths", "createdAt", "updatedAt")
VALUES
  ('cloudops-map-vps2-1m', 'KYN-CS-VPS2-1M', 'vps-2027-model2', 'YNM', 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('cloudops-map-vps2-6m', 'KYN-CS-VPS2-6M', 'vps-2027-model2', 'YNM', 6, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('cloudops-map-vps2-1y', 'KYN-CS-VPS2-1Y', 'vps-2027-model2', 'YNM', 12, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

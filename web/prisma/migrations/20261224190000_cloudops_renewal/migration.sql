-- CreateEnum
CREATE TYPE "CloudRenewalStatus" AS ENUM ('PENDING_PAYMENT', 'PAID', 'RENEWING', 'SUCCEEDED', 'FAILED', 'UNKNOWN');

-- CreateTable
CREATE TABLE "CloudRenewal" (
    "id" TEXT NOT NULL,
    "cloudServiceId" TEXT NOT NULL,
    "orderItemId" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "duration" TEXT NOT NULL,
    "status" "CloudRenewalStatus" NOT NULL DEFAULT 'PENDING_PAYMENT',
    "previousExpiresAt" TIMESTAMP(3) NOT NULL,
    "renewedUntil" TIMESTAMP(3),
    "providerServiceId" TEXT,
    "providerOrderId" TEXT,
    "currency" TEXT,
    "amountCents" INTEGER,
    "priceText" TEXT,
    "errorNote" TEXT,
    "renewStartedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CloudRenewal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CloudRenewalNotice" (
    "id" TEXT NOT NULL,
    "cloudServiceId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CloudRenewalNotice_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CloudRenewal_orderItemId_key" ON "CloudRenewal"("orderItemId");

-- CreateIndex
CREATE INDEX "CloudRenewal_cloudServiceId_status_idx" ON "CloudRenewal"("cloudServiceId", "status");

-- CreateIndex
CREATE INDEX "CloudRenewal_status_updatedAt_idx" ON "CloudRenewal"("status", "updatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "CloudRenewalNotice_cloudServiceId_kind_expiresAt_key" ON "CloudRenewalNotice"("cloudServiceId", "kind", "expiresAt");

-- AddForeignKey
ALTER TABLE "CloudRenewal" ADD CONSTRAINT "CloudRenewal_cloudServiceId_fkey" FOREIGN KEY ("cloudServiceId") REFERENCES "CloudService"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CloudRenewal" ADD CONSTRAINT "CloudRenewal_orderItemId_fkey" FOREIGN KEY ("orderItemId") REFERENCES "OrderItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CloudRenewalNotice" ADD CONSTRAINT "CloudRenewalNotice_cloudServiceId_fkey" FOREIGN KEY ("cloudServiceId") REFERENCES "CloudService"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CreateEnum
CREATE TYPE "CloudProvisionStatus" AS ENUM ('QUEUED', 'RUNNING', 'WAITING_MACHINE', 'SUCCEEDED', 'FAILED', 'UNKNOWN');

-- CreateTable
CREATE TABLE "CloudProvisionAttempt" (
    "id" TEXT NOT NULL,
    "orderItemId" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "status" "CloudProvisionStatus" NOT NULL DEFAULT 'QUEUED',
    "cartId" TEXT,
    "providerOrderId" TEXT,
    "providerItemId" TEXT,
    "serviceName" TEXT,
    "errorNote" TEXT,
    "checkoutStartedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CloudProvisionAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CloudCostRecord" (
    "id" TEXT NOT NULL,
    "attemptId" TEXT NOT NULL,
    "orderItemId" TEXT NOT NULL,
    "providerOrderId" TEXT,
    "currency" TEXT NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "priceText" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CloudCostRecord_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CloudProvisionAttempt_orderItemId_key" ON "CloudProvisionAttempt"("orderItemId");

-- CreateIndex
CREATE UNIQUE INDEX "CloudProvisionAttempt_idempotencyKey_key" ON "CloudProvisionAttempt"("idempotencyKey");

-- CreateIndex
CREATE INDEX "CloudProvisionAttempt_status_updatedAt_idx" ON "CloudProvisionAttempt"("status", "updatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "CloudCostRecord_attemptId_key" ON "CloudCostRecord"("attemptId");

-- AddForeignKey
ALTER TABLE "CloudProvisionAttempt" ADD CONSTRAINT "CloudProvisionAttempt_orderItemId_fkey" FOREIGN KEY ("orderItemId") REFERENCES "OrderItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CloudCostRecord" ADD CONSTRAINT "CloudCostRecord_attemptId_fkey" FOREIGN KEY ("attemptId") REFERENCES "CloudProvisionAttempt"("id") ON DELETE CASCADE ON UPDATE CASCADE;

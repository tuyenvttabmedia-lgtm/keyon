-- AlterEnum
ALTER TYPE "CloudResourceStatus" ADD VALUE 'SYNCED';
ALTER TYPE "CloudResourceStatus" ADD VALUE 'MISSING';

-- AlterTable
ALTER TABLE "CloudResource" ADD COLUMN "providerState" TEXT;
ALTER TABLE "CloudResource" ADD COLUMN "providerExpiresAt" TIMESTAMP(3);
ALTER TABLE "CloudResource" ADD COLUMN "lastSyncedAt" TIMESTAMP(3);
ALTER TABLE "CloudResource" ADD COLUMN "syncNote" TEXT;

-- CreateTable
CREATE TABLE "CloudProviderCredential" (
    "id" TEXT NOT NULL,
    "providerAccountId" TEXT NOT NULL,
    "applicationKeyEnc" TEXT NOT NULL,
    "applicationSecretEnc" TEXT NOT NULL,
    "consumerKeyEnc" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CloudProviderCredential_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CloudProviderCredential_providerAccountId_key" ON "CloudProviderCredential"("providerAccountId");

-- AddForeignKey
ALTER TABLE "CloudProviderCredential" ADD CONSTRAINT "CloudProviderCredential_providerAccountId_fkey" FOREIGN KEY ("providerAccountId") REFERENCES "CloudProviderAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

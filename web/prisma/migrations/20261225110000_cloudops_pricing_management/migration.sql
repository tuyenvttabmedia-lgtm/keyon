-- AlterTable
ALTER TABLE "CloudPlanMapping" ADD COLUMN "osImages" JSONB;

-- CreateTable
CREATE TABLE "CloudBackupFee" (
    "id" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "currency" TEXT,
    "amountCents" INTEGER,
    "source" TEXT,
    "capturedAt" TIMESTAMP(3),
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CloudBackupFee_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CloudBackupFee_sku_key" ON "CloudBackupFee"("sku");

-- Pilot SKUs keep an unverified backup fee. No amount is invented.
INSERT INTO "CloudBackupFee" ("id", "sku", "status", "note", "createdAt", "updatedAt")
VALUES
  ('cloudops-backup-vps2-1m', 'KYN-CS-VPS2-1M', 'UNKNOWN', 'Phí Backup Standard chưa có nguồn xác minh.', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('cloudops-backup-vps2-6m', 'KYN-CS-VPS2-6M', 'UNKNOWN', 'Phí Backup Standard chưa có nguồn xác minh.', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('cloudops-backup-vps2-1y', 'KYN-CS-VPS2-1Y', 'UNKNOWN', 'Phí Backup Standard chưa có nguồn xác minh.', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

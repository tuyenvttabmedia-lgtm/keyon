-- Customer-facing note attached to a delivery. Not encrypted: it is not a secret.
ALTER TABLE "Delivery" ADD COLUMN "customerNote" TEXT;

-- One open renewal per CloudService. SUCCEEDED and FAILED may repeat.
CREATE UNIQUE INDEX "CloudRenewal_one_open_idx"
ON "CloudRenewal" ("cloudServiceId")
WHERE "status" IN ('PENDING_PAYMENT', 'PAID', 'RENEWING', 'UNKNOWN');

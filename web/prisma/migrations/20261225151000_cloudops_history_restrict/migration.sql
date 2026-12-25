-- Keep CloudResource and CloudUsageRecord when a CloudService delete is attempted.
ALTER TABLE "CloudResource" DROP CONSTRAINT "CloudResource_cloudServiceId_fkey";
ALTER TABLE "CloudResource"
  ADD CONSTRAINT "CloudResource_cloudServiceId_fkey"
  FOREIGN KEY ("cloudServiceId") REFERENCES "CloudService"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "CloudUsageRecord" DROP CONSTRAINT "CloudUsageRecord_cloudServiceId_fkey";
ALTER TABLE "CloudUsageRecord"
  ADD CONSTRAINT "CloudUsageRecord_cloudServiceId_fkey"
  FOREIGN KEY ("cloudServiceId") REFERENCES "CloudService"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

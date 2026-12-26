/**
 * Exit: CloudOps Phase 1 pilot rules.
 * Run from web/: npx tsx scripts/cloudops-pilot-exit.ts
 */
import assert from "node:assert/strict";
import {
  CLOUDOPS_PILOT_DEFAULT_OS,
  cloudOpsPilotOrderTitle,
  isCloudOpsPilotOs,
  isCloudOpsPilotSku,
} from "../src/lib/cloudops-pilot";
import { quantityRuleForSku, quantityRuleViolation } from "../src/lib/variant-quantity-rules";

let n = 0;
function pass(msg: string) {
  n += 1;
  console.log(`PASS ${n}: ${msg}`);
}

assert.equal(isCloudOpsPilotSku("KYN-CS-VPS2-1M"), true);
assert.equal(isCloudOpsPilotSku("KYN-CS-STANDARD-1M"), false);
pass("pilot SKU nhận diện đúng");

assert.deepEqual(quantityRuleForSku("KYN-CS-VPS2-1M"), { min: 1, max: 1 });
assert.equal(quantityRuleViolation("KYN-CS-VPS2-6M", 1), null);
assert.equal(quantityRuleViolation("KYN-CS-VPS2-1Y", 2), "Số lượng tối đa cho gói này là 1.");
pass("pilot khóa số lượng 1");

assert.equal(isCloudOpsPilotOs(CLOUDOPS_PILOT_DEFAULT_OS), true);
assert.equal(isCloudOpsPilotOs("Windows Server 2022 Standard (Desktop)"), false);
assert.equal(isCloudOpsPilotOs("Debian 12 - Plesk"), false);
pass("hệ điều hành pilot chỉ nhận bản Linux/BSD đã chốt");

assert.equal(
  cloudOpsPilotOrderTitle("VPS Linux", "VPS Linux VPS-2 · 1 tháng", "Ubuntu 24.04"),
  "VPS Linux — VPS Linux VPS-2 · 1 tháng — Mumbai — Ubuntu 24.04",
);
assert.equal(
  cloudOpsPilotOrderTitle("VPS Linux", "VPS Linux VPS-2 · 1 tháng", "Ubuntu 24.04", "Singapore"),
  "VPS Linux — VPS Linux VPS-2 · 1 tháng — Singapore — Ubuntu 24.04",
);
pass("tiêu đề đơn giữ hệ điều hành và khu vực đã chọn");

console.log(`CLOUDOPS_PILOT_EXIT_PASS ${n}`);

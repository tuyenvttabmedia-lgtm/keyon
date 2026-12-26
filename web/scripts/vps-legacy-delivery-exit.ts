/**
 * Legacy paid VPS deliveries render as VPS access, not software licenses.
 * Run: npx tsx scripts/vps-legacy-delivery-exit.ts
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { isCloudOpsCustomerSku, isCloudOpsOrderSku, cloudOpsSkuExpiryDate } from "../src/lib/cloudops-order";
import { presentCloudCustomerDelivery } from "../src/lib/cloudops-manual-delivery";

const root = path.join(__dirname, "..");
const fail = (id: string, msg: string) => {
  console.error(`FAIL ${id}: ${msg}`);
  process.exitCode = 1;
};
const pass = (id: string, msg: string) => console.log(`PASS ${id}: ${msg}`);
const read = (rel: string) => fs.readFileSync(path.join(root, rel), "utf8");

assert.equal(isCloudOpsOrderSku("KYN-CS-BASIC-1M"), false);
assert.equal(isCloudOpsCustomerSku("KYN-CS-BASIC-1M"), true);
assert.equal(isCloudOpsCustomerSku("KYN-CS-VPS2-1M"), true);
assert.equal(isCloudOpsCustomerSku("WIN-HOME"), false);
const expiry = cloudOpsSkuExpiryDate("KYN-CS-BASIC-1M", new Date("2026-10-01T14:36:10.590Z"));
assert.equal(expiry?.toISOString().slice(0, 10), "2026-11-01");
const shown = presentCloudCustomerDelivery(JSON.stringify({ username: "root", password: "secret" }));
assert.equal(shown, "Tài khoản: root\nMật khẩu: secret");
assert.equal(shown.includes("License"), false);
pass("1", "legacy VPS SKU is a customer cloud delivery with a one-month term");

const detail = read("src/app/(storefront)/account/assets/[deliveryId]/page.tsx");
const list = read("src/app/(storefront)/account/assets/page.tsx");
const access = read("src/server/cloudops/access.ts");
if (
  detail.includes("isCloudOpsCustomerSku") &&
  detail.includes("presentCloudCustomerDelivery") &&
  detail.includes("Thông tin truy cập") &&
  detail.includes("vps ? null") &&
  list.includes("presentCloudCustomerDelivery") &&
  list.includes('quantityLabel: vps ? "VPS"') &&
  access.includes("cloudOpsCustomerSkuPrefixes")
) {
  pass("2", "account VPS pages use the cloud delivery flow and paid legacy orders can open the portal");
} else {
  fail("2", "legacy VPS delivery is still rendered as a license");
}

if (!process.exitCode) console.log("vps-legacy-delivery-exit PASS");

/**
 * Exit: CloudOps Phase 2 manual handoff rules.
 * Run from web/: npx tsx scripts/cloudops-phase2-exit.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { staffHasCapability } from "../src/lib/staff-access";
import {
  cloudOpsManualAuditMeta,
  cloudOpsManualDisplayHint,
  formatCloudOpsCustomerPayload,
  parseCloudOpsManualInput,
  serializeCloudOpsManualRecord,
} from "../src/lib/cloudops-manual-delivery";

let n = 0;
function pass(msg: string) {
  n += 1;
  console.log(`PASS ${n}: ${msg}`);
}

const title = "VPS Linux — VPS Linux VPS-2 · 1 tháng — Debian 12";
const base = {
  kind: "cloudops_vps",
  serviceName: "vps-demo01.vps.ovh.ca",
  ipv4: "203.0.113.10",
  os: "Debian 12",
  datacenter: "Mumbai",
  username: "debian",
  password: "secret-pass",
  expiresOn: "2027-01-24",
  note: "",
  confirmed: {
    paymentReceived: true,
    machineCreated: true,
    oneMachine: true,
    osMatchesOrder: true,
  },
};

const record = parseCloudOpsManualInput(JSON.stringify(base), {
  sku: "KYN-CS-VPS2-1M",
  orderTitle: title,
});
assert.equal(record.os, "Debian 12");
assert.equal(serializeCloudOpsManualRecord(record).includes("confirmed"), false);
pass("bản ghi VPS hợp lệ được nhận và bỏ cờ xác nhận trước khi lưu");

assert.throws(
  () =>
    parseCloudOpsManualInput(JSON.stringify({ ...base, password: "" }), {
      sku: "KYN-CS-VPS2-1M",
      orderTitle: title,
    }),
  /mật khẩu/,
);
pass("thiếu mật khẩu bị từ chối");

assert.throws(
  () =>
    parseCloudOpsManualInput(JSON.stringify({ ...base, ipv4: "999.1.1.1" }), {
      sku: "KYN-CS-VPS2-1M",
      orderTitle: title,
    }),
  /IPv4/,
);
pass("IPv4 sai bị từ chối");

assert.throws(
  () =>
    parseCloudOpsManualInput(JSON.stringify({ ...base, os: "Ubuntu 24.04" }), {
      sku: "KYN-CS-VPS2-1M",
      orderTitle: title,
    }),
  /Hệ điều hành/,
);
pass("hệ điều hành lệch đơn bị từ chối");

assert.throws(
  () =>
    parseCloudOpsManualInput(
      JSON.stringify({
        ...base,
        confirmed: { ...base.confirmed, oneMachine: false },
      }),
      { sku: "KYN-CS-VPS2-1M", orderTitle: title },
    ),
  /xác nhận/,
);
pass("thiếu xác nhận một máy bị từ chối");

const hint = cloudOpsManualDisplayHint(record);
assert.equal(hint, "VPS · 203.0.113.10");
assert.equal(hint.includes(record.password), false);
const auditMeta = JSON.stringify(cloudOpsManualAuditMeta(record));
assert.equal(auditMeta.includes(record.password), false);
pass("hint và audit không chứa mật khẩu");

const customer = formatCloudOpsCustomerPayload(serializeCloudOpsManualRecord(record));
assert.ok(customer?.includes("Địa chỉ IPv4: 203.0.113.10"));
assert.ok(customer?.includes("Mật khẩu: secret-pass"));
pass("khách nhận được thông tin truy cập đã định dạng");

assert.equal(staffHasCapability("CS", "fulfillment"), false);
assert.equal(staffHasCapability("FULFILLMENT", "fulfillment"), true);
pass("CS không giao hàng, FULFILLMENT được giao");

const sepay = readFileSync("src/app/api/webhooks/sepay/route.ts", "utf8");
const money = readFileSync("src/server/payment/money.ts", "utf8");
assert.equal(/ovh|cloudops/i.test(sepay), false);
assert.equal(/ovh|cloudops/i.test(money), false);
pass("webhook SePay và markPaymentSucceeded không gọi OVHcloud");

console.log(`CLOUDOPS_PHASE2_EXIT_PASS ${n}`);

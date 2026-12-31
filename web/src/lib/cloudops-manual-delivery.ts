/**
 * CloudOps Phase 2 manual handoff.
 * Staff records a machine created on the OVHcloud console.
 * This module does not call the provider.
 */

import {
  CLOUDOPS_PILOT_DATACENTER,
  CLOUDOPS_PILOT_DATACENTER_LABEL,
} from "@/lib/cloudops-pilot";
import {
  cloudOpsHostingDomainFromTitle,
  cloudOpsOrderOsAllowed,
  cloudOpsSkuTermMonths,
  isCloudOpsDedicatedSku,
  isCloudOpsHostingSku,
  isCloudOpsLiveSku,
} from "@/lib/cloudops-order";
import {
  cloudOpsRegionLabel,
  cloudOpsVpsDatacenterCodeFromLabel,
} from "@/lib/cloudops-regions";
import { CLOUDOPS_VN_REGION_LABEL, cloudOpsVnOsFromTitle, isCloudOpsVnSku } from "@/lib/cloudops-vn-public";
import { CLOUD_VN_REGIONS, cloudVnRegionLabel } from "@/lib/cloudops-vn-addons";

export const CLOUDOPS_MANUAL_KIND = "cloudops_vps";

export type CloudOpsManualRecord = {
  kind: typeof CLOUDOPS_MANUAL_KIND;
  serviceName: string;
  ipv4: string;
  os: string;
  datacenter: string;
  username: string;
  password: string;
  expiresOn: string;
  note: string;
  /** Absent on VPS records. Hosting keeps the domain in `os` and the panel URL in `datacenter`. */
  family?: "dedicated" | "hosting";
};

export type CloudOpsManualConfirm = {
  paymentReceived: boolean;
  machineCreated: boolean;
  oneMachine: boolean;
  osMatchesOrder: boolean;
};

const SERVICE_NAME = /^[a-z0-9][a-z0-9.-]{1,118}[a-z0-9]$/i;
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

export function cloudOpsOsFromOrderTitle(title: string, sku?: string | null): string | null {
  const parts = title.split(" — ");
  const os = parts[parts.length - 1]?.trim() ?? "";
  if (!os) return null;
  if (sku && isCloudOpsVnSku(sku)) return cloudOpsVnOsFromTitle(title, sku);
  if (sku) return cloudOpsOrderOsAllowed(sku, os) ? os : null;
  if (
    cloudOpsOrderOsAllowed("KYN-CS-VPS2-1M", os) ||
    cloudOpsOrderOsAllowed("KYN-VPSW-VPS2-1M", os) ||
    cloudOpsOrderOsAllowed("KYN-DS-ADV1-1M", os)
  ) {
    return os;
  }
  return null;
}

export function cloudOpsDatacenterCodeFromOrderTitle(title: string): string {
  const parts = title.split(" — ").map((part) => part.trim());
  if (parts.length >= 4) {
    const label = parts[parts.length - 2];
    const code = cloudOpsVpsDatacenterCodeFromLabel(label);
    if (code) return code;
    const dedicated = label.toLowerCase();
    if (dedicated === "mumbai") return "ynm";
    if (dedicated === "singapore") return "sgp";
    if (dedicated === "sydney") return "syd";
  }
  return CLOUDOPS_PILOT_DATACENTER;
}

const VN_REGION_LABELS: string[] = CLOUD_VN_REGIONS.map((code) => cloudVnRegionLabel(code));

/** Vietnam titles are "product — variant — region — [add-ons —] os". */
export function cloudOpsDatacenterLabelFromOrderTitle(title: string, sku?: string | null): string {
  const parts = title.split(" — ").map((part) => part.trim());
  const vn = sku ? isCloudOpsVnSku(sku) : parts.length >= 4 && /\bVN-\d\b/.test(parts[1] ?? "");
  if (parts.length >= 4 && parts[parts.length - 2] === CLOUDOPS_VN_REGION_LABEL) return CLOUDOPS_VN_REGION_LABEL;
  if (vn) return parts.slice(2, -1).find((part) => VN_REGION_LABELS.includes(part)) ?? CLOUDOPS_VN_REGION_LABEL;
  return cloudOpsRegionLabel(cloudOpsDatacenterCodeFromOrderTitle(title)) || CLOUDOPS_PILOT_DATACENTER_LABEL;
}

export function isCloudOpsManualPayload(plain: string): boolean {
  try {
    const obj = JSON.parse(plain) as { kind?: unknown };
    return obj?.kind === CLOUDOPS_MANUAL_KIND;
  } catch {
    return false;
  }
}

function ipv4Ok(value: string): boolean {
  const parts = value.split(".");
  if (parts.length !== 4) return false;
  return parts.every((part) => {
    if (!/^\d{1,3}$/.test(part)) return false;
    const n = Number(part);
    return n >= 0 && n <= 255;
  });
}

function textField(value: unknown, label: string, min: number, max: number): string {
  if (typeof value !== "string") {
    throw new Error(`Thiếu ${label}`);
  }
  const text = value.trim();
  if (text.length < min || text.length > max) {
    throw new Error(`${label} không hợp lệ`);
  }
  return text;
}

export function parseCloudOpsManualInput(
  plain: string,
  expected: { sku: string; orderTitle: string },
): CloudOpsManualRecord {
  if (!isCloudOpsLiveSku(expected.sku)) {
    throw new Error("SKU này không thuộc đơn máy chủ cloud");
  }
  let raw: unknown;
  try {
    raw = JSON.parse(plain);
  } catch {
    throw new Error("Bản ghi VPS phải là JSON");
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Bản ghi VPS phải là JSON object");
  }
  const obj = raw as Record<string, unknown>;
  if (obj.kind !== CLOUDOPS_MANUAL_KIND) {
    throw new Error("Bản ghi VPS thiếu loại cloudops_vps");
  }

  const confirm = obj.confirmed as Record<string, unknown> | undefined;
  if (
    !confirm ||
    confirm.paymentReceived !== true ||
    confirm.machineCreated !== true ||
    confirm.oneMachine !== true ||
    confirm.osMatchesOrder !== true
  ) {
    throw new Error("Cần xác nhận đã thanh toán, đã tạo đúng một máy và đúng hệ điều hành");
  }

  const hosting = isCloudOpsHostingSku(expected.sku);
  const expectedOs = hosting
    ? cloudOpsHostingDomainFromTitle(expected.orderTitle)
    : cloudOpsOsFromOrderTitle(expected.orderTitle, expected.sku);
  if (!expectedOs) {
    throw new Error(hosting ? "Đơn Hosting chưa có tên miền" : "Đơn chưa có hệ điều hành pilot");
  }

  const serviceName = textField(obj.serviceName, hosting ? "tên dịch vụ" : "tên máy", 3, 120);
  if (!SERVICE_NAME.test(serviceName)) {
    throw new Error(hosting ? "Tên dịch vụ không hợp lệ" : "Tên máy không hợp lệ");
  }
  const ipv4 = textField(obj.ipv4, "IPv4", 7, 15);
  if (!ipv4Ok(ipv4)) {
    throw new Error("IPv4 không hợp lệ");
  }
  const os = hosting ? textField(obj.os, "tên miền", 3, 253) : textField(obj.os, "hệ điều hành", 3, 80);
  if (os !== expectedOs) {
    throw new Error(hosting ? "Tên miền không khớp đơn hàng" : "Hệ điều hành không khớp đơn hàng");
  }
  let datacenter: string;
  if (hosting) {
    datacenter = textField(obj.datacenter, "địa chỉ FTP hoặc trang quản trị", 3, 160);
    if (!/^(?:https:\/\/|ftp:\/\/)?[a-z0-9][a-z0-9.-]*(?::\d{2,5})?(?:\/[^\s]*)?$/i.test(datacenter)) {
      throw new Error("Địa chỉ FTP hoặc trang quản trị không hợp lệ");
    }
  } else {
    datacenter = textField(obj.datacenter, "datacenter", 3, 40);
    const expectedDatacenter = cloudOpsDatacenterLabelFromOrderTitle(expected.orderTitle, expected.sku);
    if (datacenter !== expectedDatacenter) {
      throw new Error("Datacenter không khớp đơn hàng");
    }
  }
  const username = textField(obj.username, "tài khoản", 1, 64);
  const password = textField(obj.password, "mật khẩu", 6, 128);
  const expiresOn = textField(obj.expiresOn, "hạn dùng", 10, 10);
  if (!DATE_ONLY.test(expiresOn) || Number.isNaN(Date.parse(`${expiresOn}T00:00:00Z`))) {
    throw new Error("Hạn dùng phải là ngày YYYY-MM-DD");
  }
  const note = typeof obj.note === "string" ? obj.note.trim().slice(0, 500) : "";

  return {
    kind: CLOUDOPS_MANUAL_KIND,
    serviceName,
    ipv4,
    os,
    datacenter,
    username,
    password,
    expiresOn,
    note,
    ...(hosting ? { family: "hosting" as const } : isCloudOpsDedicatedSku(expected.sku) ? { family: "dedicated" as const } : {}),
  };
}

export function serializeCloudOpsManualRecord(record: CloudOpsManualRecord): string {
  return JSON.stringify(record);
}

export function cloudOpsManualDisplayHint(record: CloudOpsManualRecord): string {
  if (record.family === "hosting") return `Hosting · ${record.os}`;
  if (record.family === "dedicated") return `Máy chủ riêng · ${record.ipv4}`;
  return `VPS · ${record.ipv4}`;
}

export function cloudOpsManualAuditMeta(record: CloudOpsManualRecord): {
  serviceName: string;
  ipv4: string;
  os: string;
  datacenter: string;
  expiresOn: string;
} {
  return {
    serviceName: record.serviceName,
    ipv4: record.ipv4,
    os: record.os,
    datacenter: record.datacenter,
    expiresOn: record.expiresOn,
  };
}

export function formatCloudOpsCustomerPayload(plain: string): string | null {
  if (!isCloudOpsManualPayload(plain)) return null;
  try {
    const obj = JSON.parse(plain) as Partial<CloudOpsManualRecord>;
    if (obj.family === "hosting") {
      const lines = [
        `Tên miền: ${obj.os ?? ""}`,
        `Địa chỉ truy cập: ${obj.datacenter ?? ""}`,
        `IPv4 trỏ tên miền: ${obj.ipv4 ?? ""}`,
        `Tài khoản: ${obj.username ?? ""}`,
        `Mật khẩu: ${obj.password ?? ""}`,
        `Hạn dùng: ${obj.expiresOn ?? ""}`,
      ];
      if (obj.note) lines.push(`Ghi chú: ${obj.note}`);
      return lines.join("\n");
    }
    const lines = [
      `Địa chỉ IPv4: ${obj.ipv4 ?? ""}`,
      `Tên máy: ${obj.serviceName ?? ""}`,
      `Hệ điều hành: ${obj.os ?? ""}`,
      `Datacenter: ${obj.datacenter ?? ""}`,
      `Tài khoản: ${obj.username ?? ""}`,
      `Mật khẩu: ${obj.password ?? ""}`,
      `Hạn dùng: ${obj.expiresOn ?? ""}`,
    ];
    if (obj.note) lines.push(`Ghi chú: ${obj.note}`);
    return lines.join("\n");
  } catch {
    return null;
  }
}

export function cloudOpsCustomerExpiryLabel(plain: string | null): string | null {
  if (!plain || !isCloudOpsManualPayload(plain)) return null;
  try {
    const obj = JSON.parse(plain) as { expiresOn?: string };
    if (!obj.expiresOn || !DATE_ONLY.test(obj.expiresOn)) return null;
    const [year, month, day] = obj.expiresOn.split("-");
    return `${day}/${month}/${year}`;
  } catch {
    return null;
  }
}

export function presentCustomerDelivery(plain: string): string {
  return formatCloudOpsCustomerPayload(plain) ?? plain;
}

/** Customer-facing VPS access text. Legacy deliveries store username and password only. */
export function presentCloudCustomerDelivery(plain: string): string {
  const manual = formatCloudOpsCustomerPayload(plain);
  if (manual) return manual;
  try {
    const obj = JSON.parse(plain) as { username?: unknown; password?: unknown; user?: unknown };
    const username = typeof obj.username === "string" ? obj.username : typeof obj.user === "string" ? obj.user : "";
    const password = typeof obj.password === "string" ? obj.password : "";
    if (username || password) {
      return [`Tài khoản: ${username}`, `Mật khẩu: ${password}`].filter((line) => !line.endsWith(": ")).join("\n");
    }
  } catch {
    // Plain account text stays as delivered.
  }
  return plain;
}

export function suggestedCloudOpsExpiry(sku: string, from = new Date()): string {
  const months = cloudOpsSkuTermMonths(sku) ?? (isCloudOpsHostingSku(sku) ? 12 : 1);
  const next = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + months, from.getUTCDate()));
  return next.toISOString().slice(0, 10);
}

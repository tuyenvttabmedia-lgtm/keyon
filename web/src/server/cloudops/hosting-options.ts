import type { OvhCartOffer } from "@/server/cloudops/ovh-cart";
import { ovhProvisionCall, type OvhCredentials } from "@/server/cloudops/ovh-client";

/** Options OVHcloud includes in the plan price but does not attach to the cart on its own. */
const INCLUDED_HOSTING_OPTIONS: Record<string, readonly string[]> = {
  "hosting-starter": ["wordpress"],
  "hosting-performance-1": ["cdn-basic-free", "private-sql-512"],
};

/** The WE subsidiary only accepts bhs1 at checkout, even though other districts are listed. */
const HOSTING_DISTRICT = "bhs1";
const HOSTING_DB_ENGINE = "mysql_8.4";

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

export function includedHostingOptions(planCode: string): readonly string[] {
  return INCLUDED_HOSTING_OPTIONS[planCode] ?? [];
}

/** Picks each included option and refuses any option that would add a charge. */
export function pickIncludedHostingOptions(options: unknown, offer: OvhCartOffer): OvhCartOffer[] {
  const wanted = includedHostingOptions(offer.planCode);
  if (!wanted.length) return [];
  if (!Array.isArray(options)) throw new Error("Chưa đọc được tùy chọn đi kèm của gói Hosting");
  return wanted.map((planCode) => {
    const row = options.map(asRecord).find((item) => asString(item?.planCode) === planCode);
    const list = (Array.isArray(row?.prices) ? row.prices.map(asRecord) : []).filter(
      (item): item is Record<string, unknown> => asString(item?.pricingMode) === offer.pricingMode,
    );
    const hit =
      list.find((item) => asString(item.duration) === offer.duration) ??
      (list.every((item) => asString(item.duration) === "P0D") ? list[0] : undefined);
    if (!hit) throw new Error(`Gói Hosting thiếu tùy chọn đi kèm ${planCode}`);
    if (list.some((item) => asRecord(item.price)?.value !== 0)) {
      throw new Error(`Tùy chọn ${planCode} không còn miễn phí trong gói Hosting`);
    }
    return { planCode, duration: asString(hit.duration), pricingMode: offer.pricingMode };
  });
}

export function hostingOptionConfig(required: unknown, domain: string) {
  if (!Array.isArray(required)) throw new Error("Chưa đọc được cấu hình tùy chọn Hosting");
  const values: Record<string, string> = {
    webhosting_domain: domain,
    dc: HOSTING_DISTRICT,
    engine: HOSTING_DB_ENGINE,
  };
  const config: Array<{ label: string; value: string }> = [];
  for (const raw of required) {
    const row = asRecord(raw);
    const label = asString(row?.label);
    const value = values[label];
    if (!value) {
      if (row?.required === true) throw new Error(`Tùy chọn Hosting cần cấu hình ${label}`);
      continue;
    }
    const allowed = Array.isArray(row?.allowedValues) ? row.allowedValues.map(asString) : [];
    if (allowed.length && !allowed.includes(value)) throw new Error(`OVHcloud không nhận giá trị ${label} của tùy chọn Hosting`);
    config.push({ label, value });
  }
  return config;
}

/** Attaches the included options of a hosting plan to its cart item. Does not check out. */
export async function attachIncludedHostingOptions(
  credentials: OvhCredentials,
  input: { cartId: string; itemId: string; offer: OvhCartOffer; domain: string },
) {
  if (!includedHostingOptions(input.offer.planCode).length) return;
  const cart = `/order/cart/${input.cartId}`;
  const options = pickIncludedHostingOptions(
    await ovhProvisionCall(credentials, "GET", `${cart}/webHosting/options?planCode=${input.offer.planCode}`),
    input.offer,
  );
  if (options.some((option) => option.planCode === "private-sql-512")) {
    await ovhProvisionCall(credentials, "POST", `${cart}/item/${input.itemId}/configuration`, {
      label: "district",
      value: HOSTING_DISTRICT,
    });
  }
  for (const option of options) {
    const added = asRecord(
      await ovhProvisionCall(credentials, "POST", `${cart}/webHosting/options`, {
        itemId: Number(input.itemId),
        ...option,
        quantity: 1,
      }),
    );
    const optionId = added?.itemId == null ? "" : String(added.itemId);
    if (!/^[0-9]+$/.test(optionId)) throw new Error("OVHcloud không trả mã tùy chọn Hosting");
    const required = await ovhProvisionCall(credentials, "GET", `${cart}/item/${optionId}/requiredConfiguration`);
    for (const entry of hostingOptionConfig(required, input.domain)) {
      await ovhProvisionCall(credentials, "POST", `${cart}/item/${optionId}/configuration`, entry);
    }
  }
}

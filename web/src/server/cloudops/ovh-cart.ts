import { estimateCostVnd, readLatestCloudFx } from "@/server/cloudops/fx";
import { ovhProvisionCall, type OvhCredentials } from "@/server/cloudops/ovh-client";

/** Used only when no FX snapshot exists, so a runaway provider price is still caught. */
const FALLBACK_USD_VND = 27_000;

export type OvhCartOffer = { planCode: string; duration: string; pricingMode: string };

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function prices(row: Record<string, unknown> | null) {
  return Array.isArray(row?.prices) ? row.prices.map(asRecord).filter((item): item is Record<string, unknown> => Boolean(item)) : [];
}

/** VPS 2027 plans bill every term as P1M with an upfront pricing mode. */
export function pickOvhVpsOffer(offers: unknown, planCode: string, months: number): OvhCartOffer | null {
  if (!Array.isArray(offers)) return null;
  const row = offers.map(asRecord).find((item) => asString(item?.planCode) === planCode);
  const list = prices(row ?? null);
  const find = (duration: string, mode?: string) =>
    list.find((item) => asString(item.duration) === duration && (mode ? asString(item.pricingMode) === mode : Boolean(asString(item.pricingMode))));
  const mode = months === 1 ? "default" : `upfront${months}`;
  const legacy = months === 1 ? ["P1M"] : months === 12 ? ["P1Y", "P12M"] : [`P${months}M`];
  const hit =
    find("P1M", mode) ??
    legacy.map((duration) => find(duration, mode) ?? find(duration, "default")).find(Boolean) ??
    (months === 1 ? find("P1M") : undefined);
  if (!hit) return null;
  return { planCode, duration: asString(hit.duration), pricingMode: asString(hit.pricingMode) };
}

/** Cheapest option of each mandatory family. The OS option is attached by OVHcloud from vps_os. */
export function pickOvhVpsOptions(options: unknown, offer: OvhCartOffer): OvhCartOffer[] {
  if (!Array.isArray(options)) throw new Error("Chưa đọc được tùy chọn bắt buộc của gói OVHcloud");
  const families = new Map<string, Array<{ option: OvhCartOffer; price: number }>>();
  for (const raw of options) {
    const row = asRecord(raw);
    const family = asString(row?.family);
    const planCode = asString(row?.planCode);
    if (!row || row.mandatory !== true || !family || !planCode || family === "os") continue;
    const candidates = families.get(family) ?? [];
    families.set(family, candidates);
    const price = prices(row).find(
      (item) => asString(item.duration) === offer.duration && asString(item.pricingMode) === offer.pricingMode,
    );
    if (!price) continue;
    const value = asRecord(price.price)?.value;
    candidates.push({
      option: { planCode, duration: offer.duration, pricingMode: offer.pricingMode },
      price: typeof value === "number" ? value : Number.MAX_SAFE_INTEGER,
    });
  }
  const picked: OvhCartOffer[] = [];
  for (const [family, candidates] of families) {
    const rank = (code: string) => (family === "storage" && !code.includes("local") ? 1 : 0);
    candidates.sort((a, b) => rank(a.option.planCode) - rank(b.option.planCode) || a.price - b.price);
    const best = candidates[0];
    if (!best) throw new Error(`Gói OVHcloud thiếu tùy chọn ${family} cho thời hạn này`);
    picked.push(best.option);
  }
  return picked;
}

function configValue(required: unknown, label: string, wanted: string) {
  if (!Array.isArray(required)) return wanted;
  const row = required.map(asRecord).find((item) => asString(item?.label) === label);
  const fields = Array.isArray(row?.fields) ? row.fields.map(asString) : [];
  return fields.find((field) => field.toLowerCase() === wanted.toLowerCase()) || wanted;
}

export function ovhCartHasConfig(required: unknown, label: string) {
  return Array.isArray(required) && required.some((item) => asString(asRecord(item)?.label) === label);
}

export async function createOvhCart(credentials: OvhCredentials, description: string) {
  const cart = asRecord(await ovhProvisionCall(credentials, "POST", "/order/cart", { ovhSubsidiary: "WE", description }));
  const cartId = asString(cart?.cartId);
  if (!cartId) throw new Error("OVHcloud không trả mã giỏ");
  await ovhProvisionCall(credentials, "POST", `/order/cart/${cartId}/assign`, {});
  return cartId;
}

/** Fills an assigned cart with one VPS and its mandatory options. Does not check out. */
export async function fillOvhVpsCart(
  credentials: OvhCredentials,
  cartId: string,
  input: { planCode: string; months: number; datacenter: string; osImage: string },
) {
  const offers = await ovhProvisionCall(credentials, "GET", `/order/cart/${cartId}/vps`);
  const offer = pickOvhVpsOffer(offers, input.planCode, input.months);
  if (!offer) throw new Error("Giỏ OVHcloud không có đúng plan và thời hạn");
  const options = pickOvhVpsOptions(
    await ovhProvisionCall(credentials, "GET", `/order/cart/${cartId}/vps/options?planCode=${input.planCode}`),
    offer,
  );
  const created = asRecord(await ovhProvisionCall(credentials, "POST", `/order/cart/${cartId}/vps`, { ...offer, quantity: 1 }));
  const itemId = created?.itemId == null ? "" : String(created.itemId);
  if (!/^[0-9]+$/.test(itemId)) throw new Error("OVHcloud không trả mã dòng giỏ");
  for (const option of options) {
    await ovhProvisionCall(credentials, "POST", `/order/cart/${cartId}/vps/options`, { itemId: Number(itemId), ...option, quantity: 1 });
  }
  const required = await ovhProvisionCall(credentials, "GET", `/order/cart/${cartId}/item/${itemId}/requiredConfiguration`);
  const configure = (label: string, value: string) =>
    ovhProvisionCall(credentials, "POST", `/order/cart/${cartId}/item/${itemId}/configuration`, { label, value });
  await configure("vps_datacenter", configValue(required, "vps_datacenter", input.datacenter));
  await configure("vps_os", configValue(required, "vps_os", input.osImage));
  if (ovhCartHasConfig(required, "AUTO_RENEW_VPS")) await configure("AUTO_RENEW_VPS", "false");
  return itemId;
}

export function ovhCheckoutPrice(value: unknown) {
  const withTax = asRecord(asRecord(asRecord(value)?.prices)?.withTax);
  const amount = typeof withTax?.value === "number" ? withTax.value : null;
  return {
    currency: asString(withTax?.currencyCode) || "USD",
    amountCents: amount == null ? null : Math.round(amount * 100),
  };
}

export async function ovhCostRateVnd() {
  const fx = await readLatestCloudFx();
  return fx.snapshot?.rateVnd && fx.snapshot.rateVnd > 0 ? fx.snapshot.rateVnd : FALLBACK_USD_VND;
}

/** Refuses a provider charge that is missing or higher than what the customer paid. */
export async function assertOvhCostWithinSale(input: { currency: string; amountCents: number | null }, salePriceVnd: number) {
  if (input.amountCents == null || input.amountCents <= 0) throw new Error("OVHcloud chưa trả giá cho đơn này");
  if (input.currency.toUpperCase() !== "USD") throw new Error("Đơn vị tiền của OVHcloud không khớp");
  const costVnd = estimateCostVnd(input.amountCents, await ovhCostRateVnd());
  if (costVnd > salePriceVnd) {
    throw new Error(`Giá OVHcloud khoảng ${costVnd.toLocaleString("vi-VN")}đ cao hơn giá bán`);
  }
}

/** Service names listed on an OVHcloud order, main service first. */
export async function readOvhOrderDomains(credentials: OvhCredentials, orderId: string) {
  const details = await ovhProvisionCall(credentials, "GET", `/me/order/${orderId}/details`);
  if (!Array.isArray(details)) return [];
  const domains: string[] = [];
  for (const detailId of details) {
    const detail = asRecord(await ovhProvisionCall(credentials, "GET", `/me/order/${orderId}/details/${String(detailId)}`));
    const domain = asString(detail?.domain);
    if (/^[A-Za-z0-9._-]+$/.test(domain) && !domains.includes(domain)) domains.push(domain);
  }
  return domains;
}

/** OVH hosting catalog FX and buffers already used by KEYON. */
export const HOSTING_FX_VND = 26_150;
export const HOSTING_RENEW_SPEC = "Gia hạn";

/** First 12 months: 30% markup after VAT, so the opening price stays closer to market. */
export const HOSTING_YEAR1_MARKUP = 1.3;
/** Renewal after the first term: same 50% markup as the other OVHcloud plans, without the first-year price. */
export const HOSTING_RENEW_MARKUP = 1.5;

export function hostingCostVnd(usd: number) {
  return Math.round(usd * 1.05 * HOSTING_FX_VND);
}

export function hostingSellVnd(usd: number, markup: number) {
  return Math.ceil((usd * 1.05 * 1.1 * markup * HOSTING_FX_VND) / 1000) * 1000;
}

export function hostingYear1SellVnd(usd: number) {
  return hostingSellVnd(usd, HOSTING_YEAR1_MARKUP);
}

export function hostingRenewSellVnd(usd: number) {
  return hostingSellVnd(usd, HOSTING_RENEW_MARKUP);
}

export function hostingRenewPriceFromSpecs(specs: unknown): number | null {
  if (!Array.isArray(specs)) return null;
  for (const row of specs) {
    if (!row || typeof row !== "object") continue;
    const label = "label" in row ? String((row as { label?: unknown }).label ?? "").trim() : "";
    const value = "value" in row ? String((row as { value?: unknown }).value ?? "").trim() : "";
    if (label !== HOSTING_RENEW_SPEC || !value) continue;
    const amount = Number(value.replace(/[^\d]/g, ""));
    if (Number.isInteger(amount) && amount > 0) return amount;
  }
  return null;
}

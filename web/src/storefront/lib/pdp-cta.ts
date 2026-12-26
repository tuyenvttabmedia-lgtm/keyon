/**
 * Phase E3 — PDP primary/secondary CTA resolver (E0-OD4 / OD10 / OD11).
 *
 * canBuy = checkout eligibility only (Core gate).
 * quoteRequired = salesMotion QUOTE_REQUIRED → must surface quote CTA.
 * MANAGED_SUBSCRIPTION = non-checkout contact/renewal path.
 *
 * Does not change variant-checkout.ts or /api/checkout.
 */

import { QUOTE_HREF } from "@/storefront/lib/cta";

export type PdpCtaPrimaryKind = "BUY" | "QUOTE" | "MANAGED_CONTACT";

export type ResolvePdpCtaInput = {
  canBuy: boolean;
  quoteRequired?: boolean | null;
  fulfillmentStrategy?: string | null;
  /** Infrastructure plan-board buy wording. */
  planLayout?: boolean;
};

export type PdpCtaResolution = {
  primaryKind: PdpCtaPrimaryKind;
  /** Vietnamese primary button/link label. */
  primaryLabel: string;
  /** Show outline quote / consult link under primary. */
  showSecondaryQuote: boolean;
  secondaryLabel: string | null;
  /** Extra link for managed renewal guidance. */
  showSubscriptionsLink: boolean;
  /** Sticky mirrors primaryKind. */
  stickyKind: PdpCtaPrimaryKind;
};

export function resolvePdpCta(input: ResolvePdpCtaInput): PdpCtaResolution {
  const managed = (input.fulfillmentStrategy || "").trim() === "MANAGED_SUBSCRIPTION";
  const quoteRequired = Boolean(input.quoteRequired);
  const canBuy = Boolean(input.canBuy);
  const buyLabel = input.planLayout ? "Đăng ký gói" : "Thanh toán";

  // Managed subscription — never checkout-primary (E0-OD4 / OD11).
  if (managed) {
    return {
      primaryKind: "MANAGED_CONTACT",
      primaryLabel: "Liên hệ tư vấn",
      showSecondaryQuote: false,
      secondaryLabel: null,
      showSubscriptionsLink: true,
      stickyKind: "MANAGED_CONTACT",
    };
  }

  // Quote-only (lead): quote primary.
  if (!canBuy && quoteRequired) {
    return {
      primaryKind: "QUOTE",
      primaryLabel: "Yêu cầu báo giá",
      showSecondaryQuote: false,
      secondaryLabel: null,
      showSubscriptionsLink: false,
      stickyKind: "QUOTE",
    };
  }

  // Purchase + consultation: buy primary, quote secondary.
  if (canBuy && quoteRequired) {
    return {
      primaryKind: "BUY",
      primaryLabel: buyLabel,
      showSecondaryQuote: true,
      secondaryLabel: "Yêu cầu báo giá",
      showSubscriptionsLink: false,
      stickyKind: "BUY",
    };
  }

  // Direct purchase: buy primary; optional consult secondary.
  if (canBuy) {
    return {
      primaryKind: "BUY",
      primaryLabel: buyLabel,
      showSecondaryQuote: true,
      secondaryLabel: "Liên hệ tư vấn",
      showSubscriptionsLink: false,
      stickyKind: "BUY",
    };
  }

  // Soft non-checkout without quoteRequired flag — still offer contact.
  return {
    primaryKind: "QUOTE",
    primaryLabel: "Liên hệ tư vấn",
    showSecondaryQuote: false,
    secondaryLabel: null,
    showSubscriptionsLink: false,
    stickyKind: "QUOTE",
  };
}

/**
 * Quote URL with product (+ variant when known).
 * Receiving form currently maps `product`; `variant` is preserved for context
 * (E3 limitation: quote page does not yet bind variant into form fields).
 */
export function buildPdpQuoteHref(input: {
  productSlug: string;
  variantId?: string | null;
  intent?: string | null;
  region?: string | null;
}): string {
  const params = new URLSearchParams();
  params.set("product", input.productSlug);
  if (input.variantId?.trim()) params.set("variant", input.variantId.trim());
  if (input.intent?.trim()) params.set("intent", input.intent.trim());
  if (input.region?.trim()) params.set("region", input.region.trim());
  return `${QUOTE_HREF}?${params.toString()}`;
}

export const BUSINESS_SUBSCRIPTIONS_HREF = "/business/subscriptions" as const;
export const BUSINESS_SUBSCRIPTIONS_LABEL = "Hướng dẫn gia hạn" as const;

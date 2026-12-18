/**
 * Phase E4 — PDP JSON-LD availability resolver (E0-OD9).
 *
 * Independent from UI CTA (`resolvePdpCta`).
 * canBuy = checkout eligibility only — never alone implies OutOfStock.
 * quoteRequired / MANAGED = commercial policy — LimitedAvailability when Offer emitted.
 * OutOfStock only when Instant inventory is verified empty.
 */

export type SchemaAvailability =
  | "InStock"
  | "OutOfStock"
  | "LimitedAvailability";

/** Verified Instant pool evidence only — never invent from UI gates. */
export type InstantInventoryEvidence =
  | "VERIFIED_IN_STOCK"
  | "VERIFIED_EMPTY"
  | "UNKNOWN";

export type ResolvePdpAvailabilityInput = {
  productActive: boolean;
  canBuy: boolean;
  quoteRequired?: boolean | null;
  fulfillmentStrategy?: string | null;
  /** Displayed offer price in VND (selected/default variant). */
  priceVnd?: number | null;
  /**
   * Instant pool evidence when strategy is INSTANT.
   * Pass UNKNOWN when not queried — never invent OutOfStock.
   */
  instantInventory?: InstantInventoryEvidence | null;
};

export type PdpAvailabilityResolution = {
  /** Emit schema.org Offer block. */
  emitOffer: boolean;
  /** Schema availability token (without schema.org prefix). */
  availability: SchemaAvailability | null;
  /** Why Offer was omitted / availability chosen (for tests/docs). */
  reason: string;
};

function isValidDisplayedPrice(priceVnd: number | null | undefined): boolean {
  return typeof priceVnd === "number" && Number.isFinite(priceVnd) && priceVnd > 0;
}

/**
 * Pure availability + Offer emission decision for Product JSON-LD.
 */
export function resolvePdpAvailability(
  input: ResolvePdpAvailabilityInput,
): PdpAvailabilityResolution {
  if (!input.productActive) {
    return {
      emitOffer: false,
      availability: null,
      reason: "inactive_product",
    };
  }

  const managed =
    (input.fulfillmentStrategy || "").trim() === "MANAGED_SUBSCRIPTION";
  const quoteRequired = Boolean(input.quoteRequired);
  const canBuy = Boolean(input.canBuy);
  const priceOk = isValidDisplayedPrice(input.priceVnd);
  const instant =
    (input.fulfillmentStrategy || "").trim() === "INSTANT";
  const inventory = input.instantInventory ?? "UNKNOWN";

  // Quote-only / managed / other non-checkout: never OutOfStock from !canBuy.
  if (managed || (!canBuy && quoteRequired) || (!canBuy && !quoteRequired)) {
    if (!priceOk) {
      return {
        emitOffer: false,
        availability: null,
        reason: managed
          ? "managed_no_valid_price"
          : quoteRequired
            ? "quote_only_no_valid_price"
            : "non_checkout_no_valid_price",
      };
    }
    return {
      emitOffer: true,
      availability: "LimitedAvailability",
      reason: managed
        ? "managed_subscription"
        : quoteRequired
          ? "quote_only"
          : "non_checkout_soft",
    };
  }

  // Direct purchase (canBuy).
  if (!priceOk) {
    return {
      emitOffer: false,
      availability: null,
      reason: "buyable_no_valid_price",
    };
  }

  if (instant && inventory === "VERIFIED_EMPTY") {
    return {
      emitOffer: true,
      availability: "OutOfStock",
      reason: "instant_verified_empty",
    };
  }

  // UNKNOWN inventory → InStock (do not invent OutOfStock).
  // VERIFIED_IN_STOCK → InStock.
  return {
    emitOffer: true,
    availability: "InStock",
    reason:
      instant && inventory === "VERIFIED_IN_STOCK"
        ? "instant_verified_in_stock"
        : "buyable_in_stock",
  };
}

export function isValidDisplayedPriceVnd(
  priceVnd: number | null | undefined,
): boolean {
  return isValidDisplayedPrice(priceVnd);
}

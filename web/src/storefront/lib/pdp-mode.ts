/**
 * Phase E1 — PDP presentation mode resolver (IA §4.3 / E0-OD1).
 *
 * One PDP system (`PdpView`); three presentation modes derived at runtime.
 * Does NOT persist a presentationMode column and does NOT touch Core checkout.
 *
 * Precedence (exact Owner order — first match wins):
 * 1. fulfillmentStrategy === MANAGED_SUBSCRIPTION → Mode C
 *    (e.g. Microsoft 365 Personal; must beat SOFTWARE default profile)
 * 2. offeringProfile === INFRASTRUCTURE → Mode C
 *    (VPS / Dedicated / Acronis stored as INFRASTRUCTURE until catalog fix)
 * 3. salesMotion === QUOTE_REQUIRED → Mode B
 * 4. Otherwise → Mode A (Consumer)
 *
 * Why order matters:
 * - Managed subscriptions are often stored with null/SOFTWARE profile; rule 1
 *   must run before profile-based consumer layout.
 * - INFRASTRUCTURE before QUOTE_REQUIRED so infra quote SKUs (if any) stay Mode C.
 * - QUOTE_REQUIRED before default so Business is not collapsed into Consumer.
 */

import {
  parseOfferingProfile,
  type OfferingProfile,
} from "@/storefront/lib/offering-profile";

export const PDP_MODES = [
  "CONSUMER",
  "BUSINESS",
  "SUBSCRIPTION_INFRA",
] as const;

export type PdpMode = (typeof PDP_MODES)[number];

/** IA-facing labels (go-live voice). */
export const PDP_MODE_LABELS: Record<PdpMode, string> = {
  CONSUMER: "Consumer",
  BUSINESS: "Business",
  SUBSCRIPTION_INFRA: "Subscription & Infrastructure",
};

export type ResolvePdpModeInput = {
  /** Raw or parsed product offeringProfile (null/unknown → SOFTWARE via parse). */
  offeringProfile?: string | null;
  /** Active / selected variant sales motion. */
  salesMotion?: string | null;
  /** Active / selected variant fulfillment strategy. */
  fulfillmentStrategy?: string | null;
};

/**
 * Pure, deterministic mode resolver. Side-effect free.
 */
export function resolvePdpMode(input: ResolvePdpModeInput): PdpMode {
  const fulfillment = (input.fulfillmentStrategy || "").trim();
  const salesMotion = (input.salesMotion || "").trim();
  const profile: OfferingProfile = parseOfferingProfile(input.offeringProfile);

  // 1 — Managed subscription always Mode C (E0-OD1 / E0-OD2).
  if (fulfillment === "MANAGED_SUBSCRIPTION") {
    return "SUBSCRIPTION_INFRA";
  }

  // 2 — Infrastructure profile → Mode C (includes Acronis until data correction).
  if (profile === "INFRASTRUCTURE") {
    return "SUBSCRIPTION_INFRA";
  }

  // 3 — Explicit quote sales motion → Mode B.
  if (salesMotion === "QUOTE_REQUIRED") {
    return "BUSINESS";
  }

  // 4 — Default Consumer (SOFTWARE / SERVICE / OTHER / null profile).
  return "CONSUMER";
}

/** True when Mode C should use the existing infrastructure plan board layout. */
export function pdpModeUsesPlanLayout(
  mode: PdpMode,
  offeringProfile?: string | null,
): boolean {
  return (
    mode === "SUBSCRIPTION_INFRA" &&
    parseOfferingProfile(offeringProfile) === "INFRASTRUCTURE"
  );
}

/** True when Mode A SOFTWARE should keep the current consumer software story. */
export function pdpModeUsesSoftwareLayout(
  mode: PdpMode,
  offeringProfile?: string | null,
): boolean {
  return (
    mode === "CONSUMER" &&
    parseOfferingProfile(offeringProfile) === "SOFTWARE"
  );
}

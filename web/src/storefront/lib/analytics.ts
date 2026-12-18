/**
 * GA4 / GTM ecommerce + Phase F measurement helpers (client-only).
 * Prefer dataLayer (GTM) + gtag when present. Safe no-op without analytics.
 *
 * Phase F (IA Baseline Measurement + E0 §9):
 * - view_item includes pdp_mode + variant id; variant change uses select_item / select_plan
 * - quote_cta_click + generate_lead (never purchase on quote submit)
 * - search / zero_result_search, category_to_pdp, time_to_product
 * - organic_landing + page_not_found (index errors)
 * Payloads must not include email, phone, or personal names.
 */

export type AnalyticsItem = {
  item_id: string;
  item_name: string;
  item_brand?: string;
  item_category?: string;
  item_variant?: string;
  price: number;
  quantity: number;
};

declare global {
  interface Window {
    dataLayer?: Record<string, unknown>[];
    gtag?: (...args: unknown[]) => void;
  }
}

const SESSION_START_KEY = "keyon_session_started_at";
const TIME_TO_PRODUCT_KEY = "keyon_time_to_product";
const ORGANIC_KEY = "keyon_organic_landing";
const PDP_MODE_KEY = "keyon_last_pdp_mode";
const PDP_VARIANT_KEY = "keyon_last_pdp_variant";

const PII_KEYS = new Set([
  "email",
  "phone",
  "fullName",
  "full_name",
  "companyName",
  "company_name",
  "jobTitle",
  "job_title",
]);

const ORGANIC_HOST_RE =
  /(^|\.)(google|bing|yahoo|duckduckgo|coccoc|baidu|yandex)\./i;

const VIEW_ITEM_DEDUPE_MS = 2500;
let lastViewItem: { slug: string; at: number } | null = null;
let lastNotFound: { path: string; at: number } | null = null;

/** Survives React Strict Mode remounts; allows a later PDP revisit. */
export function claimViewItem(slug: string, now = Date.now()): boolean {
  if (
    lastViewItem &&
    lastViewItem.slug === slug &&
    now - lastViewItem.at < VIEW_ITEM_DEDUPE_MS
  ) {
    return false;
  }
  lastViewItem = { slug, at: now };
  return true;
}

export function claimPageNotFound(pagePath: string, now = Date.now()): boolean {
  if (
    lastNotFound &&
    lastNotFound.path === pagePath &&
    now - lastNotFound.at < VIEW_ITEM_DEDUPE_MS
  ) {
    return false;
  }
  lastNotFound = { path: pagePath, at: now };
  return true;
}

function sanitizeParams(
  params: Record<string, unknown>,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(params)) {
    if (PII_KEYS.has(key)) continue;
    if (value === undefined) continue;
    out[key] = value;
  }
  return out;
}

function readSession(key: string): string | null {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeSession(key: string, value: string) {
  try {
    sessionStorage.setItem(key, value);
  } catch {
    // private mode / blocked storage
  }
}

export function ensureSessionStartedAt(now = Date.now()): number {
  const existing = readSession(SESSION_START_KEY);
  if (existing && Number.isFinite(Number(existing))) return Number(existing);
  writeSession(SESSION_START_KEY, String(now));
  return now;
}

export function rememberPdpAttribution(input: {
  pdpMode: string;
  variantId: string;
}) {
  writeSession(PDP_MODE_KEY, input.pdpMode);
  writeSession(PDP_VARIANT_KEY, input.variantId);
}

export function readPdpAttribution(): {
  pdp_mode?: string;
  variant_id?: string;
} {
  const pdp_mode = readSession(PDP_MODE_KEY) ?? undefined;
  const variant_id = readSession(PDP_VARIANT_KEY) ?? undefined;
  return { pdp_mode, variant_id };
}

function pushGa4Event(
  event: string,
  params: {
    currency: string;
    value: number;
    items: AnalyticsItem[];
    transaction_id?: string;
  },
  extra: Record<string, unknown> = {},
) {
  if (typeof window === "undefined") return;

  const payload: Record<string, unknown> = {
    currency: params.currency,
    value: params.value,
    items: params.items,
    ...sanitizeParams(extra),
  };
  if (params.transaction_id) {
    payload.transaction_id = params.transaction_id;
  }

  window.dataLayer = window.dataLayer || [];
  // GA4 ecommerce: clear previous then push (GTM + gtag both read this).
  window.dataLayer.push({ ecommerce: null });
  window.dataLayer.push({ event, ecommerce: payload, ...sanitizeParams(extra) });

  if (typeof window.gtag === "function") {
    window.gtag("event", event, payload);
  }
}

/** Custom (non-ecommerce) event. Does not clear the ecommerce object. */
export function pushAnalyticsEvent(
  event: string,
  params: Record<string, unknown> = {},
) {
  if (typeof window === "undefined") return;
  const payload = sanitizeParams(params);
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({ event, ...payload });
  if (typeof window.gtag === "function") {
    window.gtag("event", event, payload);
  }
}

export function trackViewItem(input: {
  items: AnalyticsItem[];
  value: number;
  pdpMode?: string;
  variantId?: string;
}) {
  pushGa4Event(
    "view_item",
    {
      currency: "VND",
      value: input.value,
      items: input.items,
    },
    {
      pdp_mode: input.pdpMode,
      variant_id: input.variantId,
    },
  );
}

export function trackSelectItem(input: {
  items: AnalyticsItem[];
  value: number;
  pdpMode?: string;
  variantId?: string;
}) {
  pushGa4Event(
    "select_item",
    {
      currency: "VND",
      value: input.value,
      items: input.items,
    },
    {
      pdp_mode: input.pdpMode,
      variant_id: input.variantId,
    },
  );
}

export function trackSelectPlan(input: {
  items: AnalyticsItem[];
  value: number;
  pdpMode?: string;
  variantId?: string;
}) {
  pushAnalyticsEvent("select_plan", {
    currency: "VND",
    value: input.value,
    items: input.items,
    pdp_mode: input.pdpMode,
    variant_id: input.variantId,
  });
}

export function trackBeginCheckout(input: {
  items: AnalyticsItem[];
  value: number;
  orderId?: string;
}) {
  if (typeof window !== "undefined" && input.orderId) {
    const key = `keyon_begin_checkout_${input.orderId}`;
    try {
      if (sessionStorage.getItem(key) === "1") return;
      sessionStorage.setItem(key, "1");
    } catch {
      // private mode / blocked storage — still fire once this mount
    }
  }
  const attr = typeof window === "undefined" ? {} : readPdpAttribution();
  pushGa4Event(
    "begin_checkout",
    {
      currency: "VND",
      value: input.value,
      items: input.items,
    },
    attr,
  );
}

export function trackPurchase(input: {
  transactionId: string;
  items: AnalyticsItem[];
  value: number;
}) {
  if (typeof window === "undefined") return;
  const key = `keyon_purchase_${input.transactionId}`;
  try {
    if (sessionStorage.getItem(key) === "1") return;
    sessionStorage.setItem(key, "1");
  } catch {
    // private mode / blocked storage — still fire once this mount
  }
  pushGa4Event(
    "purchase",
    {
      currency: "VND",
      value: input.value,
      items: input.items,
      transaction_id: input.transactionId,
    },
    readPdpAttribution(),
  );
}

export function trackQuoteCtaClick(input: {
  productSlug: string;
  variantId?: string;
  pdpMode?: string;
  ctaKind?: string;
  placement?: string;
}) {
  const payload = {
    product_slug: input.productSlug,
    variant_id: input.variantId,
    pdp_mode: input.pdpMode,
    cta_kind: input.ctaKind,
    placement: input.placement,
  };
  pushAnalyticsEvent("quote_cta_click", payload);
  // GA4 recommended lead event — quote CTA is a lead intent, not a purchase.
  pushAnalyticsEvent("generate_lead", {
    ...payload,
    lead_source: "quote_cta",
  });
}

export function trackQuoteFormSubmit(input: {
  productSlug?: string;
  variantId?: string;
  requestType?: string;
}) {
  pushAnalyticsEvent("quote_form_submit", {
    product_slug: input.productSlug,
    variant_id: input.variantId,
    request_type: input.requestType,
  });
  pushAnalyticsEvent("generate_lead", {
    product_slug: input.productSlug,
    variant_id: input.variantId,
    request_type: input.requestType,
    lead_source: "quote_form",
  });
}

export function trackSearch(input: {
  searchTerm: string;
  resultCount: number;
  listPath: string;
}) {
  const search_term = input.searchTerm.trim().slice(0, 100);
  if (!search_term) return;
  pushAnalyticsEvent("search", {
    search_term,
    result_count: input.resultCount,
    list_path: input.listPath,
  });
  if (input.resultCount === 0) {
    pushAnalyticsEvent("zero_result_search", {
      search_term,
      list_path: input.listPath,
    });
  }
}

export function trackCategoryToPdp(input: {
  categoryPath: string;
  productHref: string;
  productName: string;
}) {
  pushAnalyticsEvent("category_to_pdp", {
    category_path: input.categoryPath,
    product_href: input.productHref,
    item_name: input.productName,
  });
}

export function trackTimeToProduct(input: {
  productSlug: string;
  pdpMode?: string;
}) {
  if (typeof window === "undefined") return;
  if (readSession(TIME_TO_PRODUCT_KEY) === "1") return;
  const started = ensureSessionStartedAt();
  const elapsed_ms = Math.max(0, Date.now() - started);
  writeSession(TIME_TO_PRODUCT_KEY, "1");
  pushAnalyticsEvent("time_to_product", {
    elapsed_ms,
    product_slug: input.productSlug,
    pdp_mode: input.pdpMode,
  });
}

export function trackOrganicLanding(input: {
  referrerHost: string;
  landingPath: string;
}) {
  if (typeof window === "undefined") return;
  if (readSession(ORGANIC_KEY) === "1") return;
  writeSession(ORGANIC_KEY, "1");
  pushAnalyticsEvent("organic_landing", {
    referrer_host: input.referrerHost,
    landing_path: input.landingPath,
  });
}

export function isOrganicReferrer(referrer: string): string | null {
  if (!referrer) return null;
  try {
    const host = new URL(referrer).hostname;
    return ORGANIC_HOST_RE.test(host) ? host : null;
  } catch {
    return null;
  }
}

export function trackPageNotFound(input: { pagePath: string }) {
  pushAnalyticsEvent("page_not_found", {
    page_path: input.pagePath.slice(0, 200),
  });
  pushAnalyticsEvent("index_error", {
    error_type: "not_found",
    page_path: input.pagePath.slice(0, 200),
  });
}

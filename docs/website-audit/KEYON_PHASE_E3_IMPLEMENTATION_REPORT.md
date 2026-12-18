# KEYON — Phase E3 Implementation Report

**Verdict:** `E3_COMPLETE_WITH_LIMITATIONS`  
**Date (UTC):** 2026-12-18  
**Mode:** Local implementation only — **production deploy NOT authorized**  
**E3 implementation commit:** `7e409ed3bd97e75120163cd229429797475a2852`  
**E2 code baseline:** `1e33b10`  
**Production baseline (unchanged):** `8338716ae0bd677dfc7ff69e685fe536a3d12d29`

---

## 1. Owner authorization and scope

Owner explicitly authorized **E3 ONLY** — CTA, Quote & Sticky CTA Integration per:

- E0-OD4: Business buy vs quote behavior  
- E0-OD10: Sticky CTA follows primary action  
- E0-OD11: `canBuy` and `quoteRequired` have separate responsibilities  

**Authoritative docs:** E0 Owner Decision Package · E1/E2 Implementation Reports · IA Baseline v1.

**Out of scope (not changed):** E4 JSON-LD/SEO · E5 deploy · Phase F · Checkout Core (`variant-checkout.ts`, `/api/checkout`, Order/Payment/Pool/Inventory) · schema/migrate/seed · catalog writes · SKU/URL/canonical/sitemap · new quote backend/CRM.

---

## 2. Preflight findings

| Area | Finding |
|------|---------|
| `PdpView` | Single PDP system; purchase panels gated on `variant.canBuy` with soft “cần báo giá” copy; always showed secondary quote link |
| `StickyBar` | **`if (!canBuy) return null`** — hid sticky for quote-only and managed (violates OD10) |
| `variant-checkout.ts` | Unchanged SoT: MANAGED never checkoutable; QUOTE_REQUIRED+INSTANT lead-only; QUOTE_REQUIRED+MANUAL checkoutable (B5) |
| Loader | `canBuy = variantAllowsCheckout(v)`; `quoteRequired = variantShowsQuoteCta(v)` already propagated to selected variant |
| Quote route | `/contact/quote` accepts `product`, `intent`, `estimatedUsers`, `requestType` — **`variant` not in typed searchParams / form bind** |
| Prod catalog | `QUOTE_REQUIRED_COUNT = 0` (confirmed prior phases; no catalog invent/backfill) |

---

## 3. CTA decision matrix (implemented)

| Scenario | canBuy | quoteRequired | Primary | Secondary |
|----------|--------|---------------|---------|-----------|
| Direct purchase | true | false | Thanh toán / Đăng ký gói | Liên hệ tư vấn |
| Quote-only | false | true | Yêu cầu báo giá | — |
| Purchase + consultation | true | true | Thanh toán / Đăng ký gói | Yêu cầu báo giá |
| Managed subscription | false | any | Liên hệ tư vấn | Hướng dẫn gia hạn → `/business/subscriptions` |
| Inactive product | — | — | 404 (`notFound`) | No sticky |

Resolver: `web/src/storefront/lib/pdp-cta.ts` → `resolvePdpCta()`.

**Responsibilities (OD11):**

- **`canBuy`:** checkout eligibility only — never alone implies “out of stock”; never suppresses required quote CTA.  
- **`quoteRequired`:** salesMotion `QUOTE_REQUIRED` policy — always surfaces a quote CTA (primary if `!canBuy`, secondary if `canBuy`).  
- **`MANAGED_SUBSCRIPTION`:** non-checkout primary; UI + Core both block checkout POST success path.

---

## 4. Quote URL / context behavior

- Preferred route: `/contact/quote` via `buildPdpQuoteHref()`.  
- Query: `product=<slug>&variant=<id>` (+ `intent=subscription-consult` for managed).  
- Product identity preserved; selected variant id preserved in URL when switching variants (href recomputed from selected `variant.id`).  
- **Limitation:** quote landing form binds `product` / `intent` only — `variant` is kept in the URL for context but is **not** mapped into form fields (no new form fields authorized). Documented; safest existing route behavior used.

No new quote API / CRM.

---

## 5. Sticky CTA behavior

- Removed unconditional `!canBuy → return null`.  
- Sticky uses the **same** `resolvePdpCta` result as the purchase panel (`cta.stickyKind` / `cta.primaryKind`).  
- BUY → checkout button; QUOTE / MANAGED_CONTACT → primary Link to quote href.  
- Price / label / action update with selected variant and qty.  
- Focus-visible styles retained; safe-area bottom padding preserved.  
- Inactive products never mount `PdpView` (`notFound`) → no sticky.

Markers: `data-pdp-cta`, `data-pdp-cta-primary`, `data-pdp-sticky-cta`.

---

## 6. Selected variant / plan synchronization

- `cta` / `quoteHref` are `useMemo` over `variant.canBuy`, `variant.quoteRequired`, `variant.fulfillmentStrategy`, `planLayout`, `data.slug`, `variant.id`.  
- Plan-board / software variant pickers still call `selectVariant` → state updates → CTA + sticky re-resolve.  
- Plan layout buy label: **Đăng ký gói**.

---

## 7. Files changed

| File | Change |
|------|--------|
| `web/src/storefront/lib/pdp-cta.ts` | **New** resolver + quote href builder + subscriptions constants |
| `web/src/storefront/components/pdp/PdpView.tsx` | Wire resolver; shared `PdpCtaActions`; StickyBar primary-action; checkout `!canBuy` guard |
| `web/scripts/phase-e3-exit.ts` | **New** exit script (synthetic quote fixtures) |
| `web/scripts/phase-e1-exit.ts` | Sticky assertion updated for E3 (JSON-LD still frozen) |
| `web/scripts/phase-e2-exit.ts` | Sticky assertion updated for E3 (JSON-LD still frozen) |
| `docs/website-audit/KEYON_PHASE_E3_IMPLEMENTATION_REPORT.md` | This report |

**Not modified:** `variant-checkout.ts`, `/api/checkout`, Order/Payment/Pool/Inventory, JSON-LD availability mapping, routes/sitemap, schema.

---

## 8. UI verification evidence

Code-level + build verification (local). No production deploy → no live quote-only SKU screenshots.

Expected sticky behavior by scenario (resolver + wiring markers):

| Scenario | Sticky |
|----------|--------|
| Direct buy | Buy CTA + price |
| Quote-only | Quote CTA visible |
| Buy + quote | Buy sticky |
| Managed | Contact CTA visible |
| Inactive | No sticky (404) |

---

## 9. Automated test results

```
npx tsx scripts/phase-e3-exit.ts  → PASS (1–17 + X1/X2)
npx tsx scripts/phase-e1-exit.ts  → PASS
npx tsx scripts/phase-e2-exit.ts  → PASS
npx eslint <changed files>        → PASS
npx tsc --noEmit                  → PASS
npm run build                     → PASS
```

Exit coverage includes matrix cases 1–4, managed non-checkout, quote product/variant URL, sticky visibility for quote/managed, inactive 404, Core eligibility smoke (incl. QUOTE_REQUIRED+MANUAL B5), JSON-LD unchanged, no new quote API.

---

## 10. Checkout Core regression

| Check | Result |
|-------|--------|
| `variant-checkout.ts` | Unchanged |
| Server `createCheckoutOrder` still uses `variantAllowsCheckout` | Unchanged |
| MANAGED blocks checkout | PASS |
| SELF_SERVE+INSTANT allows | PASS |
| QUOTE_REQUIRED+INSTANT blocks | PASS |
| QUOTE_REQUIRED+MANUAL allows (B5) | PASS |
| UI `checkout()` early-return when `!variant.canBuy` | Added (presentation-layer only) |
| Order/Payment/Pool | Not modified |

---

## 11. JSON-LD / route confirmation

| Check | Result |
|-------|--------|
| `availability: activeVariant.canBuy ? "InStock" : "OutOfStock"` | **Unchanged** (E4 deferred) |
| `/products/[slug]` | Preserved |
| Sitemap / category / canonical | Not modified |

---

## 12. Constraint confirmation

| Constraint | Result |
|------------|--------|
| Migration | **NO** |
| DB write / seed / catalog backfill | **NONE** |
| Production deploy | **NO** |
| Production baseline `8338716` | **Unchanged** |
| E4 / E5 / Phase F | **Not started** |

---

## 13. Known limitations and risks

1. **No live QUOTE_REQUIRED SKU** (`QUOTE_REQUIRED_COUNT=0`) — quote-only and buy+quote matrix covered by synthetic fixtures only.  
2. **Quote form does not bind `variant`** — URL carries `variant=` but landing form only uses `product` / `intent`.  
3. Direct-purchase secondary is always shown as “Liên hệ tư vấn” (OD4 optional consult) — slightly denser CTA stack than pre-E3.  
4. Managed primary goes to `/contact/quote` with `intent=subscription-consult`; renewal guidance is the subscriptions link — no automatic billing claims.  
5. JSON-LD still maps `!canBuy` → `OutOfStock` (known; scheduled for E4).  
6. Production remains on `8338716` until Owner authorizes deploy (E5).

---

## 14. Stop for Owner review

- **STOP** after E3.  
- Do **not** implement E4 / E5 / Phase F.  
- Do **not** deploy.  
- Do **not** change production baseline `8338716`.  

Await explicit Owner authorization before continuing.

---

## 15. Commit hash

**Implementation:** `7e409ed3bd97e75120163cd229429797475a2852`

# KEYON — Phase F Implementation Report

**Verdict:** `PHASE_F_IMPLEMENTED_NOT_DEPLOYED`  
**Date (UTC):** 2026-12-18  
**Production pin (unchanged):** `e31729c1e8b7094f90e86e2bec31861b95fcbbbe`  
**Phase F runtime HEAD:** `6f0d70db7ad926e435f7990ddee96dab2bb2801d`  
**Deploy authorization:** Phase F **must not** be deployed in this sequence.

---

## 1. Scope recovery (source of truth)

No `KEYON_PHASE_F*` plan, subphase ADR, or exit script existed before this work. Approved scope was recovered from existing documents only:

| Source | Scope used |
|--------|------------|
| `docs/website-audit/KEYON_IA_BASELINE_v1.md` § Phase F Measurement | Time-to-product, category→PDP, zero-result search, PDP conversion, organic + index errors |
| `docs/website-audit/KEYON_PHASE_E0_OWNER_DECISION_PACKAGE.md` §9 | `view_item` + `pdp_mode` + variant id; variant/plan select with view_item dedupe; `begin_checkout` / `purchase`; `generate_lead` / `quote_cta_click`; quote form submit; Mode C plan select; conversion by `pdp_mode` |
| E0 risks | No duplicate view_item spam; no PII in payloads; do **not** fire `purchase` on quote submit |
| Phase A–E reports | Measurement deferred to F; E1–E5 behavior frozen |

**Not invented:** analytics dashboard, new quote backend, Checkout Core redesign, URL/canonical/category changes, catalog backfill, schema/migration.

`add_to_cart` is listed in E0 as “may not apply if no cart”. KEYON has no cart. No `add_to_cart` event was added.

---

## 2. Batches and commit SHAs

| Batch | SHA | Content |
|-------|-----|---------|
| F1 Measurement core | `f544e41fe6e7e6fe76479d84d8afc2b7607870e7` | Analytics helpers, session/organic beacon, 404/index-error tracker, root unmatched 404 |
| F2 PDP conversion | `6b6bc61e7875c518a1a2fb2bb0be3561512bc12e` | `view_item` + `pdp_mode`/variant; select_item / select_plan; quote CTA; time-to-product |
| F3 Catalog + quote + exit | `6f0d70db7ad926e435f7990ddee96dab2bb2801d` | search / zero_result_search; category→PDP; quote form submit lead; `phase-f-exit.ts` |

E5-B report commit (docs only, **not** production runtime): `0a59da4daa8f465edf9223a27cbc951bca5593d9`.

---

## 3. Completed features

### IA Baseline Measurement

| Metric | Implementation |
|--------|----------------|
| Time-to-product | `MeasurementBeacon` records session start; first PDP view fires `time_to_product` with `elapsed_ms` |
| Category → PDP | Category grid/CTA click fires `category_to_pdp` when path starts with `/categories/` |
| Zero-result search | `/products?q=` and `/categories/{slug}?q=` fire `search`; empty result also fires `zero_result_search` |
| PDP conversion | Existing `view_item` / `begin_checkout` / `purchase` retained; quote path uses lead events; checkout events carry last `pdp_mode` |
| Organic + index errors | Search-engine referrer fires `organic_landing`; 404 fires `page_not_found` + `index_error` |

### E0 §9 events

| Event | Status |
|-------|--------|
| `view_item` | Exists; now includes `pdp_mode` + `variant_id`; fires once per product slug |
| Variant/plan select | `select_item` on later variant change; Mode C also fires `select_plan` |
| `begin_checkout` | Exists; now attributed with stored `pdp_mode` / `variant_id` |
| `purchase` | Exists; same attribution; **not** fired on quote submit |
| `quote_cta_click` + `generate_lead` | Fired on PDP primary/secondary/sticky quote-contact CTAs |
| Quote form submit | `quote_form_submit` + `generate_lead` (`lead_source=quote_form`) after successful `/api/quote` |
| Mode C plan select | `select_plan` |
| Conversion by `pdp_mode` | `pdp_mode` stored in session and attached to checkout/purchase |

PII keys (`email`, `phone`, `fullName`, company/job fields) are stripped from custom payloads.

---

## 4. Architecture and changed files

Reuse: existing GA4/GTM `dataLayer` + `gtag` helpers in `analytics.ts`. No new analytics vendor. No Core checkout change.

**F1**

- `web/src/storefront/lib/analytics.ts`
- `web/src/storefront/components/seo/MeasurementBeacon.tsx`
- `web/src/storefront/components/seo/IndexErrorTracker.tsx`
- `web/src/app/(storefront)/layout.tsx`
- `web/src/app/(storefront)/not-found.tsx`
- `web/src/app/not-found.tsx`

**F2**

- `web/src/storefront/components/pdp/PdpView.tsx`

**F3**

- `web/src/storefront/components/shop/ShopCatalog.tsx`
- `web/src/storefront/components/shop/ShopProductCard.tsx`
- `web/src/storefront/components/quote/QuoteRequestLanding.tsx`
- `web/scripts/phase-f-exit.ts`

**Not changed**

- `web/src/lib/variant-checkout.ts`
- `web/src/app/api/checkout/route.ts`
- `web/src/server/checkout.ts`
- Prisma schema / migrations
- Product URLs, categories, canonical, sitemap, robots
- PDP CTA labels / mode resolver / JSON-LD availability

---

## 5. Database / schema impact

**None.** No migration prepared. No production DB write, seed, or backfill.

---

## 6. Tests and exit results

Run from `web/`:

| Command | Result |
|---------|--------|
| `npx tsx scripts/phase-f-exit.ts` | **PASS** |
| `npx tsx scripts/phase-e1-exit.ts` | **PASS** |
| `npx tsx scripts/phase-e2-exit.ts` | **PASS** |
| `npx tsx scripts/phase-e3-exit.ts` | **PASS** |
| `npx tsx scripts/phase-e4-exit.ts` | **PASS** |
| `npx tsx scripts/phase-e5a-exit.ts` | **PASS** |
| `npx tsx scripts/phase-a-hygiene-exit.ts` | **PASS** |
| `npx tsx scripts/phase-b-nav-exit.ts` | **PASS** |
| `npx tsx scripts/phase-c1-exit.ts` | **PASS** |
| `npx tsx scripts/phase-d1-exit.ts` | **OK** |
| `npx tsx scripts/phase-d1-fh-exit.ts` | **PASS** |
| `npx eslint` on Phase F files | **PASS** (exit 0) |
| `npx tsc --noEmit -p tsconfig.json` | **PASS** (exit 0) |
| `npm run build` | **PASS** (pre-existing lint warnings only) |

Local production server `http://127.0.0.1:3121` (Phase F build):

| Check | Result |
|-------|--------|
| Home renders | PASS |
| Session clock `keyon_session_started_at` | PASS |
| `/products?q=zzzznotfound999` empty state | PASS; dataLayer `search` + `zero_result_search` |
| Storefront PDP 404 `/products/windows-11-pro` (empty local catalog) | PASS; `page_not_found` + `index_error` |
| Unmatched URL `/this-page-does-not-exist-phase-f` | PASS after root `not-found.tsx`; same index-error events |
| Quote landing 200 | PASS; form submit **not** executed (would write quote data) |

Local `/api/health` returned **503 degraded** on this workstation; local catalog remained empty. That is an environment limitation, not a production health result. Production health after E5-B remained healthy.

---

## 7. E1–E5 regression

E1–E5-A exits PASS after Phase F. PDP mode/CTA/JSON-LD/Core freeze assertions unchanged. Phase F only added client measurement.

Production was **not** used as Phase F evidence. Live E1–E4 behavior remains the E5-B pin `e31729c`.

---

## 8. Remaining issues and limitations

Carried from E5-B / E5-A (not claimed resolved):

1. Office canonical `/products/office-2024-home` → `/products/office-home-2024` **404**. Separate follow-up.
2. Mode B remains synthetic (`QUOTE_REQUIRED_COUNT=0` on prod).
3. Quote form still does not bind `variant`.
4. External Rich Results / Schema.org validators not completed.

Phase F limitations:

1. Local catalog empty — live PDP `view_item` / quote CTA / category→PDP click could not be exercised against real SKUs on localhost.
2. GA4/GTM custom-event reporting depends on existing container/config; this work pushes `dataLayer`/`gtag` events only. No GA admin change.
3. Quote→purchase cross-session attribution is not implemented (E0 risk; out of current storefront session model).
4. Search event may re-fire if filtered result count changes for the same query.
5. `add_to_cart` not applicable (no cart).

---

## 9. Migration requirements

**None.**

---

## 10. Deployment readiness

| Gate | Result |
|------|--------|
| Approved Phase F scope implemented | YES |
| Tests / lint / tsc / build | PASS |
| Migration | NO |
| Production DB write | NO |
| Phase F deployed | **NO** |
| Production runtime SHA | `e31729c1e8b7094f90e86e2bec31861b95fcbbbe` |

**Recommendation:** Phase F is ready for a **separate** Owner deploy authorization. Do not deploy from this report. Production must stay on the E5-B SHA until that authorization.

When later authorized, use a **no-migrate** procedure targeting the then-approved Phase F SHA. Do **not** use stock `redeploy.sh` (`prisma migrate deploy` + `reset --hard origin/main`).

---

## 11. Constraint confirmation

| Constraint | Result |
|------------|--------|
| Invent new Phase F product scope | NO |
| Checkout Core redesign | NO |
| URL / category / SEO behavior change | NO (404 page for unmatched URLs now reuses the existing Vietnamese storefront 404) |
| Production migration / DB write / seed | NO |
| Phase F production deploy | **NO** |

# KEYON — Final Completion Report

**Verdict:** `FINAL_COMPLETION_CANDIDATE_READY_NOT_DEPLOYED`  
**Date (UTC):** 2026-12-18  
**Production SHA (must remain):** `e31729c1e8b7094f90e86e2bec31861b95fcbbbe`  
**Phase F runtime (not deployed):** `6f0d70db7ad926e435f7990ddee96dab2bb2801d`  
**Repository baseline at program start:** `8ae9e2a7a6dd5190f4c08ba5f4ec74f021413c96`  
**Implementation commit:** `c1535f132a9d06149014bcd3aa1a6f9e5a532c89`  
**SHA documentation commit:** `b268d3917b332bde1bcc221a7e42d8ea4ef51796`  
**Final candidate SHA:** repository `HEAD` after the final documentation commit is pushed. The exact value is stated in the Owner reply.
**Deploy authorization:** none. This verdict is ready for a separate deployment decision only.

Phase F, the Office canonical correction, quote variant binding, and every other change in this program are **not deployed**.

---

## A. Executive summary

This program completed Phase F measurement QA, Office canonical remediation, quote-form variant binding, A–F regression, and local visual QA without touching production runtime, production database, or GA4/GTM configuration.

| Item | Result |
|------|--------|
| Production pin | `e31729c1e8b7094f90e86e2bec31861b95fcbbbe` healthy at `2026-12-18T16:32:57.144Z` |
| Local catalog at start | empty |
| Staging catalog | not available |
| QA catalog used | local synthetic fixture modeled on the C0 production catalog structure |
| Real-catalog event QA | **not claimed** — Phase F is not on production, and local/staging had no live catalog copy |
| GA4/GTM receipt | **NOT VERIFIED** |
| Office canonical P1 | fixed in application code; production still serves the stale canonical until a future deploy |
| Quote variant binding | implemented without schema migration |
| A–F exits, TypeScript, production build | PASS |
| Checkout Core | unchanged |

Remaining blockers before a production deploy decision:

1. GA4/GTM actual event delivery is not verified.
2. `purchase` was not completed end-to-end; local QA stopped at checkout.
3. Production Office canonical and the alias 404 remain until an authorized deploy.
4. Persisted `canonicalUrl` on production `office-2024-home` remains the stale alias. Code now ignores a canonical that points at a different product path. A later authorized data correction is still recommended.

---

## B. Phase F

Scope recovered from `KEYON_IA_BASELINE_v1.md` Phase F and E0 Owner Decision Package §9. No dashboard, vendor, quote backend, checkout system, schema, or new event taxonomy was added.

### B1. Implementation already on main, plus QA fixes

F1/F2/F3 were already implemented at `6f0d70d` and documented in `KEYON_PHASE_F_IMPLEMENTATION_REPORT.md`. This program found and fixed measurement defects inside that scope:

| Defect | Fix |
|--------|-----|
| `view_item` could double-fire on React remount | `claimViewItem()` 2.5s window |
| Search re-fired when result count changed | fire once per query term |
| 404 tracker could double-fire on remount | `claimPageNotFound()` |
| `begin_checkout` fired twice on checkout remount/rerender | session dedupe by order id |
| Quote submit now also carries `variant_id` when the form bound a variant | additive parameter on existing lead events |

Checkout Core files were not modified: `web/src/lib/variant-checkout.ts`, `web/src/app/api/checkout/route.ts`, `web/src/server/checkout.ts`.

### B2. Catalog evidence

**Real catalog evidence (read-only production):**

- Production PDP HTML and SEO were inspected. Phase F scripts are not on production, so production browsing is **not** Phase F event evidence.
- Golden SKU canonical check on production: only `office-2024-home` is wrong. `windows-11-pro`, `windows-11-home`, `microsoft-365-personal`, `cloud-server`, `windows-server-2025-standard`, `vps-windows`, and `dedicated-server` already emit matching canonical and `og:url`.

**Synthetic fixture QA (local only):**

Local DB product count was 0. Rehearsal databases were empty or unreachable. No staging environment was found. A local fixture was loaded with `web/scripts/qa-local-catalog-fixture.ts` from C0 structure:

| Slug | Role in QA | Fixture note |
|------|------------|--------------|
| `windows-11-pro` | Mode A | MANUAL in fixture so checkout can be created without license keys; production C0 records INSTANT |
| `windows-11-home` | Mode A variant change | two variants, matching C0 |
| `office-2024-home` | canonical P1 reproduction | stored stale canonical `https://keyon.vn/products/office-home-2024` |
| `microsoft-365-personal` | Mode C managed | MANAGED_SUBSCRIPTION |
| `cloud-server` | Mode C infrastructure | 3 of 16 C0 plans |

No production secrets, customer records, or license keys were copied. Fixture writes were local-only.

### B3. Event coverage (fixture browser QA, `dataLayer`)

Local analytics IDs were blanked during the isolated browser event QA so those synthetic events were not sent to the production GA4 property. Evidence for that pass is `dataLayer`, not GA4 receipt. Local CMS analytics settings were restored afterward. A later localhost smoke of Office PDP loaded the restored GA4 tag. That later smoke is not treated as isolated analytics QA, and GA4 receipt remains unverified.

| Action | Observed |
|--------|----------|
| Open Mode A PDP | `view_item` once, `pdp_mode=CONSUMER`, `variant_id` present |
| First PDP in session | `time_to_product` once |
| Change Windows 11 Home variant | one `select_item`, no second `view_item` |
| Open M365 Personal | `view_item`, `pdp_mode=SUBSCRIPTION_INFRA` |
| Change VPS plan | `select_item` + `select_plan` |
| Quote CTA | `quote_cta_click` + `generate_lead` (`lead_source=quote_cta`) |
| Failed quote validation | no `quote_form_submit`, no `generate_lead`, no `purchase` |
| Successful quote submit | `quote_form_submit` + `generate_lead` (`lead_source=quote_form`), no `purchase` |
| Search `Windows` | `search`, `result_count=2` |
| Search with no hits | `search` + `zero_result_search` |
| Category card click | `category_to_pdp` then PDP `view_item` |
| Checkout after Mode A PDP | `begin_checkout` once, with stored `pdp_mode` and `variant_id` |
| Storefront 404 | `page_not_found` + `index_error` |
| Root unmatched 404 | `page_not_found` + `index_error` |
| Successful purchase | **not executed** — checkout page reached; payment was not completed |

PII check: observed payloads contained product/variant/mode/search fields. Email, phone, and personal names were not present in `dataLayer` events. Helper sanitizer still strips those keys.

Organic landing: helper tests passed (`google` referrer accepted, internal referrer rejected). Browser referrer spoofing was not available, so organic landing was not re-proven in the browser.

---

## C. GA4 / GTM

Inspected without recording measurement IDs or credentials.

| Check | Finding |
|-------|---------|
| Loader | `AnalyticsScripts` prefers GTM when a container ID is set; otherwise loads GA4 `gtag` |
| Initialization order | tags are server-rendered in root `<head>`; client helpers push to `window.dataLayer` and call `gtag` when present |
| Production public HTML | GA4 `gtag` present; GTM container not present |
| Consent layer | none in storefront source or production homepage HTML |
| Custom mapping | application pushes GA4 event names directly; no separate GTM trigger map in repo |
| Environment split | local CMS currently holds the same GA4 property as production; local QA blanked IDs and did not send test events |
| GA4 Admin / GTM config | not changed |

**Actual delivery: NOT VERIFIED.**

No GA4 DebugView, Tag Assistant, or authorized non-production analytics property was available. Synthetic events were not sent to the production property.

Outstanding access checklist:

1. Authorized GA4 DebugView or a dedicated test stream/property.
2. Confirmation whether production should remain GA4-direct or move behind GTM.
3. If GTM is introduced later, custom-event triggers for Phase F names.
4. Consent decision, if a consent layer is required before tags fire.
5. Access to inspect event parameters in GA4 without using the live customer property for synthetic tests.

---

## D. SEO — Office canonical P1

### Root cause

Persisted product data, not fallback invention.

Production read-only diagnosis and public HTML:

- Live URL: `/products/office-2024-home` returns 200
- Stored/rendered canonical: `https://keyon.vn/products/office-home-2024`
- `og:url`: same stale alias
- Alias URL currently returns 404
- JSON-LD Offer URL already used the live slug
- Sitemap already listed the live slug and did not list the alias

Application metadata previously trusted `product.canonicalUrl` verbatim.

### Fix implemented

- `resolveProductCanonicalUrl()` ignores a stored canonical whose path is a different `/products/{slug}`.
- PDP metadata and `og:url` use the resolved canonical.
- JSON-LD URL remains the live product path.
- Sitemap continues to emit active product slugs.
- Permanent redirect: `/products/office-home-2024` → `/products/office-2024-home`. Live slug is not a redirect source, so there is no loop. Alias product does not exist, so the redirect does not hide an active PDP.

Local candidate evidence on the rebuilt production server `http://localhost:3132`:

- Office PDP status 200
- canonical, `og:url`, and JSON-LD URL all resolve to `http://localhost:3000/products/office-2024-home` (`APP_URL`)
- alias HTML does not contain `office-home-2024`
- alias returns 308 to `/products/office-2024-home`
- sitemap contains the live slug and not the alias
- browser `dataLayer` recorded one `view_item` with `pdp_mode=CONSUMER` and `variant_id`

Production still serves the stale canonical and `og:url` `https://keyon.vn/products/office-home-2024`, and the alias still returns 404. JSON-LD on production already uses the live slug.

Product slug and category taxonomy were not changed.

### Other golden SKUs

Production HTML check found no equivalent canonical/`og:url` mismatch on the other inspected golden SKUs listed in §B2.

### Future production data correction (not executed)

After a future authorized deploy, the application fix is sufficient for emitted tags. A separate authorized data correction is still recommended:

```sql
-- DO NOT RUN without explicit production data authorization
UPDATE "Product"
SET "canonicalUrl" = 'https://keyon.vn/products/office-2024-home'
WHERE slug = 'office-2024-home'
  AND "canonicalUrl" = 'https://keyon.vn/products/office-home-2024';
```

No production SQL, backfill, or admin write was performed.

---

## E. Quote form — variant context

Quote URLs already carried `product` and `variant`. The form previously bound only the product slug.

Implemented:

- Quote page reads `product` and `variant`.
- Server loads active catalog rows and binds a variant only when it belongs to that product.
- Form displays selected product and plan.
- Submission may include `variantId`; API re-validates against the database and stores catalog names in existing JSON `interestedProducts`.
- Invalid, missing, or cross-product variants are rejected on POST.
- Legacy requests without variant remain valid.
- No Checkout Core change. No new quote backend. No schema migration.

Local API evidence:

| Case | Result |
|------|--------|
| Valid product + valid variant | 200; stored catalog product and variant names |
| Product + missing variant | 200; stored without variant |
| Invalid variant | 400 |
| Variant of another product | 400 |
| Variant with missing product | 400 |
| Legacy payload without variant | 200 |

Browser and HTML evidence on the rebuilt local candidate:

- `/contact/quote?product=cloud-server&variant=…` showed “Sản phẩm đã chọn: VPS Linux” and “Gói đã chọn: VPS Linux Basic · 1 tháng”
- product without variant bound the product only
- a Microsoft 365 variant on the VPS quote URL kept VPS Linux, did not bind the foreign plan, and showed the mismatch notice
- unknown product and legacy `/contact/quote` did not prefill

---

## F. Regression

Commands run from `web/` against the final code candidate:

```text
npx tsx scripts/phase-a-hygiene-exit.ts
npx tsx scripts/phase-b-nav-exit.ts
npx tsx scripts/phase-c1-exit.ts
npx tsx scripts/phase-d1-exit.ts
npx tsx scripts/phase-d1-fh-exit.ts
npx tsx scripts/phase-e1-exit.ts
npx tsx scripts/phase-e2-exit.ts
npx tsx scripts/phase-e3-exit.ts
npx tsx scripts/phase-e4-exit.ts
npx tsx scripts/phase-e5a-exit.ts
npx tsx scripts/phase-f-exit.ts
npx tsx scripts/final-completion-exit.ts
npx tsc --noEmit --pretty false
npx eslint <changed files>
npm run build
npm run test:license-pool
npm run test:inventory
npm run test:payment-window
```

| Gate | Result |
|------|--------|
| Phase A hygiene | PASS |
| Phase B nav | PASS |
| Phase C1 | PASS |
| Phase D1 | PASS |
| Phase D1-FH | PASS |
| Phase E1 | PASS |
| Phase E2 | PASS |
| Phase E3 | PASS |
| Phase E4 | PASS |
| Phase E5-A | PASS |
| Phase F | PASS |
| Final completion exit | PASS |
| TypeScript | PASS |
| ESLint on changed files | PASS, zero warnings |
| Production build | PASS |
| License Pool E1–E9 | PASS |
| Inventory Read Model I1–I6 | PASS after local Instant fixtures existed |
| Payment window | PASS |

Build still prints pre-existing warnings in untouched files. Changed files had zero ESLint warnings.

Critical boundaries:

- Checkout Core unchanged
- Managed M365 checkout POST returned 400 and created no order
- Mode A/B/C resolvers unchanged
- Sticky CTA remained aligned with primary CTA on inspected PDPs
- JSON-LD availability rules unchanged
- InventoryReadModel behavior unchanged
- No fake ratings introduced
- Product URLs and category hierarchy unchanged
- Production robots and sitemap remain the currently deployed E5-B output
- Quote variant binding does not create checkout behavior

---

## G. Desktop / mobile QA

Environment: local fixture catalog. Not real-catalog QA.

Viewports: 1440 desktop, 768 tablet, 390×844 mobile.

Inspected:

- Homepage
- Product listing `/products`
- Category listing `/categories/windows` and `/categories/office`
- Mode A PDP `/products/windows-11-pro` and `/products/windows-11-home`
- Mode C PDP `/products/microsoft-365-personal` and `/products/cloud-server`
- Quote landing with product and variant
- Search with results and zero results
- Storefront 404 and root unmatched 404

Findings:

- Listing, category, PDP, quote binding, sticky CTA, variant selector, and plan selector rendered on the fixture catalog.
- Mobile VPS plan board remained horizontally scrollable with sticky CTA.
- Keyboard Tab moved focus to the logo link with a visible outline.
- Local `/api/health` returned degraded/503; production health remained healthy. This is a local environment limitation.
- Final local smoke used the rebuilt candidate on port 3132. Storefront and root unmatched routes returned 404.
- `next start` on `127.0.0.1` rejects checkout POST because production CSRF allowlist does not include that host. Checkout attribution was verified on `next dev`.
- Console capture was limited; no blocking UI error was observed on the inspected flows.
- Screenshots retained locally: homepage 1440, listing 1440, M365 768, VPS 390, quote 390.

---

## H. Database impact

| Item | Result |
|------|--------|
| Schema change | none |
| Migration | none |
| Production DB writes | none |
| Local fixture writes | yes, local `keyon` database only |
| Local quote/checkout QA rows | yes, local only, using fixture emails |
| Outstanding production data correction | recommended later for `office-2024-home.canonicalUrl`; not executed |

Quote variant context is stored in existing JSON `interestedProducts`. No additive migration is required for current runtime.

---

## I. Issues register

| ID | Issue | Class | Status |
|----|-------|-------|--------|
| I1 | Office canonical and `og:url` point at 404 alias | P1 | Fixed in candidate; still live on production until deploy |
| I2 | Quote form ignored `variant` | P1 | Fixed in candidate |
| I3 | `view_item` / search / 404 / `begin_checkout` duplicate risk | P2 | Fixed in candidate |
| I4 | GA4/GTM receipt unverified | P1 | Blocked on access; not fabricated |
| I11 | Later localhost smoke ran after local GA4 settings were restored | P2 | Accepted; isolated event QA had blanked the IDs |
| I5 | Purchase event not completed in this QA | P2 | Deferred; payment not executed |
| I6 | Organic landing not browser-simulated | P2 | Deferred; helper tests passed |
| I7 | No real local/staging catalog | P2 | Accepted for this program; fixture QA labeled |
| I8 | Production stored Office canonical remains stale | P2 | Deferred data correction; code no longer emits the alias |
| I9 | Local health degraded | P2 | Accepted environment limitation |
| I10 | Production remains on E5-B without Phase F | — | Accepted by this program's safety gate |

No new P0 was introduced.

---

## J. Deployment readiness

**Implementation commit:** `c1535f132a9d06149014bcd3aa1a6f9e5a532c89`  
**SHA documentation commit:** `b268d3917b332bde1bcc221a7e42d8ea4ef51796`  
**Final candidate SHA:** repository `HEAD` after push. The exact value is stated in the Owner reply.
**Rollback SHA if later deployed:** `e31729c1e8b7094f90e86e2bec31861b95fcbbbe`  
**Migration:** none  
**Phase F is NOT deployed.**

Changed files:

- `web/next.config.ts`
- `web/scripts/phase-e3-exit.ts`
- `web/scripts/phase-f-exit.ts`
- `web/scripts/final-completion-exit.ts`
- `web/scripts/qa-local-catalog-fixture.ts`
- `web/src/app/(storefront)/contact/quote/page.tsx`
- `web/src/app/(storefront)/products/[slug]/page.tsx`
- `web/src/app/admin/quote-requests/quote-request-workspace.tsx`
- `web/src/app/api/quote/route.ts`
- `web/src/lib/quote.ts`
- `web/src/lib/quote-variant.ts`
- `web/src/server/admin/quote-request-detail.ts`
- `web/src/server/admin/quote-requests-query.ts`
- `web/src/server/quote/interests.ts`
- `web/src/server/quote/tracking.ts`
- `web/src/server/seo/product-canonical.ts`
- `web/src/storefront/components/checkout/CheckoutView.tsx`
- `web/src/storefront/components/pdp/PdpView.tsx`
- `web/src/storefront/components/quote/QuoteRequestLanding.tsx`
- `web/src/storefront/components/seo/IndexErrorTracker.tsx`
- `web/src/storefront/components/shop/ShopCatalog.tsx`
- `web/src/storefront/lib/analytics.ts`
- `docs/website-audit/KEYON_FINAL_COMPLETION_REPORT.md`

Release procedure, only after a separate deploy authorization:

1. Confirm production is still `e31729c1e8b7094f90e86e2bec31861b95fcbbbe`.
2. Deploy the authorized candidate SHA. Do not use this report as deploy authorization.
3. No migration.
4. Smoke `/api/health`.
5. Smoke `/products/office-2024-home` canonical, `og:url`, JSON-LD URL.
6. Confirm `/products/office-home-2024` permanently redirects to the live slug.
7. Smoke quote URL with product and variant.
8. Confirm M365 PDP still has no checkout CTA.
9. Confirm sitemap still lists live product slugs.
10. Do not change GA4/GTM as part of this release unless separately authorized.

**Phase F is NOT deployed. Production remains pinned to E5-B.**

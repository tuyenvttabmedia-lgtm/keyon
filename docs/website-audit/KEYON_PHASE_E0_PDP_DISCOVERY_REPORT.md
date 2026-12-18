# KEYON — Phase E0 PDP Discovery & Audit Report

**Final verdict:** `E0_COMPLETE_READY_FOR_OWNER_REVIEW`  
**Mode:** READ-ONLY — no code / DB / migrate / seed / deploy / catalog edits  
**Date (UTC):** 2026-12-18  
**IA reference:** `docs/website-audit/KEYON_IA_BASELINE_v1.md` §4.3  
**Production pin at audit:** `8338716` (post D1-FH; PDP code unchanged by FH)

---

## 1. Current PDP architecture

### Entry

| Piece | Path / symbol |
|-------|---------------|
| Route | `web/src/app/(storefront)/products/[slug]/page.tsx` |
| Rendering | `dynamic = "force-dynamic"` — always server-load product + active variants |
| UI | Single `PdpView` (`web/src/storefront/components/pdp/PdpView.tsx`) |
| Types | `web/src/storefront/components/pdp/types.ts` |
| Helpers | `pdp-utils.ts`, `offering-profile.ts`, `variant-checkout.ts`, `related-products.ts`, `social-proof.ts`, `customer-labels.ts` |

### Data flow (high level)

```
Prisma Product (+ Brand, active ProductVariant[])
  → map variants (price, canBuy, quoteRequired, license/plan fields)
  → parse CMS JSON (gallery, features, specs, faqs, usageGuideHtml, relatedProductIds)
  → offeringProfile = parseOfferingProfile(product.offeringProfile)  // null → SOFTWARE
  → PdpProductData → <PdpView />
  → JSON-LD: Product+Offer, BreadcrumbList, optional FAQPage
  → checkout: POST /api/checkout → /checkout/[orderId]
```

### Layout switching (today)

| Condition | Layout behavior |
|-----------|-----------------|
| `offeringProfile === "INFRASTRUCTURE"` | `planLayout`: no side gallery grid; plan board / infra story; default variant prefers Standard + `1_MONTH` |
| `offeringProfile === "SOFTWARE"` | Gallery + purchase column; FeatureBar; SoftwareProductStory; license warning block |
| `SERVICE` / `OTHER` / fallback | Gallery + FeatureBar + TabsSection (not full software story) |

**There is one PDP system (`PdpView`), not three separate templates.** Variant presentation is driven mainly by `offeringProfile` + per-variant `salesMotion` / fulfillment — not by an explicit “Consumer | Business | Subscription&Infrastructure” enum matching IA §4.3 names.

---

## 2. Inventory of routes and product variants

| Item | Evidence |
|------|----------|
| URL pattern | `/products/[slug]` only (no alternate PDP routes) |
| Inactive / missing | `notFound()` |
| Variant query | `?variant=<id>` selects SKU |
| Sitemap | Active products included (`web/src/app/sitemap.ts`) |
| Catalog size (from Phase C/D evidence) | ~16 active SKUs in production (not re-mutated in E0) |
| Sample live PDPs verified HTTP 200 | `/products/windows-11-pro`, `/products/cloud-server`, `/products/acronis-cyber-protect-cloud` |

Representative mapping (conceptual — not a new DB query in E0):

| IA-ish role | Likely SKUs | Code levers |
|-------------|-------------|-------------|
| Consumer software | Windows, Office, antivirus, Adobe… | `SOFTWARE` + `SELF_SERVE` + INSTANT/MANUAL |
| Business / quote | Volume-ish or quote SKUs if configured | `salesMotion=QUOTE_REQUIRED` → quote CTA; checkout only if MANUAL |
| Subscription & infra | VPS / dedicated / cloud-server | `INFRASTRUCTURE` + `licenseModel` often SUBSCRIPTION + `planSpecs` |

---

## 3. Component and data model mapping

### Product (persisted)

Key fields (`prisma` `Product`): `brandId`, `name`, `slug`, `description`, `shortDescription`, `categoryKey`, `offeringProfile`, `badgeLabel`, `galleryUrls`, `features`, `specs`, `faqs`, `usageGuideHtml`, SEO fields, `relatedProductIds`, `platforms`, license defaults, `active`.

### Variant (persisted)

Key fields (`ProductVariant`): `sku`, `name`, `licenseModel`, `fulfillmentStrategy`, `deliverableType`, `salesMotion`, `slaPromise`, `priceVnd`, `compareAtPriceVnd`, merchandising (`licenseChannel`, `licenseTerm`, `seatsLabel`, `regionCode`, `activationMethod`), `planSpecs` / `planSummary` / `planFit`, `active`.

### Checkout gates (`variant-checkout.ts`)

- `SELF_SERVE` → buy if INSTANT / MANUAL / SEMI_AUTOMATED  
- `QUOTE_REQUIRED` → buy only if MANUAL; always show quote CTA  
- `MANAGED_SUBSCRIPTION` → **never** self-checkout  

### Analytics

- `trackViewItem` in `PdpView` via `storefront/lib/analytics.ts` (GTM/gtag no-op if absent).  
- No evidence of invented purchase events in this audit scope.

### Social proof

- `SOCIAL_PROOF_SYNTHETIC = false` — rating / reviews / sold **null** unless real data path exists. JSON-LD Product builder intentionally omits AggregateRating.

---

## 4. Consumer / Business / Subscription comparison

Aligned to IA §4.3 expectations vs **current code capability**.

| Need (IA) | Consumer | Business | Subscription & Infrastructure |
|-----------|----------|----------|-------------------------------|
| Clear identity | SOFTWARE story + gallery | Same shell; depends on copy / brand | Infra story + plan cards |
| Price / term | Variant price + `licenseTerm` | Same; quantity on buy path | Plan board + term defaults (e.g. 1_MONTH) |
| Features / limits | `features` + specs + license facts | Same fields; no dedicated “volume discount” UI | `planSpecs` / `planFit` / `planSummary` |
| Platform | `platforms` + system specs | Same | Often infra-oriented specs |
| Delivery / activation | deliverable + fulfillment labels | Same | Account / portal deliverables typical |
| Primary CTA | Buy → `/api/checkout` when `canBuy` | Quote when `quoteRequired`; Business hub/quote elsewhere | Buy or blocked if MANAGED_SUBSCRIPTION |
| Trust / support | Sticky bar, policies via site chrome | Quote/contact flows | Provisioning expectations via copy fields |
| Risk of invented claims | Medium if CMS copy overreaches | **High** if UI promises volume/SLA without data | Medium if renewal auto-billing implied |

**Gap vs IA:** “Business Product” is **not** a first-class presentation profile. Business behavior is mostly `salesMotion` + external Business landings (`/business/*`), not a dedicated PDP variant switch. “Subscription” spans SOFTWARE subscriptions (M365) and INFRASTRUCTURE rental — IA groups them; code splits SOFTWARE vs INFRASTRUCTURE layouts.

---

## 5. UX issues (classified)

### P0

| ID | Issue | Notes |
|----|-------|-------|
| E0-P0-1 | IA three variants ≠ explicit PDP modes | Risk of inconsistent Business/Subscription UX if Phase E assumes templates already exist |
| E0-P0-2 | `SERVICE` / `OTHER` get thinner story than SOFTWARE | Possible incomplete merchandising for service-priced SKUs if introduced |
| E0-P0-3 | Business presentation missing as a branch | Only SOFTWARE / INFRASTRUCTURE strong layouts; B2B uses same shell + soft quote |
| E0-P0-4 | `quoteRequired` mapped in loader but **unused in `PdpView`** | UI keys off `canBuy` only — lead-only vs priced-manual quote not distinguished |
| E0-P0-5 | `MANAGED_SUBSCRIPTION` (e.g. M365 Personal per C0) | `canBuy=false`; sticky hidden; easy to read as “unavailable” rather than quote/manage path |

### P1

| ID | Issue | Notes |
|----|-------|-------|
| E0-P1-1 | Business quantity / volume context on PDP weak | Volume story lives on `/business/volume-licensing`, not PDP |
| E0-P1-2 | Quote vs Buy coexistence UX needs audit per live SKU | Depends on per-variant flags — Owner should pick sample SKUs |
| E0-P1-3 | Reviews tab may be empty/noisy while social proof off | Tab still exists in type union; verify empty states |
| E0-P1-4 | Gallery empty → fallback art path | `types.ts` notes empty → demo art; confirm go-live voice / media |
| E0-P1-5 | Related products heuristic may cross categories | Ranked pools; curated IDs preferred |
| E0-P1-6 | Sticky mobile buy bar + long infra pages | Layout complexity; needs mobile QA in E1 |
| E0-P1-7 | `StickyBar` returns null when `!canBuy` | Quote-only SKUs lack sticky quote CTA on mobile |
| E0-P1-8 | JSON-LD Offer `OutOfStock` when `!canBuy` | Quote/managed SKUs may signal OutOfStock despite sellable via tư vấn |
| E0-P1-9 | Orphan `products/[slug]/buy-button.tsx` | No imports; checkout lives in `PdpView` — cleanup candidate |

### P2

| ID | Issue | Notes |
|----|-------|-------|
| E0-P2-1 | Naming: IA “Consumer/Business/Subscription&Infrastructure” vs code SOFTWARE/INFRASTRUCTURE/SERVICE/OTHER | Mapping doc needed before build |
| E0-P2-2 | `cloud-server` display name = VPS Linux (IA) | Content/display hygiene; URL kept |
| E0-P2-3 | Analytics coverage beyond view_item | Add-to-cart / begin_checkout may live outside PDP |
| E0-P2-4 | FAQ / specs content density uneven across SKUs | Data quality, not template |

---

## 6. SEO and structured data

| Topic | Finding |
|-------|---------|
| Metadata | Per-product `seoTitle` / `seoDescription` / OG / canonical with global fallback (`resolveWithGlobalFallback`) |
| Canonical | Product `canonicalUrl` or SEO default; live sample Windows-11-Pro self-canonical |
| Product JSON-LD | `buildProductJsonLd` — Product + Offer (price VND, availability); **no fake AggregateRating** |
| BreadcrumbList | Built in product page (with FAQPage when FAQs exist) |
| Sitemap | Active product URLs included |
| Indexing | Active products only; inactive → notFound |
| Duplicate risk | Single route pattern reduces duplicates; watch `?variant=` (usually non-canonical params) |

**Do not invent** price/stock/rating in Phase E — code already leans honest; keep that constraint.

---

## 7. Mobile / desktop (code + spot check)

| Topic | Finding |
|-------|---------|
| Desktop | Two-column gallery + purchase for software; full-width plan layout for infra |
| Mobile | `pb-28` for sticky bar; accordion site footer separate from PDP |
| Responsive | Grid `lg:grid-cols-2`; related `grid-cols-2` → `lg:grid-cols-4` |
| Live spot | Post-FH homepage mobile OK; PDP-specific visual QA deferred to E1 with device matrix |

---

## 8. Checkout and fulfillment dependencies

| Dependency | Role |
|------------|------|
| `POST /api/checkout` | Creates order from selected variant + qty + email |
| Instant License Pool | `fulfillmentStrategy=INSTANT` |
| Manual / semi | Inbox / ops fulfillment |
| `MANAGED_SUBSCRIPTION` | Blocks self-serve checkout |
| Quote | `salesMotion=QUOTE_REQUIRED` → `/contact/quote` path (CTA); MANUAL may still allow paid service SKU |
| Core Stable | Order / Payment / Pool / Inventory — **do not redesign** in Phase E (Outer UI + merchandising only) |

Phase E must not change Core Stable payment/pool rules; presentation and CTA clarity only unless Owner opens a separate Core ADR.

---

## 9. Data gaps and unsupported claims

| Gap | Risk if Phase E overclaims |
|-----|----------------------------|
| Missing Audience Personal/Business/Both as first-class filter field | Inventing audience badges |
| Uneven `licenseTerm` / seats / activation fill | Inventing term/delivery |
| `slaPromise` optional | Showing SLA without ops reality |
| Thin related / FAQ / guide HTML | Empty states vs fake content |
| No real AggregateRating source | Re-enabling synthetic social proof |
| Subscription auto-renew | Business subscriptions landing already says manual renew — PDP must not contradict |

---

## 10. Proposed implementation batches (Phase E — not authorized yet)

| Batch | Scope | Exit idea |
|-------|-------|-----------|
| **E1** | Variant mapping doc: IA 3 modes ↔ `offeringProfile` + `salesMotion` + `licenseModel`; empty-state / CTA matrix; no Core changes | Owner sign-off on mapping |
| **E2** | Consumer SOFTWARE polish: identity, price/term, features, delivery, buy CTA, trust — token typography/effects | Exit script + 2–3 live SKUs |
| **E3** | Business presentation: quote-first patterns, quantity context **without** invented discounts/SLA; deep-link Business hubs | Exit + quote path checks |
| **E4** | Subscription & Infrastructure: plan board clarity, term/renewal honesty, provisioning expectations, distinction from `/services/*` | Exit + infra SKUs |
| **E5** | SEO/JSON-LD hardening + mobile sticky QA + analytics events review | SEO checklist + device QA |

Batches may merge after Owner review; order preserves Core Stable.

---

## 11. Test plan and exit criteria (proposed)

1. Mapping table approved (IA ↔ code).  
2. One golden SKU per mode (Consumer / Business-quote / Infra) — HTTP 200, correct CTA.  
3. No synthetic rating/sold/review.  
4. JSON-LD Product/Offer price matches visible price; BreadcrumbList present.  
5. Canonical self; product in sitemap iff active.  
6. Checkout still blocked for MANAGED_SUBSCRIPTION.  
7. Quote CTA only when `salesMotion` requires it.  
8. No Core Pool/Payment/Order redesign.  
9. Typography/effects tokens respected.  
10. Go-live copy voice (no demo/fake metrics).  
11. Desktop + mobile sticky bar no overflow.  
12. Regression: shop listing, categories, Phase A–D URLs.

---

## 12. Explicit Owner decisions needed

| ID | Decision |
|----|----------|
| **E0-OD1** | Confirm mapping: Consumer≈SOFTWARE+SELF_SERVE; Business≈QUOTE_REQUIRED (and/or audience flag); Subscription&Infra≈INFRASTRUCTURE (+ SOFTWARE subscription?) |
| **E0-OD2** | Should SOFTWARE subscriptions (e.g. M365) use Consumer shell or a hybrid “Subscription” presentation? |
| **E0-OD3** | Introduce persisted `audience` (Personal/Business/Both) in Phase E, or derive from existing fields only? (**Schema change needs separate authorization**) |
| **E0-OD4** | Business PDP: quote-only vs buy+quote when both possible |
| **E0-OD5** | Allow any Core/ADR changes, or UI-only Outer Layer? |
| **E0-OD6** | Priority SKU set for golden tests (list 3–6 slugs) |
| **E0-OD7** | Empty gallery: keep illustration fallback vs require real media |
| **E0-OD8** | Reviews tab: hide when no real reviews vs keep empty state |
| **E0-OD9** | JSON-LD for non-checkout SKUs: `OutOfStock` vs omit Offer vs other availability |
| **E0-OD10** | Sticky bar when quote-only: show quote CTA or remain hidden? |
| **E0-OD11** | Wire `quoteRequired` in UI vs derive presentation only from `canBuy`? |

---

## 12b. Deep-discovery addendum

Additional evidence from parallel READ-ONLY exploration ([E0 PDP discovery](aaefc665-3d77-4d5d-b9a5-07585582f235)):

- Layout switch is strictly `planLayout` / `softwareLayout` / else — **no Business branch**.
- `PdpVariantOption.quoteRequired` is populated in `page.tsx` but **never referenced** in `PdpView.tsx`.
- Prod catalog matrix was **not re-queried** in E0; treat Phase C0 snapshot as last verified distribution until a separate read-only SELECT is authorized.

---

## 13. Constraints confirmation (E0)

| Constraint | Result |
|------------|--------|
| Code changes | **NONE** |
| DB writes / migrate / seed | **NONE** |
| Production deploy | **NONE** (beyond prior authorized FH) |
| SKU/category/URL/checkout changes | **NONE** |

---

## 14. Verdict

**`E0_COMPLETE_READY_FOR_OWNER_REVIEW`**

Discovery is sufficient to scope Phase E implementation after Owner answers **E0-OD1…OD8**. Do not start E1 until explicit authorization.

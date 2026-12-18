# KEYON — Phase E0 Owner Decision Package (PDP)

**Verdict:** `E0_DECISIONS_READY_WITH_LIMITATIONS`  
**Mode:** READ-ONLY planning — no code / DB / migrate / seed / deploy  
**Date (UTC):** 2026-12-18  
**Production baseline:** `8338716ae0bd677dfc7ff69e685fe536a3d12d29`  
**Docs tip at package authoring:** `e4808a1` (E0 report addendum)  

**Authoritative inputs:**

- `docs/website-audit/KEYON_IA_BASELINE_v1.md` §4.3 (locked — not modified)
- `docs/website-audit/KEYON_PHASE_E0_PDP_DISCOVERY_REPORT.md` (full, incl. OD1–OD11 + §12b)
- Phase C0/C1 catalog reports; Phase D final closure
- Code evidence: `products/[slug]/page.tsx`, `PdpView.tsx`, `variant-checkout.ts`, `product-json-ld.ts`, `offering-profile.ts`

---

## 1. Executive summary

Phase E should keep **one PDP system** (`/products/[slug]` → `PdpView`) and introduce **three presentation modes** (Consumer / Business / Subscription & Infrastructure) as an additive layout/CTA layer — **not** three separate apps or Core commerce redesigns.

Today production has only **two strong layouts** (`SOFTWARE` / `INFRASTRUCTURE`). Business is missing as a branch. CTA UI mostly follows `canBuy`; `quoteRequired` is computed then ignored. Sticky CTA disappears when checkout is blocked. JSON-LD marks non-checkout variants as `OutOfStock`, which is wrong for quote-only / managed subscription.

**This package asks Owner to approve OD1–OD11** before any E1 code. Recommended stance: UI-only Outer Layer; derive modes from existing fields; no Audience schema in E; fix CTA/sticky/JSON-LD semantics; golden SKUs from the live ~16-SKU catalog; do not invent volume discounts, SLA, M365 Business SKUs, ratings, or stock.

**Limitation:** live `salesMotion` / `offeringProfile` distribution was last verified in Phase C0 (not re-SELECTed in E0). Mode assignment for edge SKUs should be confirmed against a read-only catalog export at E1 start.

---

## 2. Latest E0 findings and corrections

| Finding | Status |
|---------|--------|
| One route, one `PdpView` | Confirmed |
| Layout switch = `INFRASTRUCTURE` vs `SOFTWARE` vs thin else | Confirmed — **no Business branch** |
| `quoteRequired` set in loader, **unused in `PdpView`** | Confirmed (addendum `e4808a1`) |
| `StickyBar` returns `null` when `!canBuy` | Confirmed |
| JSON-LD `availability: canBuy ? InStock : OutOfStock` | Confirmed (`page.tsx`) |
| Synthetic social proof OFF | Confirmed |
| Acronis stored `INFRASTRUCTURE` but commercially backup software | C0 REVIEW — deferred data fix |
| M365 Personal = `MANAGED_SUBSCRIPTION` → no self-checkout | C0 |
| Phase D closed with limitations; prod pin `8338716` | Confirmed |
| IA D4: three PDP variants in one system | CONFIRMED baseline — implementation pending Owner |

**Correction vs early E0 batch naming:** Owner’s E1–E5 sequence in this package (Core → Info → CTA → SEO → Closure) **supersedes** the discovery report’s E1–E5 proposal for planning purposes.

---

## 3. E0-OD1 through E0-OD11 decision matrix

### E0-OD1 — Mode mapping rules

| Field | Content |
|-------|---------|
| **Decision ID** | E0-OD1 |
| **Problem** | How to map IA Mode A/B/C onto current `offeringProfile` + variant flags without a third template system or wrong SKU assignment. |
| **Evidence** | `parseOfferingProfile` → SOFTWARE default; `planLayout` only if INFRASTRUCTURE; C0: many NULL profiles; Owner Mode C list includes M365 Personal + VPS + Dedicated + Acronis. |
| **Recommended decision** | **Derive presentation mode in code (no new DB enum required for E1)** with ordered rules: (1) `fulfillmentStrategy=MANAGED_SUBSCRIPTION` → **Mode C**; (2) `offeringProfile=INFRASTRUCTURE` → **Mode C**; (3) `salesMotion=QUOTE_REQUIRED` → **Mode B**; (4) else `SOFTWARE`/`OTHER`/`SERVICE` + SELF_SERVE → **Mode A**. Document Acronis as Mode C until profile backfill (still plan/tier UX). Do **not** invent M365 Business SKUs. |
| **Alternatives** | (i) Persist explicit `presentationMode` column (needs migrate — separate auth). (ii) Mode C = INFRASTRUCTURE only (rejects Owner’s M365/Acronis list). |
| **Consequences** | UX: three coherent shells. Tech: thin pure function `resolvePdpMode()`. SEO: unchanged URLs. Commerce: Core checkout gates unchanged. |
| **Dependencies** | Pure resolver + PdpView branches; optional admin display of derived mode. No schema required if derived. |
| **Risk** | P0 if wrong (Business never appears; M365 looks “out of stock”). |
| **Approval needed** | Owner confirms ordered derivation rules above (or supplies alternate ordered rules). |

---

### E0-OD2 — SOFTWARE subscriptions (M365) shell

| Field | Content |
|-------|---------|
| **Decision ID** | E0-OD2 |
| **Problem** | M365 Personal is SOFTWARE-ish catalog + `MANAGED_SUBSCRIPTION` — Consumer buy UI vs Subscription mode. |
| **Evidence** | C0: `microsoft-365-personal`, category `office`, fulfillment MANAGED_SUBSCRIPTION, `canBuy=false`; Owner Mode C explicitly lists Microsoft 365 Personal. |
| **Recommended decision** | **Mode C (Subscription & Infrastructure)** for M365 Personal: term, renewal honesty (manual / managed — no auto-billing claim), quote/contact primary CTA, not retail “Thanh toán ngay”. |
| **Alternatives** | Mode A Consumer with disabled buy (status quo confusion). Hybrid Consumer+subscription strip. |
| **Consequences** | Clearer subscription UX; aligns with Business subscriptions landing (manual renew). |
| **Dependencies** | Mode resolver (OD1); CTA copy; link to `/business/subscriptions` where helpful. |
| **Risk** | P0 (conversion + trust). |
| **Approval needed** | Owner confirms M365 Personal → Mode C. |

---

### E0-OD3 — Persisted `audience` field

| Field | Content |
|-------|---------|
| **Decision ID** | E0-OD3 |
| **Problem** | IA §4.2 proposes Audience Personal/Business/Both; schema has no field; C0 Audience = UNKNOWN. |
| **Evidence** | Prisma `Product` has no audience; C1 deferred audience backfill. |
| **Recommended decision** | **Do not add Audience schema in Phase E.** Derive presentation from OD1 rules only. Defer Audience to a later catalog attribute phase with migrate authorization. |
| **Alternatives** | Add `audience` String? + admin + migrate (separate Owner auth). |
| **Consequences** | Avoids migrate/risk mid-E; filter-by-audience remains unavailable. |
| **Dependencies** | None if deferred. |
| **Risk** | P2 (filter debt); P1 if Owner forces badges without data. |
| **Approval needed** | Owner confirms **no Audience migrate in E**; presentation without audience badges. |

---

### E0-OD4 — Business buy vs quote when both possible

| Field | Content |
|-------|---------|
| **Decision ID** | E0-OD4 |
| **Problem** | `QUOTE_REQUIRED` + `MANUAL` allows checkout (`canBuy=true`) while quote CTA is also intended — which is primary? |
| **Evidence** | `variant-checkout.ts` B5: QUOTE_REQUIRED+MANUAL = priced path; Instant/Semi = lead-only. UI ignores `quoteRequired`. |
| **Recommended decision** | **Split by fulfillment:** (a) QUOTE_REQUIRED + Instant/Semi → **quote-only** primary (no buy). (b) QUOTE_REQUIRED + MANUAL → **buy primary + quote secondary** (“mua kèm tư vấn”), Mode B story. Never invent volume discounts/SLA. Deep-link `/business/*` / `/contact/quote`. |
| **Alternatives** | Always quote-primary when QUOTE_REQUIRED (even if canBuy). Always buy-only and hide quote. |
| **Consequences** | Matches Core gate; Mode B usable for both lead and paid-manual. |
| **Dependencies** | Wire `quoteRequired` (OD11); Mode B sections without fabricated commercial claims. |
| **Risk** | P0 (wrong primary CTA). |
| **Approval needed** | Owner confirms split (a)/(b) above. |

---

### E0-OD5 — Core / ADR vs UI-only

| Field | Content |
|-------|---------|
| **Decision ID** | E0-OD5 |
| **Problem** | Whether Phase E may touch Order/Payment/Pool/Inventory or only Outer PDP. |
| **Evidence** | Architecture Freeze; checkout already enforces gates; D closure said no Core redesign for E. |
| **Recommended decision** | **UI-only Outer Layer.** No Core Stable changes; no ADR amend unless a proven bug with failing exit test. |
| **Alternatives** | Open ADR for Audience / presentationMode column (explicit later phase). |
| **Consequences** | Safer ship; checkout semantics stay in `variant-checkout.ts`. |
| **Dependencies** | None. |
| **Risk** | P0 if Core is touched without need. |
| **Approval needed** | Owner confirms **Outer UI only** for Phase E. |

---

### E0-OD6 — Golden SKU set

| Field | Content |
|-------|---------|
| **Decision ID** | E0-OD6 |
| **Problem** | Exit tests need fixed live slugs per mode. |
| **Evidence** | ~16 active SKUs (C0/C1/D); Owner Mode A/B/C examples. |
| **Recommended decision** | Golden set: **Mode A** `windows-11-pro`, `kaspersky-standard`, `office-2024-home`; **Mode B** `windows-server-2025-standard` (business use-case presentation; CTA per live salesMotion) + quote path via `/contact/quote?product=…` on any QUOTE_REQUIRED variant found at E1; **Mode C** `microsoft-365-personal`, `cloud-server`, `acronis-cyber-protect-cloud`, `vps-windows` (spot). |
| **Alternatives** | Owner substitutes slugs; add `dedicated-server` as Mode C required. |
| **Consequences** | Deterministic exit scripts; no new SKUs. |
| **Dependencies** | Read-only confirm salesMotion at E1 start. |
| **Risk** | P1 if Mode B has zero QUOTE_REQUIRED SKUs in prod (Mode B still showable as business-context SOFTWARE). |
| **Approval needed** | Owner approves slug list or edits it. |

---

### E0-OD7 — Empty gallery fallback

| Field | Content |
|-------|---------|
| **Decision ID** | E0-OD7 |
| **Problem** | Empty `galleryUrls` → illustration / `ProductHeroArt` — may look like product photography. |
| **Evidence** | `PdpView` gallery fallback; C0 sparse media on some infra. |
| **Recommended decision** | **Keep non-photographic illustration fallback** for layout stability; never caption as real product photo; prefer uploading real media via Admin (ops) without blocking E UI. |
| **Alternatives** | Hard-require ≥1 gallery image to publish (admin validation — may hide SKUs). |
| **Consequences** | No SKU deactivation; honesty in alt/ARIA. |
| **Dependencies** | Copy/alt hygiene; optional admin warning. |
| **Risk** | P2. |
| **Approval needed** | Owner confirms keep fallback + honesty rule. |

---

### E0-OD8 — Reviews tab

| Field | Content |
|-------|---------|
| **Decision ID** | E0-OD8 |
| **Problem** | Reviews tab with synthetic OFF yields empty/noisy UI. |
| **Evidence** | `SOCIAL_PROOF_SYNTHETIC=false`; tab id includes `reviews`. |
| **Recommended decision** | **Hide Reviews tab** when no real review data; do not invent counts/ratings. |
| **Alternatives** | Keep empty state “Chưa có đánh giá”. |
| **Consequences** | Cleaner PDP; JSON-LD already omits AggregateRating. |
| **Dependencies** | Tab list filter in `PdpView`. |
| **Risk** | P2. |
| **Approval needed** | Owner confirms hide-when-empty. |

---

### E0-OD9 — JSON-LD availability for non-checkout

| Field | Content |
|-------|---------|
| **Decision ID** | E0-OD9 |
| **Problem** | `!canBuy` → `OutOfStock` conflates quote-only / managed with true stock-out. |
| **Evidence** | `page.tsx` `availability: activeVariant.canBuy ? "InStock" : "OutOfStock"`. |
| **Recommended decision** | **Separate commerce availability from checkout eligibility:** (1) Inactive product → noindex/`notFound` (current). (2) Buyable (`canBuy`) → `InStock` (or true pool empty → `OutOfStock` only if Instant inventory known empty — else do not invent). (3) Quote-only / MANAGED_SUBSCRIPTION → Offer with **`LimitedAvailability`** (or Product + Offer kept with price if shown) — **never `OutOfStock` solely because checkout is disabled**. (4) Do not invent price/stock/rating. |
| **Alternatives** | Omit `offers` for quote-only; use `PreOrder` (weaker fit). |
| **Consequences** | Honest SEO; requires availability mapper beside `canBuy`. |
| **Dependencies** | `buildProductJsonLd` + page mapper; exit assert. |
| **Risk** | P0 (SEO trust). |
| **Approval needed** | Owner confirms LimitedAvailability (or omit-offers) for quote/managed — not OutOfStock-by-canBuy. |

---

### E0-OD10 — Sticky CTA when quote-only

| Field | Content |
|-------|---------|
| **Decision ID** | E0-OD10 |
| **Problem** | Sticky hidden when `!canBuy` → mobile users lose primary action. |
| **Evidence** | `StickyBar`: `if (!canBuy) return null`. |
| **Recommended decision** | Sticky always reflects **primary action**: buy when `canBuy` & Mode A/C buyable; **quote CTA** when quote-only / managed; multi-plan: sticky tracks selected variant’s primary action. Unavailable/inactive: no sticky (page 404). |
| **Alternatives** | Keep hide sticky when !canBuy (status quo — reject). |
| **Consequences** | Mobile conversion; must sync with OD4/OD11. |
| **Dependencies** | StickyBar refactor; quote href with product+variant. |
| **Risk** | P0 (mobile CTA). |
| **Approval needed** | Owner confirms sticky shows primary action including quote. |

---

### E0-OD11 — `quoteRequired` vs `canBuy` as CTA source of truth

| Field | Content |
|-------|---------|
| **Decision ID** | E0-OD11 |
| **Problem** | UI uses only `canBuy`; mandatory quote policy can be under-emphasized; `quoteRequired` dead. |
| **Evidence** | Loader sets `quoteRequired: variantShowsQuoteCta(v)`; PdpView never reads it; quote links often secondary. |
| **Recommended decision** | **Dual fields, clear roles:** `canBuy` = checkout eligibility only (Core gate). `quoteRequired` (`salesMotion=QUOTE_REQUIRED`) = **must** surface quote CTA (primary if !canBuy; secondary if canBuy per OD4). **MANAGED_SUBSCRIPTION** → treat as non-checkout primary quote/contact (Mode C), independent of `quoteRequired`. Never let `canBuy===true` hide a required quote when `quoteRequired`. Never let `canBuy===false` alone imply OutOfStock (OD9). |
| **Alternatives** | Derive everything from `canBuy` only (insufficient). Collapse to a single `primaryCta` enum in loader. |
| **Consequences** | Correct CTA matrix; small PdpView + sticky changes; Core untouched. |
| **Dependencies** | Wire `quoteRequired`; optional `primaryCta` derived helper for clarity. |
| **Risk** | P0. |
| **Approval needed** | Owner confirms dual-field rules + managed subscription handling. |

---

## 4. Recommended PDP architecture

### Principle

**ONE PDP CORE + THREE PRESENTATION MODES** inside existing `PdpView` — additive branches, same route, same data loader, same checkout API.

```
ProductPage (RSC)
  → PdpProductData + derived pdpMode: CONSUMER | BUSINESS | SUBSCRIPTION_INFRA
  → <PdpView mode={…} />
       Mode A Consumer shell
       Mode B Business shell
       Mode C Subscription & Infrastructure shell
  → shared: gallery primitives, price format, FAQ, related, sticky, JSON-LD
```

**Feasible without three systems:** Yes. Current code already branches on `planLayout` / `softwareLayout`; Mode B is the missing third branch; Mode C extends INFRASTRUCTURE + managed/subscription SOFTWARE cases.

### Mode A — Consumer

**Targets:** Windows Home/Pro, Office Home, Kaspersky, Bitdefender (and similar SELF_SERVE software).

**Focus:** identity, edition/license, price, duration, platform, delivery/activation, purchase CTA, trust, FAQ.

**Hide when empty:** reviews (OD8), empty spec groups, empty guide tab.

### Mode B — Business

**Targets:** QUOTE_REQUIRED variants; business-context SKUs (e.g. Windows Server) without inventing M365 Business / volume discount / SLA.

**Focus:** business use case, licensing facts from **persisted** fields only, quantity/deployment **context** (copy + link to `/business/volume-licensing`), specs if present, quote/contact CTA, commercial process honesty.

**Primary CTA:** per OD4.

### Mode C — Subscription & Infrastructure

**Targets:** M365 Personal; VPS Linux (`cloud-server`); VPS Windows; Dedicated Server; Acronis CPC.

**Focus:** term, pricing model, renewal honesty (no auto-billing claim), resource/plan specs, provisioning/fulfillment expectations, service scope vs `/services/*`, quote or purchase CTA per gates.

---

## 5. CTA and sticky behavior matrix

| Scenario | `salesMotion` / fulfillment | `canBuy` | `quoteRequired` | Primary CTA | Secondary | Sticky |
|----------|----------------------------|----------|-----------------|-------------|-----------|--------|
| Direct purchase | SELF_SERVE + INSTANT/MANUAL/SEMI | true | false | Thanh toán / Đăng ký | Optional tư vấn | Buy |
| Quote-only | QUOTE_REQUIRED + Instant/Semi | false | true | Yêu cầu báo giá | — | Quote |
| Purchase + consultation | QUOTE_REQUIRED + MANUAL | true | true | Thanh toán | Báo giá | Buy (quote link visible) |
| Managed subscription | MANAGED_SUBSCRIPTION | false | (any) | Liên hệ / Báo giá / Gia hạn hướng dẫn | Link Business subscriptions | Quote/contact |
| Infra recurring buyable | INFRASTRUCTURE + MANUAL + SELF_SERVE | true | false | Đăng ký gói | Tư vấn cấu hình | Buy (selected plan) |
| Inactive | `active=false` | — | — | 404 | — | none |

**Rule:** Sticky = primary action only. Do not leave mobile without a sticky when a primary CTA exists on desktop.

---

## 6. Availability and JSON-LD matrix

| Product state | Storefront | Offer in JSON-LD | `availability` |
|---------------|------------|------------------|----------------|
| Active + canBuy | Buy UI | Yes (selected/default buyable variant price) | `InStock` |
| Active + Instant pool truly empty (if known) | Disabled buy + honest copy | Yes | `OutOfStock` |
| Active + quote-only | Quote UI | Yes if price displayed; else Product without false stock | `LimitedAvailability` — **not** OutOfStock-from-canBuy |
| Active + MANAGED_SUBSCRIPTION | Mode C quote/contact | Same as quote-only | `LimitedAvailability` |
| Inactive | `notFound` | none | n/a |

**Forbidden:** invent AggregateRating, reviewCount, soldCount, fake price, fake stock.

**Note:** Multi-variant Offer update on client select is a known gap (P1) — E4 may keep server Offer = initial/default buyable variant and document it.

---

## 7. Existing data mapping

| Need | Persisted / reliable | Inferred (fragile) | Missing / do not fabricate |
|------|----------------------|--------------------|----------------------------|
| Mode A/B/C | `offeringProfile`, `salesMotion`, `fulfillmentStrategy` | Name heuristics (VPS family) | Audience |
| Price | `priceVnd`, `compareAtPriceVnd` | — | Fake discounts |
| Term | `licenseTerm`, plan terms | — | Auto-renew claims |
| License facts | channel, seats, activation, platforms | — | SLA unless `slaPromise` set & Owner-approved |
| Specs / FAQ / guide | JSON fields | — | Placeholder marketing |
| Plans (infra) | `planSpecs`, `planSummary`, `planFit` | Default Standard/1_MONTH pick | Invented resources |
| Media | `galleryUrls` | Illustration fallback | “Real photo” claim |
| Related | `relatedProductIds` + rank helpers | Cross-category fill | Fake catalog |
| SEO | seo* fields | Global fallback | Fake ratings |
| Category / URL | `categoryKey`, `slug` | inferCategory | URL renames |

**Preserve:** `/products/{slug}`, category mapping, Core checkout gates.

**Conditional UI fields:** show license/plan/FAQ/guide/specs **only when non-empty**; hide empty tabs/tables.

---

## 8. E1–E5 implementation roadmap

### E1 — PDP Core and presentation modes

| | |
|--|--|
| **Scope** | `resolvePdpMode()`; Mode A/B/C branches scaffold in `PdpView`; mapping doc in code comments/exit; no Core changes |
| **Likely files** | `offering-profile.ts` or new `pdp-mode.ts`; `PdpView.tsx`; `types.ts`; `page.tsx`; `scripts/phase-e1-exit.ts` |
| **Dependencies** | Owner OD1–OD3, OD5, OD6 |
| **Acceptance** | Each golden SKU resolves expected mode; URLs unchanged; SOFTWARE/INFRASTRUCTURE regressions pass |
| **Tests** | Unit mode matrix; static exit asserts; manual 3 SKUs |
| **Migration** | **NO** (unless Owner reverses OD3) |
| **Prod risk** | Layout flicker if mode wrong — mitigate with feature-flag optional |
| **Owner gate** | Approve OD1–OD3, OD5–OD6 → authorize E1 implement |

### E2 — Product information, pricing, licensing, specifications

| | |
|--|--|
| **Scope** | Per-mode info architecture; empty-state rules; license/plan honesty; Acronis/M365 copy without profile migrate unless authorized separately |
| **Likely files** | `PdpView.tsx` story sections; `offering-profile.ts` labels; maybe `customer-labels.ts` |
| **Dependencies** | E1; OD7–OD8 |
| **Acceptance** | No empty tabs; no invented SLA/volume/discount; Mode A/C content complete for golden SKUs |
| **Tests** | Exit: no synthetic social; empty tab hidden; copy guards |
| **Migration** | **NO** (data backfill = separate ops auth) |
| **Prod risk** | Content gaps visible — prefer hide over invent |
| **Owner gate** | Approve OD7–OD8 → authorize E2 |

### E3 — CTA, sticky, quote and checkout integration

| | |
|--|--|
| **Scope** | Wire `quoteRequired`; CTA matrix §5; StickyBar primary action; preserve `/api/checkout` gates |
| **Likely files** | `PdpView.tsx` StickyBar/PurchaseColumn; `cta.ts`; analytics hooks (view only / quote click stub for F) |
| **Dependencies** | E1–E2; OD4, OD10, OD11 |
| **Acceptance** | Matrix §5 PASS on golden SKUs; MANAGED_SUBSCRIPTION never POSTs checkout successfully |
| **Tests** | Unit checkout gate + UI CTA cases; manual mobile sticky |
| **Migration** | **NO** |
| **Prod risk** | Checkout regression — high; keep Core functions untouched |
| **Owner gate** | Approve OD4, OD10, OD11 → authorize E3 |

### E4 — SEO, JSON-LD, responsive UX

| | |
|--|--|
| **Scope** | Availability mapper §6; Breadcrumb parity; mobile sticky/plan board QA; typography/effects tokens |
| **Likely files** | `page.tsx`, `product-json-ld.ts`, `PdpView.tsx` |
| **Dependencies** | E3; OD9 |
| **Acceptance** | Quote/managed ≠ OutOfStock-from-canBuy; canonical/sitemap unchanged; desktop+mobile PASS |
| **Tests** | JSON-LD fixture tests; SEO smoke |
| **Migration** | **NO** |
| **Prod risk** | Rich-result change — monitor Search Console after deploy |
| **Owner gate** | Approve OD9 → authorize E4 |

### E5 — Regression, production verification, closure

| | |
|--|--|
| **Scope** | Full golden matrix; Phase A–D regression; deploy only with separate Owner auth; closure report |
| **Likely files** | `scripts/phase-e*-exit.ts`; audit docs |
| **Dependencies** | E1–E4 merged |
| **Acceptance** | Exit PASS; prod pin recorded; no Core drift |
| **Tests** | Automated + manual device QA |
| **Migration** | **NO** |
| **Prod risk** | Standard deploy risk — use no-migrate process |
| **Owner gate** | Explicit production deploy authorization |

**Preference:** additive, backward-compatible; delete orphan `buy-button.tsx` only as cleanup inside E1/E3 with Owner OK (low risk).

---

## 9. Phase F dependencies (measure later — do not implement F)

After PDP CTAs are stable, Phase F should measure:

| Event | Where | Notes |
|-------|-------|-------|
| `view_item` | PDP (exists) | Include `pdp_mode`, variant id |
| Variant/plan select | PDP | Dedupe vs view_item spam |
| `add_to_cart` / begin_checkout | Checkout path | May not apply if no cart |
| `purchase` | Success (exists) | |
| `generate_lead` / quote_cta_click | Quote CTA | Missing today |
| Quote form submit | Quote landing | |
| Subscription/plan select | Mode C | |
| Conversion by `pdp_mode` | Downstream | Attribution |

**Risks:** duplicate events on variant change; PII in event payloads; attributing quote→purchase across sessions; do not fire purchase on quote submit.

---

## 10. Risk register

| ID | Risk | Sev | Mitigation |
|----|------|-----|------------|
| R1 | Mode mis-assignment (esp. Acronis, M365) | P0 | OD1–OD2 + E1 exit matrix |
| R2 | canBuy overrides quote policy | P0 | OD11 |
| R3 | JSON-LD OutOfStock for sellable-via-quote | P0 | OD9 |
| R4 | Mobile sticky missing | P0 | OD10 |
| R5 | Invented Business commercial claims | P0 | OD4 + copy guards |
| R6 | Core checkout accidental change | P0 | OD5 + PR checklist |
| R7 | Catalog profile NULL drift | P1 | Read-only export at E1; optional later backfill |
| R8 | Empty gallery / reviews noise | P2 | OD7–OD8 |
| R9 | Phase F premature instrumentation | P2 | Wait until E3 CTA frozen |

---

## 11. Explicit Owner approval checklist

Please mark **APPROVE / CHANGE / DEFER** for each:

| ID | Recommended summary | Owner |
|----|---------------------|-------|
| E0-OD1 | Derive Mode A/B/C by ordered rules (managed→C, infra→C, quote→B, else→A) | ☐ |
| E0-OD2 | M365 Personal → Mode C | ☐ |
| E0-OD3 | No Audience schema in Phase E | ☐ |
| E0-OD4 | Quote-only vs buy+quote split by fulfillment | ☐ |
| E0-OD5 | Outer UI only — no Core/ADR | ☐ |
| E0-OD6 | Golden SKUs as listed (or edit) | ☐ |
| E0-OD7 | Keep illustration fallback + honesty | ☐ |
| E0-OD8 | Hide Reviews tab when empty | ☐ |
| E0-OD9 | LimitedAvailability (not OutOfStock-from-canBuy) for quote/managed | ☐ |
| E0-OD10 | Sticky = primary action (incl. quote) | ☐ |
| E0-OD11 | Dual SoT: canBuy=checkout; quoteRequired=quote policy | ☐ |

**Also confirm:**

- [ ] Authorize **E1 implementation** only after OD checklist above  
- [ ] **No** Phase F implementation yet  
- [ ] **No** deploy until a later explicit authorization  
- [ ] Production remains on **`8338716`** until next authorized deploy  

---

## 12. Verdict

**`E0_DECISIONS_READY_WITH_LIMITATIONS`**

Ready for Owner decisions. Limitations: C0 catalog snapshot not re-queried in E0; Acronis profile mismatch unresolved as data; Business mode will be presentation-led until more QUOTE_REQUIRED SKUs exist; Audience deferred.

---

## 13. STOP

- Do **not** implement E1.  
- Do **not** implement Phase F.  
- Do **not** change code or database.  
- Do **not** deploy.  

Await explicit Owner decisions on **E0-OD1…OD11** and separate authorization before any Phase E implementation.

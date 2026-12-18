# KEYON — Phase E4 Implementation Report

**Verdict:** `E4_COMPLETE_WITH_LIMITATIONS`  
**Date (UTC):** 2026-12-18  
**Mode:** Local implementation only — **production deploy NOT authorized**  
**E4 implementation commit:** `8074e8ee67be0fbf57bc65c655526d4d0a5857af`  
**E3 implementation baseline:** `7e409ed3bd97e75120163cd229429797475a2852`  
**Production baseline (unchanged):** `8338716ae0bd677dfc7ff69e685fe536a3d12d29`

---

## 1. Owner authorization and scope

Owner authorized **E4 ONLY** — PDP SEO, JSON-LD & structured data per **E0-OD9**.

**Out of scope:** E5 deploy · Phase F · Checkout Core · CTA/Sticky (E3) · schema/migrate/seed · catalog backfill · SKU/URL/canonical/sitemap changes · new inventory mechanisms beyond read of existing InventoryReadModel.

---

## 2. Preflight audit findings

| Area | Finding |
|------|---------|
| `page.tsx` JSON-LD | `availability: activeVariant.canBuy ? "InStock" : "OutOfStock"` — **incorrect** for quote/managed |
| `product-json-ld.ts` | Product + Offer; no AggregateRating; image optional; availability typed `InStock\|OutOfStock\|PreOrder` only |
| BreadcrumbList | Home → Products → Category → Product via `buildBreadcrumbJsonLd` — absolute URLs |
| FAQPage | Optional when CMS FAQs exist |
| Multi-variant Offer | Server uses **initial/default** selected variant (`?variant=` or catalog default) — client switches do not rewrite JSON-LD |
| Inventory on PDP | Previously **none**; Instant empty could not be verified |
| Ratings | `SOCIAL_PROOF_SYNTHETIC=false` → rating/review null; JSON-LD already omitted AggregateRating |
| Canonical / sitemap | Product `canonicalUrl` fallback; `/products/` in sitemap — preserve |

---

## 3. Availability decision matrix (implemented)

Resolver: `web/src/server/seo/pdp-availability.ts` → `resolvePdpAvailability()`  
**Independent from** `resolvePdpCta` (E3).

| Product state | Offer | `availability` |
|---------------|-------|----------------|
| Inactive | None (page `notFound`) | — |
| Active + canBuy + valid price + Instant verified empty | Yes | `OutOfStock` |
| Active + canBuy + valid price + inventory UNKNOWN/IN_STOCK | Yes | `InStock` |
| Active + quote-only + valid price | Yes | `LimitedAvailability` |
| Active + MANAGED_SUBSCRIPTION + valid price | Yes | `LimitedAvailability` |
| Active + non-checkout soft + valid price | Yes | `LimitedAvailability` |
| Any + missing/invalid price (`≤0`) | **No Offer** | — |

Rules enforced:

1. `canBuy` ≠ stock.  
2. `quoteRequired` ≠ inventory.  
3. Never invent `OutOfStock` from disabled checkout.  
4. `OutOfStock` only with Instant `VERIFIED_EMPTY` evidence.  
5. No invented prices, ratings, images, GTIN/MPN.

---

## 4. Before / after JSON-LD examples

### Before (bug)

```json
{
  "@type": "Product",
  "offers": {
    "@type": "Offer",
    "availability": "https://schema.org/OutOfStock"
  }
}
```
*(when `canBuy=false` — e.g. managed / quote-only)*

### After — managed / quote-only (valid price)

```json
{
  "@type": "Product",
  "offers": {
    "@type": "Offer",
    "priceCurrency": "VND",
    "price": "<displayed>",
    "availability": "https://schema.org/LimitedAvailability",
    "itemCondition": "https://schema.org/NewCondition"
  }
}
```

### After — buyable Instant (unknown or verified in stock)

```json
"availability": "https://schema.org/InStock"
```

### After — buyable Instant verified empty pool

```json
"availability": "https://schema.org/OutOfStock"
```

### After — invalid/missing price

Product graph **without** `offers`.

---

## 5. Multi-variant handling (documented choice)

**Chosen safe behavior:** Server-rendered Offer represents the **initial/default valid variant** only (URL `?variant=` or catalog default selection in `page.tsx`).

- Does **not** claim client-side variant switches update JSON-LD.  
- Does **not** emit speculative multi-Offer / AggregateOffer arrays.  
- Price/SKU come from that selected variant’s persisted fields.

---

## 6. Product / Offer / Breadcrumb validation

| Check | Result |
|-------|--------|
| Real name / description / brand | Preserved |
| Canonical product URL in Offer | Absolute via `absoluteUrl` / origin |
| Image | Only when gallery/og present; else omitted |
| Price | Displayed variant `priceVnd`; omit Offer if invalid |
| AggregateRating | Not emitted |
| SKU | Persisted variant SKU only |
| BreadcrumbList | Preserved hierarchy; absolute item URLs |
| Duplicate Product graphs | Single `buildProductJsonLd` call |
| FAQPage | Unchanged optional graph |

---

## 7. Instant inventory evidence

For `fulfillmentStrategy === INSTANT` && `canBuy`, PDP **reads** existing `InventoryReadModel.getBySku` (Outer Layer read model — no Pool mutate / no Core change):

- `available <= 0` → `VERIFIED_EMPTY` → JSON-LD `OutOfStock`  
- else → `VERIFIED_IN_STOCK` → `InStock`  
- read failure → `UNKNOWN` → `InStock` (do not invent OutOfStock)

---

## 8. Golden SKU results (synthetic commercial flags)

| Slug | Mode | Expected availability (price valid, inventory UNKNOWN) |
|------|------|--------------------------------------------------------|
| windows-11-pro | A | InStock |
| kaspersky-standard | A | InStock |
| office-2024-home | A | InStock |
| windows-server-2025-standard | A | InStock |
| microsoft-365-personal | C managed | LimitedAvailability |
| cloud-server | C | InStock |
| acronis-cyber-protect-cloud | C | InStock |
| vps-windows | C | InStock |
| dedicated-server | C | InStock |
| Mode B QUOTE_REQUIRED+INSTANT | B synthetic | LimitedAvailability |

Live catalog values not invented; Mode B still prod count = 0.

---

## 9. Files changed

| File | Change |
|------|--------|
| `web/src/server/seo/pdp-availability.ts` | **New** pure OD9 resolver |
| `web/src/server/seo/product-json-ld.ts` | LimitedAvailability; optional Offer; emit guards |
| `web/src/app/(storefront)/products/[slug]/page.tsx` | Wire resolver + Instant inventory evidence |
| `web/scripts/phase-e4-exit.ts` | **New** exit |
| `web/scripts/phase-e1-exit.ts` | JSON-LD assert → resolver |
| `web/scripts/phase-e2-exit.ts` | JSON-LD assert → resolver |
| `web/scripts/phase-e3-exit.ts` | JSON-LD assert → resolver |
| `docs/website-audit/KEYON_PHASE_E4_IMPLEMENTATION_REPORT.md` | This report |

**Not modified:** `variant-checkout.ts`, `/api/checkout`, Order/Payment/Pool logic, E3 CTA/Sticky, sitemap/robots/slugs.

---

## 10. Automated tests

```
npx tsx scripts/phase-e4-exit.ts  → PASS
npx tsx scripts/phase-e1-exit.ts  → PASS
npx tsx scripts/phase-e2-exit.ts  → PASS
npx tsx scripts/phase-e3-exit.ts  → PASS
npx eslint <changed files>        → PASS
npx tsc --noEmit                  → PASS
npm run build                     → PASS
```

---

## 11. External validator

**Not run** against production (deploy not authorized; prod still on `8338716` without E4).

Google Rich Results Test / Schema.org validator were **not** executed on live URLs. Local fixture + exit coverage substitute until Owner authorizes E5.

---

## 12. SEO regression

| Check | Result |
|-------|--------|
| `/products/[slug]` | Preserved |
| Product slugs | Unchanged |
| Canonical generation | Unchanged |
| Category mappings | Unchanged |
| Sitemap membership | Unchanged |
| Robots / inactive notFound | Unchanged |
| Titles / descriptions | Unchanged |

---

## 13. Constraint confirmation

| Constraint | Result |
|------------|--------|
| Migration | **NO** |
| DB write / seed / catalog backfill | **NONE** |
| Production deploy | **NO** |
| Production baseline `8338716` | **Unchanged** |
| E5 / Phase F | **Not started** |

---

## 14. Remaining risks / limitations

1. **Prod QUOTE_REQUIRED_COUNT=0** — Mode B LimitedAvailability covered synthetically only.  
2. **Multi-variant JSON-LD** does not follow client selection (documented).  
3. **External Rich Results** not validated on live until E5.  
4. Instant OutOfStock depends on InventoryReadModel metrics; read failures fall back to InStock (honest: unknown ≠ empty).  
5. `priceValidUntil` not emitted (not persisted) — correct omission.

---

## 15. Stop for Owner review

- **STOP** after E4.  
- Do **not** implement E5 / Phase F.  
- Do **not** deploy.  
- Do **not** change production baseline `8338716`.

Await explicit Owner authorization before continuing.

---

## 16. Commit hash

**Implementation:** `8074e8ee67be0fbf57bc65c655526d4d0a5857af`

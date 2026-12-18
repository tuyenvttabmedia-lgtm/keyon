# KEYON — Phase C1 Catalog & Category Implementation Report

**Final verdict:** `C1_COMPLETE_WITH_LIMITATIONS`  
**Date:** 2026-12-18  
**Mode:** Code-only — **no** DB writes, **no** migrations, **no** production deploy  

---

## 1. Owner decisions and scope

Accepted: `KEYON_PHASE_C0_CATALOG_DISCOVERY_REPORT.md`.

| Decision | Action in C1 |
|----------|--------------|
| KEEP all 16 SKU `categoryKey`s | No remaps; exit matrix assertions |
| Keep 7 public categories | Unchanged |
| Remove empty brands from sitemap | Implemented |
| Brand multi-select | Implemented |
| Hide zero-result filter options | Implemented |
| Search SKU + slug | Implemented |
| Accent-insensitive search | Implemented |
| Windows Server under windows | Preserved |
| Audience / Acronis profile / license normalize / platform backfill | **Deferred** (not implemented) |

---

## 2. Starting and implementation commits

| Item | SHA |
|------|-----|
| Production app baseline | `9e5bd2b` |
| Docs tip before C1 | `87ea5f0` (C0 report) |
| C1 implementation | _(filled after commit)_ |

---

## 3. Files changed

| File | Change |
|------|--------|
| `web/src/storefront/lib/shop-search.ts` | **New** — normalize search, platform resolve, haystack |
| `web/src/storefront/lib/sitemap-brands.ts` | **New** — empty-brand sitemap eligibility helper |
| `web/scripts/phase-c1-exit.ts` | **New** — C1 exit assertions |
| `web/src/app/sitemap.ts` | Brands with `products: { some: { active: true } }` only |
| `web/src/storefront/lib/shop-catalog.ts` | Persist platforms; slug/skus/haystack/brandSlug |
| `web/src/storefront/lib/related-products.ts` | Same ShopProduct fields; platforms from DB |
| `web/src/storefront/components/shop/types.ts` | `brandSlug`, `slug`, `skus`, `searchHaystack` |
| `web/src/storefront/components/shop/shop-utils.ts` | Brand filter + accent search match |
| `web/src/storefront/components/shop/ShopCatalog.tsx` | Brand state, counts, clear |
| `web/src/storefront/components/shop/ShopSidebar.tsx` | Brand group; hide zero license/platform |
| `web/src/storefront/content/get-home-content.ts` | Select brand.slug / platforms / sku for cards |
| `docs/website-audit/KEYON_PHASE_C1_IMPLEMENTATION_REPORT.md` | This report |

---

## 4. SKU / category integrity

- No `categoryKey` writes.
- Exit script embeds approved 16-slug → category map from C0.
- Public keys remain: windows, office, security, backup, adobe, autodesk, cloud; `other` internal.
- Windows Server → `windows`; VPS Linux (`cloud-server`) → `cloud`.

---

## 5. Brand sitemap

**Query:** `Brand.active` AND at least one `Product.active`.

| Case | Result |
|------|--------|
| Brand with active products | Included |
| Brand with zero active products (eset/norton/mcafee/vmware) | Excluded |
| Brand records / URLs | Untouched (still 200 when hit) |
| noindex / delete / redirect | Not applied |
| Duplicate sitemap URLs | Not introduced (Phase A dedupe retained) |

Helper `brandsEligibleForSitemap` covered in `phase-c1-exit.ts`.

---

## 6. Brand multi-select

- Uses `Product.brand.slug` / `brandName` on shop DTO.
- Options built from current filtered catalog context (category/price/license/platform/query).
- Combines with other filters; clear resets brands.
- Counts = matching products after other filters (except brand itself).
- Shown in desktop sidebar and mobile filter sheet (same `ShopSidebar`).

---

## 7. Zero-result filter options

- License channel options with count 0 hidden (unless currently selected).
- Volume with 0 matches no longer shown.
- Platform options with count 0 hidden (unless selected).
- Brand options with count 0 hidden (unless selected).
- Empty categories already hidden (pre-existing).

---

## 8. Platform source of truth

Precedence implemented in `resolveShopPlatforms` + `loadShopCatalog`:

1. Use persisted `Product.platforms` when non-empty (normalized to windows/macos/linux/android).
2. Do **not** call `inferPlatforms()` for shop listing filters when empty.
3. Empty → `platforms: []` — product does not invent filter counts.

**Limitation:** cloud/backup SKUs with empty platforms will not appear under Platform filters until deferred backfill. Prefer honest empty over misleading infer.

---

## 9. Search improvements

| Capability | Status |
|------------|--------|
| Name / brand / package | Yes |
| Slug | Yes |
| SKU | Yes (all active variant SKUs in haystack) |
| Case-insensitive | Yes |
| Accent-insensitive | Yes (`normalizeSearchText`) |
| Haystack once per catalog load | Yes (`searchHaystack`) |
| Works with brand filter | Yes |
| Empty state | Preserved |
| `?q=` robotsIndex false | Unchanged on `/products` |
| External search service | Not introduced |

Exit coverage: SKU `KYN-CS-BASIC-1M`, slug `cloud-server`, case, brand, `Bao mat` ↔ `Bảo mật`, empty query.

---

## 10. `/products` vs `/categories` regression

- Roles unchanged; no URL/canonical/redirect/SEO structure edits.
- Phase A H1/canonical/BreadcrumbList code paths untouched.
- Phase B nav (`ia.ts` / mega) untouched.
- `?cat=` → `/categories/{slug}` redirect retained.

---

## 11. Desktop / mobile QA

| Check | Result |
|-------|--------|
| Unit / exit assertions | **PASS** |
| Local `next start` `/products` UI | Catalog empty on rehearsal DB (0 products) — filter chrome renders; Volume not in license group; brand group absent when empty |
| Desktop/mobile with **production** 16 SKUs | **Not deployed** — deferred to Owner deploy review |
| Phase B mega still 6 groups | Code untouched; local header smoke OK |

---

## 12. ESLint, TypeScript, build

| Check | Result |
|-------|--------|
| `npx tsx scripts/phase-c1-exit.ts` | **PASS** |
| ESLint (touched shop/sitemap files) | **PASS** |
| `tsc --noEmit` | **PASS** |
| `npm run build` (rehearsal Postgres) | **PASS** |

---

## 13. Database / migration safety

| Action | Evidence |
|--------|----------|
| Prisma migrate | **Not run** |
| Schema change | **None** |
| Product/Brand/Variant updates | **None** |
| categoryKey / platforms / offeringProfile writes | **None** |
| Production deploy | **Not performed** |

---

## 14. Known limitations

1. Production not yet serving C1 (still `9e5bd2b` until Owner authorizes deploy).
2. Rehearsal DB empty → no live 16-SKU browser proof on local.
3. Platform filters under-represent infra SKUs until deferred platform backfill.
4. Accent folding is Unicode NFD strip — not synonym dictionary (“Bảo mật” still won’t match Kaspersky unless text contains those words).
5. License channel filters still use name-inferred `licenseTypes` (deferred normalization).

---

## 15. Deferred tasks

- Audience schema field.
- Acronis `offeringProfile` correction.
- licenseModel / channel / term normalization.
- `Product.platforms` backfill for cloud/backup.
- Production deploy of C1 (separate Owner authorization).

---

## 16. Rollback

```bash
git revert <C1_COMMIT_SHA>
# or reset working tree to 87ea5f0 for docs+code tip before C1
```

No DB rollback needed (no data writes).

---

## STOP

**STOP — WAIT FOR OWNER REVIEW.**

Do not migrate. Do not modify production data. Do not deploy. Do not start Phase D/E/F.

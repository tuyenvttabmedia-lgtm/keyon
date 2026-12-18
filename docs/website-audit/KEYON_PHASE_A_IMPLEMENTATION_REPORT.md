# KEYON — Phase A Implementation Report (Website Hygiene)

**Final status:** `PHASE_A_COMPLETE_WITH_LIMITATIONS`  
**Date:** 2026-12-18  
**Baseline:** `docs/website-audit/KEYON_IA_BASELINE_v1.md` @ `207d37b`  
**Branch:** `main`  
**Scope:** Phase A only — **no deploy to production** (Owner-authorized)

---

## 1. Executive summary

Phase A hygiene fixes are implemented in code:

| Task | Result |
|------|--------|
| A1 Category H1 | **Done** — category pages pass real `CATEGORY_LABELS` into `ShopView` H1 |
| A2 Footer / Knowledge links | **Done** — runtime remap of `/knowledge` and `/knowledge/news`; local CMS footer updated (gitignored) |
| A3 Legacy redirects | **Done** — permanent redirects in `next.config.ts` |
| A4 Sitemap dedupe | **Done** — removed duplicate `/categories` push |
| A5 Canonical | **Verified in code** — no architecture change; category metadata still uses `/categories/{slug}` |
| A6 Breadcrumb | **Done** — category visual crumbs + BreadcrumbList JSON-LD |

**Not done (by design):** Phase B–F, menu label changes in `ia.ts`, catalog/SKU changes, brand noindex, URL renames, production deploy.

**Limitations:** Local `npm run build` failed on a **pre-existing** Prisma column mismatch (`Product.offeringProfile` missing in local DB) — unrelated to Phase A. Live `keyon.vn` was **not** redeployed, so production still serves pre-Phase-A behavior until Owner authorizes deploy.

---

## 2. Before / after

| Issue | Before | After (code) |
|-------|--------|--------------|
| Category H1 | Always `Cửa hàng` | Category display name (e.g. `Bảo mật máy tính`) |
| Category crumb | Trang chủ › Sản phẩm (current) | Trang chủ › Sản phẩm › {category} |
| Category labels | Windows & OS / Bảo mật / Cloud & Hạ tầng / Adobe | Baseline table (A1) |
| Footer `/knowledge/news` | Emitted as-is from CMS | Remapped to `/kien-thuc/tin-tuc` at render |
| `/knowledge` HTTP | 404 on prod (pre-fix) | Configured 301 → `/kien-thuc` |
| `/knowledge/news` HTTP | 404 | Configured 301 → `/kien-thuc/tin-tuc` |
| Sitemap `/categories` | Duplicated | Single entry via `MAIN_SEO_PATHS` only |

---

## 3. Files changed and reasons

| File | Reason |
|------|--------|
| `web/src/storefront/components/shop/shop-utils.ts` | Align `CATEGORY_LABELS` with Baseline A1 display names (shop/H1/title/breadcrumb; **not** primary mega `ia.ts`) |
| `web/src/storefront/components/shop/types.ts` | Optional `heading` / `lead` / `crumbCurrent` props |
| `web/src/storefront/components/shop/ShopView.tsx` | Render category H1 + breadcrumb trail |
| `web/src/app/(storefront)/categories/[slug]/page.tsx` | Pass heading/crumb; add BreadcrumbList JSON-LD |
| `web/src/storefront/content/get-home-content.ts` | Remap legacy Knowledge footer/CMS links (fix prior remap that only ran inside `/resources` branch) |
| `web/next.config.ts` | 301 `/knowledge`, `/knowledge/`, `/knowledge/news`, `/knowledge/news/` |
| `web/src/app/sitemap.ts` | Remove duplicate `/categories` entry |
| `web/scripts/phase-a-hygiene-exit.ts` | **New** exit checks for labels + redirects + sitemap source |
| `web/data/cms/footer.json` | Local CMS fix `/knowledge/news` → `/kien-thuc/tin-tuc` (**gitignored**, not in commit) |

**Explicitly untouched:** `web/src/storefront/nav/ia.ts`, product DB, brand indexation, Solutions/Business/Services content, PDP templates, `/products/cloud-server`.

---

## 4. Redirect verification

### Config / exit script (executed)

`npx tsx scripts/phase-a-hygiene-exit.ts` → **PASS**

| Source | Destination | permanent |
|--------|-------------|-----------|
| `/knowledge` | `/kien-thuc` | true |
| `/knowledge/` | `/kien-thuc` | true |
| `/knowledge/news` | `/kien-thuc/tin-tuc` | true |
| `/knowledge/news/` | `/kien-thuc/tin-tuc` | true |

### Live HTTP on keyon.vn

**NOT VERIFIED** — deploy forbidden in Phase A authorization. Pre-change prod returned 404 for `/knowledge`.

### Local HTTP via `next start`

**NOT VERIFIED** — blocked by local production build failure (see §8).

---

## 5. Category H1 verification table

| Category key | Expected H1 | Code path |
|--------------|-------------|-----------|
| windows | Windows & Hệ điều hành | `CATEGORY_LABELS` → `ShopView` `heading` |
| office | Microsoft 365 & Office | same |
| security | Bảo mật máy tính | same |
| backup | Backup & Storage | same |
| adobe | Adobe Creative | same |
| autodesk | Autodesk | same |
| cloud | VPS & Máy chủ | same |

Exit script asserted all seven labels. **Rendered HTML on prod:** NOT VERIFIED (no deploy). `/products` hub still uses default H1 `Cửa hàng` (intentional).

---

## 6. Sitemap validation

| Check | Result |
|-------|--------|
| Source dedupe of `/categories` | **PASS** (removed second `entries.push`) |
| Keep `/categories` via `MAIN_SEO_PATHS` | **PASS** |
| Empty brands still included | **PASS** (Phase C scope — not removed) |
| Legacy `/knowledge` not in sitemap generator | **PASS** (never emitted) |
| Live sitemap.xml unique count | **NOT RE-FETCHED post-deploy** (no deploy) |

---

## 7. Canonical and breadcrumb verification

| Surface | Finding |
|---------|---------|
| Category `generateMetadata` | Still resolves SEO path `/categories/{cat}` via `resolveWithGlobalFallback` — unchanged architecture |
| `/products` vs `/categories` | Remain separate routes/pages |
| Category UI breadcrumb | Trang chủ → `/products` → current category label |
| Category JSON-LD BreadcrumbList | Added on category slug pages |
| PDP breadcrumb | Already Home → Products → Category (`CATEGORY_LABELS`) → Product — benefits from updated labels |
| Knowledge breadcrumbs | Already `/kien-thuc/...` — no legacy paths in those routes |
| Broader SEO/noindex changes | **Not made** |

Live HTML canonical spot-check after deploy: **Owner follow-up**.

---

## 8. Tests executed and results

| Test | Command / method | Result |
|------|------------------|--------|
| Phase A exit | `npx tsx scripts/phase-a-hygiene-exit.ts` | **PASS** |
| ESLint (touched files) | `npx eslint …` (listed Phase A files) | **PASS** (exit 0) |
| TypeScript | `npx tsc --noEmit -p tsconfig.json` | **PASS** |
| Production build | `npm run build` | **FAIL** — `PrismaClientKnownRequestError`: column `Product.offeringProfile` does not exist in **local** DB (pre-existing schema drift; not introduced by Phase A; migrations not authorized) |
| Unit/integration suite | None dedicated in repo for storefront SEO | N/A |
| Live route redirects on keyon.vn | — | **SKIPPED** (no deploy) |
| Live category H1 on keyon.vn | — | **SKIPPED** (no deploy) |

---

## 9. Remaining limitations and risks

1. **Prod unchanged until deploy** — Owner must authorize redeploy for A1–A4 to affect keyon.vn.  
2. **Prod CMS `footer.json`** may still store `/knowledge/news`; runtime remap covers it after deploy. Syncing VPS CMS file is optional hygiene.  
3. **Local build blocked** by DB/schema mismatch — cannot locally smoke `next start` redirects/H1 without fixing DB outside Phase A scope.  
4. **Shop sidebar labels** now match Baseline category names; **primary mega** (`ia.ts`) still uses older wording until Phase B (intentional).  
5. GSC/backlink review for Knowledge redirects — recommended after deploy (Baseline §5).

---

## 10. Confirmation — Phase B–F not implemented

- No mega/menu label changes in `ia.ts`.  
- No Solutions/Business/Services content rewrites.  
- No catalog/`categoryKey` remaps, brand noindex, or PDP template work.  
- No URL renames for products/services.  
- No schema migrations.  
- **No production deploy.**

---

## 11. Git

| Item | Value |
|------|-------|
| Branch | `main` |
| Baseline parent | `207d37b` |
| Phase A commit | `1505ac2` (impl) · tip `604e483` (report hash note) |

---

## Owner decisions required

1. **Authorize production deploy** of this Phase A commit (redirects + H1 + footer remap + sitemap).  
2. Optionally sync VPS `footer.json` to replace stored `/knowledge/news` (runtime remap already safe).  
3. Approve start of **Phase B** only after reviewing live smoke on keyon.vn.

**STOP — Phase B not started.**

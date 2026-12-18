# KEYON — Phase A Hotfix 1 Report

**Status:** `HOTFIX_1_READY_AWAITING_OWNER_DEPLOY_APPROVAL`  
**Date:** 2026-12-18  
**Prod baseline (still live):** `6ee2b61`  
**Hotfix commit:** *(filled after commit)*  
**Deploy:** **Not executed** — waiting for Owner authorization  

---

## 1. Summary

| Task | Result |
|------|--------|
| Global footer remap via `get-storefront-chrome.ts` | **Implemented** — shared helper |
| Shared remap helper | **`legacy-knowledge-urls.ts`** used by chrome + home sanitize |
| Trailing-slash one-hop | **Not achievable safely** without global Next slash policy — documented; middleware + config kept as defense in depth |
| Regression (local rehearsal) | Labels/H1/sitemap/remap **PASS**; non-slash redirects one-hop **PASS** |
| Production deploy | **Not done** |

---

## 2. Files changed

| File | Change |
|------|--------|
| `web/src/storefront/lib/legacy-knowledge-urls.ts` | **New** — `remapLegacyKnowledgeHref()` |
| `web/src/storefront/content/get-storefront-chrome.ts` | Apply remap to footer column hrefs; cache key `storefront-chrome-v2` |
| `web/src/storefront/content/get-home-content.ts` | Use shared helper (same mapping as Phase A) |
| `web/src/middleware.ts` | Scoped 308 for `/knowledge` and `/knowledge/news` (± slash) before admin/API gates; matcher extended |
| `web/next.config.ts` | Unchanged (redirects already present) |
| `web/scripts/phase-a-hygiene-exit.ts` | Assert shared remap helper |
| `docs/website-audit/KEYON_PHASE_A_HOTFIX_1_REPORT.md` | This report |

**Not touched:** `ia.ts`, catalog, Prisma, Phase B–F.

---

## 3. Task 1 — Footer remap (before / after)

**Path:** Storefront `layout.tsx` → `getStorefrontChrome()` → `SiteFooter` columns.

| Before (prod `6ee2b61`) | After (hotfix code) |
|-------------------------|---------------------|
| CMS `/knowledge/news` emitted as-is in global footer | Remapped to `/kien-thuc/tin-tuc` at chrome load |
| Remap only in `sanitizeFooterColumns` (home content) | Shared helper in chrome + home |

Mapping:

- `/knowledge` → `/kien-thuc`  
- `/knowledge/news` → `/kien-thuc/tin-tuc`  

Unrelated footer links unchanged.

---

## 4. Task 2 — Trailing slash (before / after)

| URL | Before (prod) | After hotfix (local `next start`) | One-hop? |
|-----|---------------|-----------------------------------|----------|
| `/knowledge` | 308 → `/kien-thuc` | 308 → `/kien-thuc` | **Yes** |
| `/knowledge/` | 308 → `/knowledge` then hub | 308 → `/knowledge` (Next built-in strip) | **No** |
| `/knowledge/news` | 308 → `/kien-thuc/tin-tuc` | 308 → `/kien-thuc/tin-tuc` | **Yes** |
| `/knowledge/news/` | 308 → `/knowledge/news` then news | 308 → `/knowledge/news` | **No** |

**Limitation:** With default `trailingSlash: false`, Next.js normalizes `…/` → non-slash **before** middleware/`redirects()` can send the client to the final Knowledge destination. Achieving a true one-hop for slash variants requires `skipTrailingSlashRedirect` (or equivalent **global** slash policy), which Hotfix 1 forbids.

**Decision:** Leave slash-variant multi-hop unchanged; keep `next.config` + scoped middleware for correct final destinations without loops.

---

## 5. Tests executed

| Test | Result |
|------|--------|
| `npx tsx scripts/phase-a-hygiene-exit.ts` | **PASS** (incl. remap asserts) |
| ESLint (touched files) | **PASS** |
| `npx tsc --noEmit` | **PASS** |
| Isolated Postgres + `prisma migrate deploy` (throwaway only) | **PASS** |
| `npm run build` (rehearsal DB) | **PASS** |
| Local redirect smoke (no auto-follow) | Non-slash **one-hop OK**; slash variants still strip-first |
| Seven category H1 + BreadcrumbList | **PASS** |
| Sitemap unique (rehearsal) | **PASS** (66/66, 0 dupes) |
| Remap simulation (footer-like links) | legacy_left **false** |
| Production deploy / live homepage | **Not run** |

Throwaway container `keyon-phase-a-hotfix-pg` removed after tests. **No prod DB / no local migrate.**

---

## 6. Regression checklist (code / rehearsal)

| Item | Status |
|------|--------|
| `/knowledge` → `/kien-thuc` | OK (rehearsal) |
| `/knowledge/` → final hub (possibly via strip) | OK destination; not one-hop |
| `/knowledge/news` → `/kien-thuc/tin-tuc` | OK |
| `/knowledge/news/` | OK destination; not one-hop |
| Homepage footer zero `/knowledge` | **Pending live verify after deploy** (code path fixed) |
| Category H1/canonical/BCLD | Unchanged / OK in rehearsal |
| Sitemap uniqueness | OK in rehearsal |
| `/products/cloud-server` | Not modified |

---

## 7. Deploy notes (for Owner)

When authorized, use **no-migrate** redeploy (same as Phase A):

- Do **not** run stock `redeploy.sh` (`prisma migrate deploy`).  
- Reset/build/restart at the hotfix commit.  
- Smoke: homepage footer `legacy_knowledge_href=0`; four Knowledge URL variants; categories; sitemap; health; `/products/cloud-server`.

---

## 8. Explicit confirmations

| Constraint | Honored |
|------------|---------|
| No migration / schema / prod DB writes | Yes |
| No Phase B–F / menu / catalog / URL renames | Yes |
| No production deploy in this step | Yes |

**STOP — awaiting Owner deploy approval for Hotfix 1.**

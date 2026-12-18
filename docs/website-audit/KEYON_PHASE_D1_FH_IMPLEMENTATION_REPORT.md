# KEYON — Phase D1-FH Implementation Report

**Footer label consistency hotfix (code-only)**  
**Date (local):** 2026-12-18  
**Site reference:** https://keyon.vn  

---

## 1. Verdict

**`FH_COMPLETE`**

Local code hotfix is implemented, tested, and committed. Global storefront chrome and homepage footer loaders now share one pure normalizer so legacy CMS label `Dịch vụ triển khai` for `/business/implementation` renders as `Hỗ trợ bàn giao license` at runtime.

**Production deploy: NOT performed** (Owner authorization: code-only; wait for explicit deploy approval).

---

## 2. Root cause

Footer data is loaded on two paths:

| Surface | Loader | Footer consumer |
|---------|--------|-----------------|
| Most storefront pages | `get-storefront-chrome.ts` | `(storefront)/layout.tsx` → `SiteFooter` |
| Auth layout (+ home page content) | `get-home-content.ts` | `(auth)/layout.tsx` / home page |

Phase D1 added label remapping only inside `sanitizeFooterColumns` in `get-home-content.ts`.  
`get-storefront-chrome.ts` remapped legacy Knowledge **hrefs** via `remapLegacyKnowledgeHref` but **did not** remap the Business handover **label**.

Production CMS `footer.json` (VPS, gitignored) still persists label `Dịch vụ triển khai` for href `/business/implementation`. Layout chrome therefore showed the legacy string after D1 deploy (`DEPLOYED_WITH_LIMITATIONS`).

No production CMS/DB change was required for this hotfix — runtime normalization is sufficient and was the authorized approach.

---

## 3. Before / after footer data flow

### Before (D1)

```
CMS footer.json (legacy label)
        │
        ├─► get-home-content.sanitizeFooterColumns
        │         └─ inline remap → "Hỗ trợ bàn giao license"  ✓ (auth/home path)
        │
        └─► get-storefront-chrome (layout)
                  └─ href remap only → label still "Dịch vụ triển khai"  ✗
```

### After (D1-FH)

```
CMS footer.json (legacy or correct label)
        │
        ├─► get-home-content.sanitizeFooterColumns
        │         └─ normalizeBusinessImplementationFooterLabel()  ✓
        │
        └─► get-storefront-chrome (layout)
                  └─ normalizeFooterLink() → same rules  ✓

Shared module: web/src/storefront/lib/footer-link-normalize.ts
```

Cache keys bumped so future deploy invalidates stale chrome/home payloads:

- `storefront-chrome-v2` → `storefront-chrome-v3`
- `storefront-home-content-v9` → `storefront-home-content-v10`

---

## 4. Files changed

| File | Change |
|------|--------|
| `web/src/storefront/lib/footer-link-normalize.ts` | **Added** — pure normalizer |
| `web/src/storefront/content/get-storefront-chrome.ts` | Wire `normalizeFooterLink`; cache v3 |
| `web/src/storefront/content/get-home-content.ts` | Replace inline remap with shared fn; cache v10 |
| `web/scripts/phase-d1-fh-exit.ts` | **Added** — FH exit assertions |
| `docs/website-audit/KEYON_PHASE_D1_FH_IMPLEMENTATION_REPORT.md` | **Added** — this report |

No migration, seed, schema, CMS VPS JSON, sitemap, nav structure, or URL changes.

---

## 5. Normalization strategy

Shared pure functions in `footer-link-normalize.ts`:

- `normalizeBusinessImplementationFooterLabel(href, label)`
- `normalizeFooterLink(link)` (preserves href; normalizes label)

| CMS input label | Href | Runtime footer label |
|-----------------|------|----------------------|
| `Dịch vụ triển khai` | `/business/implementation` | `Hỗ trợ bàn giao license` |
| Spacing variants of that exact phrase | `/business/implementation` | `Hỗ trợ bàn giao license` |
| `Hỗ trợ bàn giao license` | `/business/implementation` | unchanged |
| Any other label | `/business/implementation` | preserved |
| Legacy phrase on **other** hrefs | e.g. `/services/...` | preserved (no remap) |

Narrower than D1’s `/triển\s*khai/i` on the implementation href (avoids remapping unrelated “triển khai …” labels on that path). Unrelated CMS/FAQ/Services copy is untouched.

---

## 6. Test results

```
npx tsx scripts/phase-d1-fh-exit.ts  → PASS (assertions 1–8)
npx tsx scripts/phase-d1-exit.ts     → OK (Phase D1 regression)
```

FH coverage:

1. Legacy label normalized  
2. Correct label unchanged  
3. Unrelated labels unchanged (incl. wrong-href legacy phrase + FAQ-like string)  
4. Href preserved  
5. Column ordering / unrelated links preserved  
6. Both loaders import shared module; no duplicate inline remap; chrome cache v3  
7. No accidental global replace (FAQ, Business hub, Implementation landing, Services hub)  
8. Spacing variant of legacy phrase  

---

## 7. Build and type-check results

| Check | Result |
|-------|--------|
| ESLint (changed files, `--max-warnings 0`) | PASS |
| `npx tsc --noEmit` | PASS |
| `npm run build` (Next.js 15.5.24 turbopack) | PASS |

Pre-existing unused-var / `<img>` warnings elsewhere; none introduced by FH files.

---

## 8. Regression results (static / code)

| Area | Result |
|------|--------|
| Homepage FAQ handover label | Unchanged (`FaqHomeSection`) |
| Business hub handover card | Unchanged (`BusinessHubLanding`) |
| `/business/implementation` title / CTA | Unchanged (quote-only; no SKU CTA) |
| Footer URL | Still `/business/implementation` |
| Mega menu six-group | Untouched |
| Sitemap / canonical | Untouched |
| Solutions → Services links | Phase D1 exit PASS |
| Services hub “Dịch vụ triển khai và quản lý…” | Preserved (not globally replaced) |

Live production HTML was **not** re-fetched for this FH (no deploy).

---

## 9. Git branch and commit SHA

| Item | Value |
|------|--------|
| Branch | `main` |
| Starting local tip (pre-FH) | `9df68d86d72366a1827ea6cca7a50053fa5a1ab7` (D1 deploy report) |
| Production baseline (unchanged) | `c148aa6409748aa5b9d75ccd66d9d97137a66a58` |
| FH implementation commit | `8338716ae0bd677dfc7ff69e685fe536a3d12d29` (`8338716`) |

---

## 10. Confirmation (constraints)

| Constraint | Result |
|------------|--------|
| Production deploy | **NO** |
| Production DB writes | **NONE** |
| Migration | **NO** |
| Seed | **NO** |
| CMS VPS JSON modification | **NO** |
| Schema / SKU / URL / redirect / robots / sitemap | **NO** |
| Phase E/F | **NOT started** |

---

## 11. Remaining limitations

1. **Production still on `c148aa6`** until Owner authorizes deploy of this FH commit — live footer may still show legacy label until then.  
2. **CMS `footer.json` on VPS** may still store the legacy string; runtime remap hides it. Optional later Admin/CMS edit is cosmetic hygiene, not required for correct UX after FH deploy.  
3. **Auth layout** uses `getHomeContent` footer (already remapped since D1); storefront layout uses chrome (fixed in FH). Both now share the same rules.  
4. After future FH deploy, allow up to ~60s `unstable_cache` revalidate (or process restart) for chrome key `v3` to dominate.

---

## 12. Rollback instructions

If FH commit must be reverted before/after a future deploy:

```bash
git revert <FH_COMMIT_SHA>
# or reset to previous tip 9df68d8… only with Owner approval
```

No DB/migrate/seed rollback needed (code-only).

---

## 13. STOP — Owner Review

- Do **not** deploy without explicit Owner authorization.  
- Do **not** modify Production CMS/DB.  
- Do **not** start Phase E/F.  

Awaiting Owner decision on production deploy of this hotfix.

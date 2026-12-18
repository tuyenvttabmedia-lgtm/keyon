# KEYON — Phase D1-FH Production Deploy Report

**Final verdict:** `DEPLOYED`  
**Date (UTC):** 2026-12-18  
**Site:** https://keyon.vn  

---

## 1. Final verdict

**`DEPLOYED`**

Exact approved FH commit is live. Footer label for `/business/implementation` is **Hỗ trợ bàn giao license** on all sampled storefront routes (desktop HTML + mobile accordion). No migration, DB write, seed, or CMS VPS JSON modification.

---

## 2. Previous and deployed SHA

| Role | Full SHA | Short |
|------|----------|--------|
| Previous production | `c148aa6409748aa5b9d75ccd66d9d97137a66a58` | `c148aa6` (Phase D1) |
| Deployed (authorized) | `8338716ae0bd677dfc7ff69e685fe536a3d12d29` | `8338716` (Phase D1-FH) |

Post-deploy VPS: `git rev-parse HEAD` → `8338716…` **Match.**

Docs tip `e5484e8` was **not** deployed (Owner: exact FH code commit only).

---

## 3. Deployment timestamp

| Event | UTC |
|-------|-----|
| Deploy start | `2026-12-18T09:48:43Z` |
| Deploy end / health | `2026-12-18T09:49:54Z` |

Script: `%TEMP%\keyon-ssh-deploy\redeploy-phase-d1-fh-no-migrate.sh` via `ssh-ovh-ts.js`.

---

## 4. Constraints confirmation

| Constraint | Result |
|------------|--------|
| Migration | **NO** (`MIGRATE_EXECUTED=no`) |
| DB writes | **NONE** (`DB_WRITE_EXECUTED=no`) |
| Seed | **NO** (`SEED_EXECUTED=no`) |
| CMS VPS JSON modification | **NO** (`CMS_VPS_JSON_MODIFICATION=no`) |
| Schema / SKU / URL / sitemap / robots | **NO** |

---

## 5. Pre-deploy baseline

| Check | Result |
|-------|--------|
| Prod HEAD before | `c148aa6` (exact) |
| Target | `8338716` (exact) |
| Health pre | healthy @ `2026-12-18T09:48:43.656Z` |
| pm2 | keyon-web + keyon-worker online |
| Rollback target | `c148aa6409748aa5b9d75ccd66d9d97137a66a58` |

---

## 6. Infrastructure post-deploy

| Check | Result |
|-------|--------|
| Local `/api/health` | healthy @ `2026-12-18T09:49:54.467Z` |
| Public `/api/health` | healthy |
| pm2 `keyon-web` | online |
| pm2 `keyon-worker` | online |
| Tree markers | `footer-link-normalize` in chrome + home; cache `storefront-chrome-v3`, `storefront-home-content-v10` |

---

## 7. Footer verification by route

Expected: footer `<a href="/business/implementation">` label = **Hỗ trợ bàn giao license**; no legacy label on that href.

| Route | HTTP | Footer label | Legacy on impl href |
|-------|------|--------------|---------------------|
| `/` | 200 | Hỗ trợ bàn giao license | No |
| `/solutions` | 200 | Hỗ trợ bàn giao license | No |
| `/solutions/microsoft-365-office` | 200 | Hỗ trợ bàn giao license | No |
| `/solutions/cloud` | 200 | Hỗ trợ bàn giao license | No |
| `/solutions/security` | 200 | Hỗ trợ bàn giao license | No |
| `/solutions/backup` | 200 | Hỗ trợ bàn giao license | No |
| `/business` | 200 | Hỗ trợ bàn giao license | No |
| `/business/implementation` | 200 | Hỗ trợ bàn giao license | No |
| `/business/subscriptions` | 200 | Hỗ trợ bàn giao license | No |
| `/business/contracts` | 200 | Hỗ trợ bàn giao license | No |
| `/services` | 200 | Hỗ trợ bàn giao license | No |
| `/products/windows-11-pro` | 200 | Hỗ trợ bàn giao license | No |
| `/products/cloud-server` | 200 | Hỗ trợ bàn giao license | No |
| `/products/acronis-cyber-protect-cloud` | 200 | Hỗ trợ bàn giao license | No |

**PASS** on all listed routes.

---

## 8. Cache / runtime verification

| Check | Result |
|-------|--------|
| `get-storefront-chrome` imports shared normalizer | Yes |
| `get-home-content` imports shared normalizer | Yes |
| Cache keys | `storefront-chrome-v3`, `storefront-home-content-v10` |
| Stale chrome after pm2 restart | Not observed (fresh HTML shows new label) |
| CMS VPS JSON edited | **No** |

Persisted CMS (read-only):

```
CMS_PATH=/opt/keyon/web/data/cms/footer.json
CMS_IMPL_LINKS=[{"href":"/business/implementation","label":"Dịch vụ triển khai"}]
CMS_MTIME=2026-10-28T03:46:04.000Z
```

Runtime remap correctly hides the legacy persisted string. Optional Admin/CMS hygiene remains deferred (not required for UX).

---

## 9. Desktop / mobile

| Surface | Result |
|---------|--------|
| Desktop HTML (14 routes) | Footer correct; href preserved |
| Desktop homepage a11y snapshot | Footer link **Hỗ trợ bàn giao license** → `/business/implementation` |
| Mobile ~390 | Menu collapsed; footer accordion **Doanh nghiệp** expands to same correct label + href |
| Overflow / broken footer links | None observed on verified pages |

---

## 10. Regression results

| Check | Result |
|-------|--------|
| Implementation title | `Hỗ trợ bàn giao license \| KEYON` |
| Quote CTA `intent=implementation` | Present |
| Handover SKU CTA | Absent |
| BreadcrumbList on implementation | Present |
| Homepage FAQ link label | Hỗ trợ bàn giao license |
| Business hub | Hỗ trợ bàn giao license |
| Services hub phrase “Dịch vụ triển khai và quản lý…” | **Preserved** (not globally replaced) |
| Mega menu 6 groups | PASS |
| Sitemap total | 89 |
| Canonical samples | self (`/solutions/security`, `/business/implementation`, `/products/windows-11-pro`) |
| `/knowledge` | HTTP **308** |
| Categories / products / solutions / business / services / faq | 200 |

---

## 11. Remaining limitations

1. CMS `footer.json` still stores legacy label (runtime-normalized only).  
2. Handover SKU intentionally absent (D1-OD1).  
3. Docs tip `e5484e8` not on prod (by design).  
4. Catalog thinness / Phase C limitations unchanged (out of FH scope).

---

## 12. Rollback target

```
git -C /opt/keyon fetch origin
git -C /opt/keyon reset --hard c148aa6409748aa5b9d75ccd66d9d97137a66a58
# then rebuild web + pm2 restart (same no-migrate process)
```

No DB/migrate rollback required.

---

## 13. STOP note

Production remains on **`8338716`**. No further deploy without separate Owner authorization.

# KEYON — Phase A Production Deploy Report

**Final status:** `DEPLOYED_WITH_LIMITATIONS`  
**Site:** https://keyon.vn  
**Date:** 2026-12-18 (UTC)  
**Authorized commit:** `6ee2b61`  
**Implementation commit:** `1505ac2` (included)  
**Phase B+:** **Not started**

---

## 1. Deployment status

| Item | Value |
|------|-------|
| Status | **DEPLOYED_WITH_LIMITATIONS** |
| Deployed HEAD | `6ee2b6159d5cbe53d744fb98ad7314e950b1a6fa` (`6ee2b61`) |
| Previous prod HEAD | `0d64aa6cea0c0d62b3eb1240e022b7e2289c0562` (`0d64aa6`) |
| Method | Custom `redeploy-phase-a-no-migrate.sh` via `ssh-ovh-ts.js` |
| Standard `redeploy.sh` | **Not used** (contains `npx prisma migrate deploy`) |
| Migrations executed | **`no`** (`MIGRATE_EXECUTED=no`) |
| Rollback | Not required |

---

## 2. Exact deployed commit

```
6ee2b61 Add Phase A pre-deploy readiness report.
```

Verified on VPS: `HEAD_MATCH_AUTHORIZED=yes`.

Runtime Phase A code ≡ `1505ac2` (`web/` unchanged after that commit).

---

## 3. Confirmation — no migration

1. Inspected `%TEMP%\keyon-ssh-deploy\redeploy.sh` → contains `npx prisma migrate deploy`.  
2. **Did not run** that script.  
3. Used `redeploy-phase-a-no-migrate.sh` which explicitly skips Prisma migrate (`MIGRATE_SKIPPED=1`).  
4. Deploy log ends with `MIGRATE_EXECUTED=no`.  
5. No schema changes, no DB writes beyond normal app traffic.

---

## 4. Pre-deploy checks

| Check | Result |
|-------|--------|
| Local branch / clean tree | `main`, clean (at check time) |
| `6ee2b61` exists | Yes |
| `web/` identical `1505ac2`…`6ee2b61` | Yes (empty diff) |
| Redeploy helper inspected | Yes — migrate present → blocked standard path |
| No-migrate path prepared | Yes |
| Previous prod version recorded | `0d64aa6` |
| Prod pre-deploy health | healthy |

---

## 5. Deployment logs / timestamps

| Event | UTC |
|-------|-----|
| `PHASE_A_DEPLOY_START` | `2026-12-18T06:41:34Z` |
| `PHASE_A_DEPLOY_END` | `2026-12-18T06:43:32Z` |
| Duration | ~2 minutes |
| `npm ci` + `npm run build` | Success |
| `pm2 restart keyon-web keyon-worker` | Success |
| Localhost health after restart | `{"status":"healthy",...}` |
| Marker | `REDEPLOY_PHASE_A_NO_MIGRATE_OK` |

SSH helper: `ssh-ovh-ts.js` (key + keyboard-interactive fallback). Host: Tailscale `100.83.138.115`.

---

## 6. Redirect smoke results

| URL | Status | Location | Pass? |
|-----|--------|----------|-------|
| `/knowledge` | **308** | `/kien-thuc` | **Yes** |
| `/knowledge/` | **308** | `/knowledge` (Next trailing-slash normalize) | **Partial** — multi-hop then to `/kien-thuc` |
| `/knowledge/news` | **308** | `/kien-thuc/tin-tuc` | **Yes** |
| `/knowledge/news/` | **308** | `/knowledge/news` (slash strip first) | **Partial** — multi-hop |
| Dest `/kien-thuc` | 200 | — | Yes |
| Dest `/kien-thuc/tin-tuc` | 200 | — | Yes |

Note: Next.js `permanent: true` emits **308** (same as existing `/dich-vu`), not classic 301.

---

## 7. Seven-category H1 / canonical / breadcrumb

All **HTTP 200**.

| Path | H1 | Canonical | BreadcrumbList |
|------|----|-----------|----------------|
| `/categories/windows` | Windows & Hệ điều hành | `https://keyon.vn/categories/windows` | Yes |
| `/categories/office` | Microsoft 365 & Office | `https://keyon.vn/categories/office` | Yes |
| `/categories/security` | Bảo mật máy tính | `https://keyon.vn/categories/security` | Yes |
| `/categories/backup` | Backup & Storage | `https://keyon.vn/categories/backup` | Yes |
| `/categories/adobe` | Adobe Creative | `https://keyon.vn/categories/adobe` | Yes |
| `/categories/autodesk` | Autodesk | `https://keyon.vn/categories/autodesk` | Yes |
| `/categories/cloud` | VPS & Máy chủ | `https://keyon.vn/categories/cloud` | Yes |

---

## 8. Sitemap validation

| Assertion | Result |
|-----------|--------|
| Total / unique | **93 / 93** |
| Duplicates | **0** |
| `/categories` hub count | **1** |
| `/products` hub present | **Yes** |
| Legacy `/knowledge` URLs | **0** |
| Brand URLs retained | **11** (`/brands/…`) |

---

## 9. Footer and health

### Health

`GET https://keyon.vn/api/health` → **200** `{"status":"healthy",...}`

### Footer / homepage Knowledge links

| Assertion | Result |
|-----------|--------|
| `/kien-thuc` links present | **Yes** (13 hrefs including articles + `/kien-thuc/tin-tuc`) |
| Legacy `/knowledge` href | **Still 1** — footer “Tin tức” → `/knowledge/news` |

**Root cause (verified on VPS):** Storefront layout footer is loaded via `get-storefront-chrome.ts`, which **does not** apply the Phase A remap. Remap exists only in `get-home-content.ts` → `sanitizeFooterColumns` (used by home *page content* / auth layout, not the global chrome footer).

Clicking the leftover link still **308 → `/kien-thuc/tin-tuc`** (not a hard 404).

**Not fixed in this deploy** (authorized artifact was frozen at `6ee2b61`). Recommend Owner-approved Phase A hotfix: apply the same `/knowledge*` remap in `get-storefront-chrome.ts` (and optionally update VPS `footer.json`).

---

## 10. Regression

| Check | Result |
|-------|--------|
| Homepage | 200, KEYON content |
| `/products` | 200 |
| `/products/cloud-server` | 200, title **VPS Linux**, slug unchanged |
| `/login` | 200 |
| `/account` | 307 (auth redirect — expected) |
| Checkout routes | Not exercised end-to-end; no deploy changes to checkout code |
| PM2 `keyon-web` / `keyon-worker` | online after restart |

---

## 11. Rollback information

| Item | Value |
|------|-------|
| Rollback needed? | **No** |
| Previous artifact | `0d64aa6` |
| Rollback method (if needed) | Same no-migrate script with `DEPLOY_COMMIT=0d64aa6`: fetch, `git reset --hard`, `npm ci`, **no migrate**, `npm run build`, `pm2 restart` |
| DB rollback | **N/A** (no migrate) |

---

## 12. Remaining limitations

1. **Footer chrome** still emits one `/knowledge/news` href (remap gap in `get-storefront-chrome.ts`). Mitigated by 308 redirect.  
2. **Trailing-slash** Knowledge URLs take a Next slash-normalization hop before the destination redirect.  
3. Prod jumped from `0d64aa6` → `6ee2b61` (many commits between); only Phase A was *authorized*, but the git tip includes all intermediate `main` history up to `6ee2b61` (expected with `reset --hard` to that commit).  
4. Standard `redeploy.sh` remains unsafe for “no migrate” policy until updated/split.

---

## Explicit confirmations

| Constraint | Honored? |
|------------|----------|
| No DB migration | **Yes** |
| No schema change | **Yes** |
| No Phase B–F | **Yes** |
| No menu/`ia.ts` changes in this deploy | **Yes** (code already frozen) |
| No catalog/SKU/URL renames | **Yes** |
| STOP after verification | **Yes** |

**Owner next:** Review limitations; optionally authorize a small Phase A hotfix for chrome footer remap. **Do not start Phase B until Owner says so.**

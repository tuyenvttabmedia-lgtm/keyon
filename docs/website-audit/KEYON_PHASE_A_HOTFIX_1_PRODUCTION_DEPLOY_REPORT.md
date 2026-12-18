# KEYON — Phase A Hotfix 1 Production Deploy Report

**Final status:** `HOTFIX_1_DEPLOYED_AND_VERIFIED`  
**Site:** https://keyon.vn  
**Date:** 2026-12-18 (UTC)  

---

## 1. Heads

| Role | Commit |
|------|--------|
| Previous production | `6ee2b61` (`6ee2b6159d5cbe53d744fb98ad7314e950b1a6fa`) |
| Deployed (authorized) | **`6be5a48`** (`6be5a48888aa230cf97357616a4f8fb24c46d87c`) |
| Docs tip (not deployed) | `d50cdd2` (report hash only; runtime identical to `6be5a48` for `web/`) |

Post-deploy VPS verify: `PROD_SHORT=6be5a48`, health healthy.

---

## 2. Deployment method

| Item | Value |
|------|-------|
| Helper | `ssh-ovh-ts.js` |
| Script | `redeploy-hotfix1-no-migrate.sh` (TEMP deploy helper) |
| Standard `redeploy.sh` | **Not used** (contains `prisma migrate deploy`) |
| Sequence | env sync → `git fetch` → `git reset --hard 6be5a48` → `npm ci` → **no migrate** → `npm run build` → `pm2 restart keyon-web keyon-worker` → health |
| `MIGRATE_EXECUTED` | **`no`** |
| Marker | `REDEPLOY_HOTFIX1_NO_MIGRATE_OK` |

### Timestamps (UTC)

| Event | Time |
|-------|------|
| `HOTFIX1_DEPLOY_START` | `2026-12-18T06:55:16Z` |
| `HOTFIX1_DEPLOY_END` | `2026-12-18T06:56:25Z` |

### Pre-deploy checks

| Check | Result |
|-------|--------|
| Prod HEAD was `6ee2b61` | Yes |
| `6be5a48` available after fetch | Yes |
| `web/` diff vs baseline | Hotfix 1 only (5 files) |
| Extra commits in range | Docs reports only (Phase A deploy/readiness/hotfix docs) — no unexpected runtime |
| Rollback target | `6ee2b61` (same no-migrate method) |

---

## 3. Build / PM2

| Step | Result |
|------|--------|
| `npm ci` | Success |
| `npm run build` | Success |
| `pm2 restart keyon-web keyon-worker` | Success — both **online** |
| Localhost `/api/health` after restart | healthy |
| Public `/api/health` | 200 healthy |

---

## 4. Production smoke — footer

Homepage HTML (`?cb=` cache-bust, `Cache-Control: no-cache`):

| Metric | Result |
|--------|--------|
| `legacy_knowledge_href` | **0** |
| `href="/kien-thuc/tin-tuc"` count | **2** |

No footer (or page) href to `/knowledge`, `/knowledge/`, `/knowledge/news`, `/knowledge/news/`.

Desktop/mobile: same `SiteFooter` + chrome data path (accordion vs columns) — single HTML source verified.

---

## 5. Production smoke — redirects

| URL | Status | Location | Notes |
|-----|--------|----------|-------|
| `/knowledge` | **308** | `/kien-thuc` | Pass |
| `/knowledge/news` | **308** | `/kien-thuc/tin-tuc` | Pass |
| `/knowledge/` | **308** | `/knowledge` | Multi-hop accepted (Next slash normalize) |
| `/knowledge/news/` | **308** | `/knowledge/news` | Multi-hop accepted |

Destinations `/kien-thuc` and `/kien-thuc/tin-tuc` remain 200 (established prior).

---

## 6. Production smoke — regression

### Categories (all HTTP 200)

| Path | H1 OK | Canonical OK | BreadcrumbList |
|------|-------|--------------|----------------|
| `/categories/windows` | Yes | Yes | Yes |
| `/categories/office` | Yes | Yes | Yes |
| `/categories/security` | Yes | Yes | Yes |
| `/categories/backup` | Yes | Yes | Yes |
| `/categories/adobe` | Yes | Yes | Yes |
| `/categories/autodesk` | Yes | Yes | Yes |
| `/categories/cloud` | Yes | Yes | Yes |

### Other

| Check | Result |
|-------|--------|
| Sitemap | 200; **93** unique; **0** dupes; **0** `/knowledge` |
| `/api/health` | 200 healthy |
| Homepage | 200 |
| `/products` | 200 |
| `/products/cloud-server` | 200, title **VPS Linux** |

---

## 7. Failures / rollback

| Item | Value |
|------|-------|
| Critical failures | **None** |
| Rollback executed | **No** |
| Rollback procedure (unused) | No-migrate reset to `6ee2b61` + build + pm2 restart |

---

## 8. Remaining limitations

1. Trailing-slash Knowledge URLs still take a Next normalize hop (accepted by Owner; no global slash policy change).  
2. Prod tip is `6be5a48` (not docs-only `d50cdd2`) — intentional per authorization.

---

## 9. Stop

**HOTFIX 1 DEPLOYED, AWAITING OWNER REVIEW.**

No Phase B. No further deploys without Owner authorization.

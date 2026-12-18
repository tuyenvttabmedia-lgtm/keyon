# KEYON — Phase B Production Deploy Report

**Final verdict:** `DEPLOYED_WITH_LIMITATIONS`  
**Date (UTC):** 2026-12-18  
**Site:** https://keyon.vn  

---

## 1. Owner authorization and scope

| Item | Value |
|------|--------|
| Authorization | Owner APPROVED — Phase B production deployment |
| Scope | Phase B Navigation & IA only |
| Mode | **NO-MIGRATE** |
| Forbidden | Prisma migrate, Phase C–F, URL/SEO rewrites, unapproved code changes |

---

## 2. Previous production commit

`6be5a48888aa230cf97357616a4f8fb24c46d87c` (`6be5a48` — Phase A Hotfix 1)

Verified on VPS `/opt/keyon` immediately before deploy.

---

## 3. Authorized target commit

`9e5bd2b9852204e40d0b8faa72468c77726efa97` (`9e5bd2b` — Implement Phase B navigation IA per baseline)

Contains: `web/src/storefront/nav/ia.ts`, `SiteHeader.tsx` active states, `phase-b-nav-exit.ts`, Phase B implementation report.

**Note:** `origin/main` also has docs-only follow-up `d2f4283` (report hash line). Per authorization, production was reset to **exactly** `9e5bd2b`, not `origin/main` HEAD.

---

## 4. Actual deployed commit

`9e5bd2b9852204e40d0b8faa72468c77726efa97`

Post-deploy VPS check: `git rev-parse HEAD` → matches authorized SHA. **No STOP.**

---

## 5. Deployment timestamp

| Event | UTC |
|-------|-----|
| Deploy start | `2026-12-18T07:20:43Z` |
| Deploy end / health | `2026-12-18T07:21:51Z` |

---

## 6. Deployment commands and procedure

Script: `%TEMP%\keyon-ssh-deploy\redeploy-phase-b-no-migrate.sh`  
Runner: `node %TEMP%\keyon-ssh-deploy\ssh-ovh-ts.js --file …`

Procedure (VPS `/opt/keyon`):

1. Record `PREV_HEAD`
2. Copy `/opt/keyon/.env.production` → `web/.env`
3. `git fetch origin`
4. Resolve and **assert** commit == `9e5bd2b…`
5. `git reset --hard` to that commit
6. `cd web && npm ci`
7. **Skip** `prisma migrate deploy`
8. `npm run build`
9. `pm2 restart keyon-web keyon-worker && pm2 save`
10. `curl` local `/api/health`

**Not used:** `redeploy.sh` (contains `npx prisma migrate deploy`).

---

## 7. MIGRATE_EXECUTED=no evidence

Deploy log lines:

```
MIGRATE_SKIPPED=1
# Explicitly do NOT run: npx prisma migrate deploy
…
MIGRATE_EXECUTED=no
REDEPLOY_PHASE_B_NO_MIGRATE_OK
```

Script inspection before run: only comments / skip markers for migrate; no `prisma migrate` invocation.

No DB schema/data changes caused by this deployment.

---

## 8. Build and health-check results

| Check | Result |
|-------|--------|
| Pre-deploy local `phase-b-nav-exit` | PASS |
| Pre-deploy ESLint (`ia.ts`, `SiteHeader.tsx`) | PASS |
| Pre-deploy `tsc --noEmit` | PASS |
| Pre-deploy local `npm run build` (rehearsal DB) | PASS |
| Prod `npm ci` + `npm run build` | PASS |
| `/api/health` (localhost on VPS) | `{"status":"healthy",…}` @ `2026-12-18T07:21:51Z` |
| `/api/health` (public) | healthy after deploy |
| pm2 `keyon-web` / `keyon-worker` | online |

---

## 9. Desktop and mobile navigation QA

### Pre-deploy (local build :3112)

| Check | Result |
|-------|--------|
| Six primary groups | PASS |
| Mega children vs baseline (CDP) | PASS |
| by-need absent from mega | PASS |
| Mobile 6 accordion groups | PASS (prior Phase B + this session structure) |
| Keyboard: focus on trigger | PASS |
| Keyboard: activate opens mega | PASS |
| Keyboard: Escape closes mega | PASS |
| Keyboard: Tab through all 6 (`tabIndex` 0) | PASS (buttons focusable) |
| Hover: panel DOM child of `mouseenter` root | PASS (structure) |
| Hover: real pointer path trigger → panel without leave | **NOT fully verified** — automation mouseleave closes panel; synthetic `mouseover` does not drive React `onMouseEnter` |

### Production (https://keyon.vn)

| Check | Result |
|-------|--------|
| Six primary groups visible | PASS |
| Desktop mega labels/links vs baseline | PASS (CDP all 6) |
| Business “Hỗ trợ bàn giao license” | PASS |
| Services “Triển khai VPS & Máy chủ” | PASS |
| Product “VPS & Máy chủ” distinct | PASS |
| by-need absent desktop mega | PASS |
| Mobile hamburger + 6 accordions + labels | PASS |
| by-need absent mobile | PASS |
| Active: `/contact/quote` → Doanh nghiệp only | PASS |
| Horizontal overflow | No critical overflow observed at 1440 / 390 |
| Browser console critical errors | **Not exhaustively audited** (limitation) |

---

## 10. Production route smoke

All checked URLs returned **200** (BAD_COUNT=0), including:

- Hubs: `/products`, `/solutions`, `/business`, `/services`, `/kien-thuc`, `/support`
- 7 product categories
- 5 solution topics + `/solutions/by-need` (direct access kept)
- 6 Business destinations (incl. `/contact/quote`)
- 7 Services
- Knowledge + `/faq`
- Support + `/how-it-works` + `/contact`
- `/account/orders`, `/account/tickets` (200 with auth UI — not treated as failure)
- `/products/cloud-server` **200**
- Homepage `/` **200**

---

## 11. Phase A regression

| Check | Result |
|-------|--------|
| `/knowledge` → 308 `/kien-thuc` | PASS |
| `/knowledge/news` → 308 `/kien-thuc/tin-tuc` | PASS |
| `/knowledge/` → 308 `/knowledge` (then chain) | Known multi-hop (Hotfix 1 limitation) |
| Category H1 (`/categories/security` → Bảo mật máy tính) | PASS |
| Canonical `https://keyon.vn/categories/security` | PASS |
| BreadcrumbList JSON-LD present | PASS |
| Sitemap unique URLs | 93 URLs, **0 duplicates** |

---

## 12. Known limitations and unverified checks

1. Footer / homepage FAQ still label “Dịch vụ triển khai” for `/business/implementation` (out of Phase B scope).
2. Real continuous pointer hover into mega panel not proven under browser automation (structure + Escape/activate verified).
3. Exhaustive browser console scan not run.
4. Prod checkout intentionally at `9e5bd2b` while `origin/main` tip is `d2f4283` (docs-only). Next Owner deploy may choose to advance docs commit separately.
5. Knowledge trailing-slash multi-hop remains (Phase A known; not introduced by Phase B).

---

## 13. Rollback status

**Not executed.** No critical failure criteria met.

Rollback if needed:

```bash
# Via no-migrate style script resetting to 6be5a48
cd /opt/keyon
git fetch origin
git reset --hard 6be5a48888aa230cf97357616a4f8fb24c46d87c
cd web && npm ci && npm run build
# NO prisma migrate
sudo -u keyon bash -lc 'cd /opt/keyon/web && pm2 restart keyon-web keyon-worker && pm2 save'
```

---

## 14. Final verdict

**`DEPLOYED_WITH_LIMITATIONS`**

Phase B Navigation & IA is live on https://keyon.vn at authorized commit `9e5bd2b`, with `MIGRATE_EXECUTED=no`, health OK, mega/mobile/route smoke PASS, Phase A redirects/H1/sitemap intact. Limitations are documentation/footer chrome, hover automation gap, and known Knowledge trailing-slash hop — none blocked deploy.

---

## STOP

**STOP — WAIT FOR OWNER REVIEW.**

Do not start Phase C. Do not deploy further commits without separate Owner authorization.

# KEYON — Phase D1 Production Deploy Report

**Final verdict:** `DEPLOYED_WITH_LIMITATIONS`  
**Date (UTC):** 2026-12-18  
**Site:** https://keyon.vn  

---

## 1. Final verdict

**`DEPLOYED_WITH_LIMITATIONS`**

D1 is live at the exact authorized commit. Core storefront/SEO/featured-SKU/handover CTA checks pass. Limitation: CMS-driven footer chrome still renders the old label “Dịch vụ triển khai” because remapping lives in `get-home-content.ts` while layout footer uses `get-storefront-chrome.ts` (no DB write; deferred code fix — out of this deploy authorization).

---

## 2. Previous and deployed production commit SHA

| Role | Full SHA | Short |
|------|----------|--------|
| Previous production | `11d75619dc8eea60f0408c8f2498eba36d190365` | `11d7561` (Phase C1) |
| Deployed (authorized) | `c148aa6409748aa5b9d75ccd66d9d97137a66a58` | `c148aa6` |

Post-deploy VPS: `git rev-parse HEAD` → `c148aa6…` **Match. No STOP.**

Note: `origin/main` tip may include docs-only `4ce3b1d` after D1. Production remains pinned at **exactly** `c148aa6`.

---

## 3. Deployment timestamp

| Event | UTC |
|-------|-----|
| Deploy start | `2026-12-18T09:14:00Z` |
| Deploy end / health | `2026-12-18T09:15:08Z` |

---

## 4. Migration executed

**MUST / RESULT: NO**

```
MIGRATE_SKIPPED=1
MIGRATE_EXECUTED=no
```

Script did not invoke `prisma migrate deploy`, `migrate dev`, or `db push`.

---

## 5. Production DB writes

**MUST / RESULT: NONE**

```
DB_WRITE_SKIPPED=1
DB_WRITE_EXECUTED=no
```

No Product/Variant/Brand/categoryKey updates. Read-only Prisma SELECT used for verification only.

---

## 6. Seed executed

**MUST / RESULT: NO**

```
SEED_SKIPPED=1
SEED_EXECUTED=no
```

`catalog:ensure-service-sku` / prisma seed **not** run. Handover SKU remains **ABSENT** in production DB.

---

## 7. Infrastructure health results

| Check | Result |
|-------|--------|
| Local `/api/health` (deploy script) | `{"status":"healthy",…}` @ `2026-12-18T09:15:08.522Z` |
| Public `/api/health` | healthy @ `2026-12-18T09:15:26.279Z` |
| Homepage `/` | HTTP 200 |
| `/products` | HTTP 200 |
| pm2 `keyon-web` | online |
| pm2 `keyon-worker` | online |
| Startup logs | Next Ready (~630–650ms); pre-existing `.next` EACCES cache noise only |
| Unexpected migrate/write | None observed |

---

## 8. Handover and CMS footer verification

### `/business/implementation` (PASS for page itself)

| Check | Result |
|-------|--------|
| Title | `Hỗ trợ bàn giao license \| KEYON` |
| Visible breadcrumb | `Hỗ trợ bàn giao license` |
| H1 | `Hỗ trợ bàn giao và kích hoạt bản quyền` |
| Primary CTA | `/contact/quote?intent=implementation` (“Gửi yêu cầu bàn giao →”) |
| CTA to `/products/keyon-license-handover` | **Absent** |
| “Mua gói bàn giao” | **Absent** |
| BreadcrumbList JSON-LD | Present |
| Prod DB handover SKU | **ABSENT** (404 on PDP) |

### FAQ / Business hub page cards

| Surface | Label |
|---------|--------|
| Homepage FAQ | Contains **Hỗ trợ bàn giao license** |
| `/business` hub card | **Hỗ trợ bàn giao license** |

### CMS footer limitation (LIMITATION)

| Item | Evidence |
|------|----------|
| VPS `web/data/cms/footer.json` | Still `{"label":"Dịch vụ triển khai","href":"/business/implementation"}` (expected; no CMS write) |
| Remap in `get-home-content.ts` | Present on deployed commit |
| Layout footer via `get-storefront-chrome.ts` | Loads CMS footer **without** the same remap → live footer link still shows **Dịch vụ triển khai** |
| Visible page + FAQ | Correct new wording |

**Deferred fix (needs separate Owner authorization):** apply the same label remap in `get-storefront-chrome.ts` and/or update CMS footer JSON (content change, not DB catalog).

---

## 9. Actual featured SKU verification (production DB + HTML)

### Read-only DB (`active: true`)

| categoryKey | Slugs |
|-------------|-------|
| office | `microsoft-365-personal`, `office-2024-home` |
| cloud | `cloud-server`, `dedicated-server`, `vps-windows` |
| security | `bitdefender-total-security`, `kaspersky-plus`, `kaspersky-premium`, `kaspersky-standard` |
| backup | `acronis-cyber-protect-cloud` |
| windows | `windows-11-home`, `windows-11-pro`, `windows-11-pro-for-workstations`, `windows-server-2025-standard` |
| COUNT | **16** |
| `keyon-license-handover` | **ABSENT** |

### Live solution HTML featured products

| Route | Products in HTML | Windows? | Acronis? | Match |
|-------|------------------|----------|----------|-------|
| `/solutions/microsoft-365-office` | microsoft-365-personal, office-2024-home | No | No | **PASS** |
| `/solutions/cloud` | dedicated-server, cloud-server, vps-windows | No* | No | **PASS** |
| `/solutions/security` | bitdefender + 3× kaspersky | No | No | **PASS** |
| `/solutions/backup` | acronis-cyber-protect-cloud only | No | Yes (expected) | **PASS** |

\*VPS Windows is a **cloud** SKU (`vps-windows`), not Windows OS category — correct.

---

## 10. Solutions / Services and Business verification

| Check | Result |
|-------|--------|
| M365 → email-deployment, m365-management, email-data-migration | PASS |
| Cloud → `/services/cloud-server` (+ managed-it with scope distinction) | PASS |
| Security → `/services/security-deployment` | PASS |
| Backup → `/services/backup-disaster-recovery` | PASS |
| No invented SLA/staffing promises in linked service bands | PASS (neutral “xác nhận khi tư vấn”) |
| Subscriptions: manual renew / no auto-billing | PASS |
| Contracts: no CLM platform claim | PASS |
| `/solutions/by-need` HTTP 200 + sitemap | PASS |
| by-need absent from mega (6 header groups only) | PASS (desktop: 6 buttons) |

---

## 11. SEO / BreadcrumbList verification

| Check | Result |
|-------|--------|
| Canonicals self on sampled Solutions/Business | PASS |
| BreadcrumbList on Solutions detail + Business detail + hubs | PASS |
| Duplicate BreadcrumbList objects (security sample) | 1 — PASS |
| Sitemap unique count | **89 / 89** |
| Empty brands excluded (eset/norton/mcafee/vmware) | PASS |
| by-need in sitemap | PASS |
| Accidental robots/redirect/URL changes | None observed |
| Phase A `/knowledge` | **308** permanent (PASS) |

---

## 12. Desktop / mobile QA

| Page | Desktop | Mobile (~390) |
|------|---------|---------------|
| Implementation | PASS (CTA/quote, labels) | PASS (prior session structure) |
| M365 solution | PASS featured 2 SKUs + services | PASS — featured + services band; Menu collapsed |
| Subscriptions | PASS manual renew copy | PASS |
| Cloud / Security / Backup / Business hub / Quote | HTTP 200 + content probes | Spot-checked via HTML; no layout-breaking overflow reported |
| Homepage | 200; 6 mega groups | Menu pattern intact |

No critical overflow/broken CTA on verified pages.

---

## 13. Phase A–C regression

| Area | Result |
|------|--------|
| Categories windows/office/cloud | 200 |
| PDPs cloud-server / windows-server | 200 |
| Search SKU `KYN-CS-BASIC-1M` → cloud-server | PASS |
| Empty-brand sitemap exclusion | PASS |
| Mega = 6 groups | PASS |
| Knowledge 308 | PASS |
| Solutions/Business/Services hubs | 200 |
| Catalog 16 SKUs unchanged | PASS (read-only) |

---

## 14. Issues / limitations

1. **Footer chrome label lag** — CMS JSON + `get-storefront-chrome.ts` still expose “Dịch vụ triển khai”; page/FAQ/meta correct.  
2. **Pre-existing EACCES** on some `.next` prerender cache writes (ops).  
3. **Docs tip** `4ce3b1d` not deployed (by design).  
4. No screenshots attached; browser snapshots used for mobile/desktop evidence.

---

## 15. Rollback target and readiness

| Item | Value |
|------|--------|
| Rollback commit | `11d75619dc8eea60f0408c8f2498eba36d190365` |
| Procedure | Same no-migrate redeploy pattern targeting `11d7561` |
| DB rollback | Not required (no writes) |
| Executed this session? | **No** — not required |

---

## 16. Exact commands executed (no secrets)

```text
# Pre-check prod HEAD + health
node %TEMP%\keyon-ssh-deploy\ssh-ovh-ts.js "cd /opt/keyon && git rev-parse HEAD && … pm2 list … curl health"

# Deploy (NO migrate / NO seed)
node %TEMP%\keyon-ssh-deploy\ssh-ovh-ts.js --file %TEMP%\keyon-ssh-deploy\redeploy-phase-d1-no-migrate.sh
# Script: fetch → assert c148aa6 → reset --hard → npm ci → npm run build → pm2 restart

# Read-only SKU verification
node %TEMP%\keyon-ssh-deploy\ssh-ovh-ts.js --file %TEMP%\keyon-ssh-deploy\d1-readonly-featured.sh

# Public HTML/SEO probes (PowerShell Invoke-WebRequest against https://keyon.vn/…)
# Browser MCP spot-checks: implementation, M365 (mobile), subscriptions
```

Deploy script markers:

```
PREV_HEAD=11d75619dc8eea60f0408c8f2498eba36d190365
DEPLOYED_HEAD=c148aa6409748aa5b9d75ccd66d9d97137a66a58
MIGRATE_EXECUTED=no
DB_WRITE_EXECUTED=no
SEED_EXECUTED=no
REDEPLOY_PHASE_D1_NO_MIGRATE_OK
```

---

## STOP — Owner Review

- **No Phase E / F started.**  
- **No further production deploy** from this authorization.  
- **No production data modification.**  
- Awaiting Owner review (optional follow-up: footer chrome remap / CMS label).

# KEYON — Phase C1 Production Deploy Report

**Final verdict:** `DEPLOYED_WITH_LIMITATIONS`  
**Date (UTC):** 2026-12-18  
**Site:** https://keyon.vn  

---

## 1. Owner authorization

| Item | Value |
|------|--------|
| Authorization | Owner APPROVED — Phase C1 production deployment (`OWNER_APPROVED`) |
| Scope | Phase C1 **code-only** (catalog search, filters, empty-brand sitemap) |
| Authorized implementation commit | `11d75619dc8eea60f0408c8f2498eba36d190365` |
| Production baseline before deploy | `9e5bd2b9852204e40d0b8faa72468c77726efa97` |
| Mode | **NO-MIGRATE** · **NO-DB-WRITE** |
| Forbidden | Prisma migrate / db push / seed; Product/Variant/Brand/categoryKey/platform mutations; Phase D/E/F; deploy any commit other than `11d7561` |

---

## 2. Previous and deployed commit SHA

| Role | Full SHA | Short |
|------|----------|--------|
| Previous production HEAD | `9e5bd2b9852204e40d0b8faa72468c77726efa97` | `9e5bd2b` (Phase B) |
| Authorized / deployed | `11d75619dc8eea60f0408c8f2498eba36d190365` | `11d7561` |

Post-deploy VPS `/opt/keyon`: `git rev-parse HEAD` → `11d75619dc8eea60f0408c8f2498eba36d190365`. **Match authorized. No STOP.**

**Note:** `origin/main` tip may include docs-only commits after `11d7561` (e.g. implementation report hash lines). Per Owner authorization, production remains pinned at **exactly** `11d7561`, not `origin/main` HEAD.

---

## 3. Deployment timestamp

| Event | UTC |
|-------|-----|
| Deploy start | `2026-12-18T07:42:52Z` |
| Deploy end / health | `2026-12-18T07:44:00Z` |
| Post-verify window | `2026-12-18T07:44Z` – `2026-12-18T07:50Z` (approx.) |

---

## 4. Migration status — NOT EXECUTED

| Check | Result |
|-------|--------|
| `MIGRATE_EXECUTED` | **no** |
| `MIGRATE_SKIPPED` | **1** (script marker) |
| `npx prisma migrate deploy` | **not run** |
| `prisma migrate dev` / `db push` | **not run** |
| Schema/migration diff `9e5bd2b..11d7561` | **empty** (no Prisma schema or migration files in scope) |

Deploy script: `%TEMP%\keyon-ssh-deploy\redeploy-phase-c1-no-migrate.sh`  
Runner: `node %TEMP%\keyon-ssh-deploy\ssh-ovh-ts.js --file …`

Script explicitly skips migrate/seed and asserts resolved commit == authorized SHA before `git reset --hard`.

**Standard `redeploy.sh` was NOT used** (that path runs `prisma migrate deploy`).

---

## 5. Production DB write status — NONE

| Check | Result |
|-------|--------|
| `DB_WRITE_EXECUTED` | **no** |
| `DB_WRITE_SKIPPED` | **1** |
| Seed | **not run** |
| Product / Variant / Brand / categoryKey / platforms updates | **none** |
| Post-deploy read-only SKU query | SELECT only via Prisma Client (`active: true`) |

---

## 6. Health-check results

| Check | Result |
|-------|--------|
| VPS localhost `/api/health` (deploy script) | healthy |
| Public `https://keyon.vn/api/health` | `{"status":"healthy",…}` (sampled `2026-12-18T07:45:45.123Z`) |
| pm2 `keyon-web` (user `keyon`) | **online** (~2m uptime at first verify) |
| pm2 `keyon-worker` | **online** |
| Homepage `/` | HTTP 200 |
| `/products` | HTTP 200 |
| `/categories` | HTTP 200 |
| Representative PDPs (`windows-server-2025-standard`, `cloud-server`) | HTTP 200 |
| Runtime logs | Next ready; **pre-existing** `EACCES` on `.next` prerender/fetch-cache writes (see §12) — no C1 crash loop |

---

## 7. Sitemap verification

Live `https://keyon.vn/sitemap.xml`:

| Metric | Result |
|--------|--------|
| Total `<loc>` | **89** |
| Unique URLs | **89** (no duplicates) |
| Brand URLs | **7** (microsoft, adobe, autodesk, kaspersky, keyon, bitdefender, acronis) |
| Empty brands excluded | **eset, norton, mcafee, vmware** absent from sitemap |
| Empty brand pages still HTTP 200 | `/brands/eset`, `/norton`, `/mcafee`, `/vmware` → **200** |
| Category URLs | **7** (windows, office, adobe, cloud, security, backup, autodesk) |
| Product URLs | **16** |

---

## 8. Actual 16-SKU verification (production read-only)

Query: Prisma `product.findMany({ where: { active: true } })` on VPS (read-only).

| slug | categoryKey | brand |
|------|-------------|-------|
| acronis-cyber-protect-cloud | backup | acronis |
| adobe-illustrator | adobe | adobe |
| autodesk-autocad-lt-2027 | autodesk | autodesk |
| bitdefender-total-security | security | bitdefender |
| cloud-server | cloud | keyon |
| dedicated-server | cloud | keyon |
| kaspersky-plus | security | kaspersky |
| kaspersky-premium | security | kaspersky |
| kaspersky-standard | security | kaspersky |
| microsoft-365-personal | office | microsoft |
| office-2024-home | office | microsoft |
| vps-windows | cloud | keyon |
| windows-11-home | windows | microsoft |
| windows-11-pro | windows | microsoft |
| windows-11-pro-for-workstations | windows | microsoft |
| windows-server-2025-standard | windows | microsoft |

| Assertion | Result |
|-----------|--------|
| COUNT | **16** |
| Distinct categoryKeys | adobe, autodesk, backup, cloud, office, security, windows (**7**) |
| Windows Server → `windows` | **PASS** |
| VPS Linux (`cloud-server`) → `cloud` | **PASS** |
| Matches C0 KEEP matrix | **PASS** (no categoryKey drift) |
| Storefront discoverable | All 16 on `/products` (1–16 / 16) |

---

## 9. Search / filter test results

### Search (browser, hydrated `/products?q=…`)

| Query | Result |
|-------|--------|
| Product name (Kaspersky) | PASS — 3 products |
| Brand name (kaspersky / Kaspersky) | PASS — case-insensitive |
| SKU `KYN-CS-BASIC-1M` | PASS — 1 product → `/products/cloud-server` |
| Slug `cloud-server` | PASS |
| Empty / nonsense (`xyznonexistent999`) | PASS — empty state (“Không tìm thấy sản phẩm”) |
| `Bao mat` / `Bảo mật` | **Empty** (expected for current catalog — see §12) |
| Search + brand filter | PASS — SKU search collapses brand facet to KEYON 1; Kaspersky brand multi-select → 3 products |

### Filters (desktop + mobile sheet)

| Check | Result |
|-------|--------|
| Brand multi-select | PASS (Kaspersky → 3; clear → 16) |
| Brand counts | PASS (Acronis1…Microsoft6 matches DB) |
| Zero-result options hidden | PASS (Volume license absent when count 0; Retail/OEM hidden when brand filter zeros them) |
| Selected options remain visible | PASS |
| Platforms from persisted DB only | PASS (Windows/macOS/Linux/Android with real counts; no invented platforms for empty `[]` infra SKUs as fake OS rows beyond DB) |
| Clear filters (`Xóa tất cả`) | PASS |
| Empty state copy | PASS (prod voice) |

---

## 10. Desktop / mobile QA

| Surface | Result |
|---------|--------|
| Desktop filter sidebar | PASS — Thương hiệu multi-select + categories |
| Mobile `Bộ lọc` sheet | PASS — opens overlay; brand checkboxes; clear; close |
| Search + filter combination | PASS |
| Layout overflow / broken controls | None observed on 390×844 and desktop viewport |
| Category shelf buttons | PASS (Tất cả 16 / Windows 4 / … Autodesk 1) |

---

## 11. Phase A / B regression

### Phase A

| Check | Result |
|-------|--------|
| Legacy redirects (`/knowledge`, `/knowledge/news`, `/dich-vu`, `/solutions/software-licensing`) | **308** permanent (PASS) |
| Canonical on category / PDP | PASS (`/categories/windows`, Windows Server, cloud-server) |
| H1 | PASS (category + PDP) |
| BreadcrumbList JSON-LD | PASS on category + PDP (`/categories` hub may omit — pre-existing) |
| Sitemap category/product roles | Unchanged intent; brand list tightened (C1) |

### Phase B

| Check | Result |
|-------|--------|
| Six primary header groups | PASS (Sản phẩm, Giải pháp, Doanh nghiệp, Dịch vụ, Kiến thức, Hỗ trợ) |
| `/products` catalog role | PASS |
| `/categories` hub role | PASS |
| Unexpected SEO/URL rewrites beyond C1 sitemap brands | None observed |

---

## 12. Known limitations

1. **`Bao mat` / `Bảo mật` search returns empty on current prod data.** C1 search indexes product name / brand / package / slug / SKU (with accent-fold), **not** category shelf labels such as “Bảo mật máy tính”. No active product name contains those tokens. Empty state is correct; synonym/category-label search is **out of C1 scope** (defer).
2. **Next.js prerender/fetch-cache `EACCES`** under `/opt/keyon/web/.next` when process user cannot rewrite some build artifacts. Pre-existing ops noise; pages still serve healthy. Not introduced by C1 logic; fix is filesystem ownership (ops), not Phase C1 code.
3. **Production remains on `11d7561`**, while `origin/main` may advance with **docs-only** commits. Do not auto-redeploy tip without Owner approval if that would leave the authorized SHA.
4. **Empty-brand brand pages** remain HTTP 200 (reachable) but are omitted from sitemap — intentional C1 behavior.
5. **Platform JSON still empty** for some infrastructure SKUs (C0 finding) — filters correctly avoid inventing platforms; enrichment is Phase D+ data work (not started).

---

## 13. Rollback procedure and rollback commit

**Rollback commit:** `9e5bd2b9852204e40d0b8faa72468c77726efa97` (Phase B baseline)

Procedure (NO-MIGRATE, same safety constraints):

1. Use a no-migrate redeploy script targeting `9e5bd2b…` (or adapt `redeploy-phase-c1-no-migrate.sh` `DEPLOY_COMMIT` / `EXPECTED`).
2. On VPS `/opt/keyon`: sync `.env` from `.env.production` → `web/.env`.
3. `git fetch` + `git reset --hard 9e5bd2b9852204e40d0b8faa72468c77726efa97`.
4. `cd web && npm ci && npm run build` — **do not** run Prisma migrate / seed.
5. `pm2 restart keyon-web keyon-worker && pm2 save`.
6. Verify `/api/health` and that HEAD == `9e5bd2b…`.

No DB rollback required (no writes performed).

---

## 14. Final verdict

**`DEPLOYED_WITH_LIMITATIONS`**

Phase C1 is live on production at authorized commit `11d7561`, with **migrations not executed** and **no production DB writes**. Catalog/search/filter/sitemap exit behavior verified against actual 16 SKUs. Limitations in §12 do not block C1 acceptance but should be reviewed by Owner before any Phase D/E/F or data work.

---

## STOP — Owner Review

- **No Phase D / E / F started.**
- **No further production deploy** from this authorization.
- Awaiting Owner review / next authorized phase.

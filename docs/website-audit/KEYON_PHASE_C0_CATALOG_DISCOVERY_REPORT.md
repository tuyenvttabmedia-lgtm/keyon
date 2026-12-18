# KEYON — Phase C0 Catalog Discovery & Classification Audit

**Final status:** `C0_COMPLETE_READY_FOR_OWNER_REVIEW`  
**Date:** 2026-12-18  
**Mode:** READ-ONLY — no product updates, no migrations, no code changes, no deploy  
**Website:** https://keyon.vn  

---

## 1. Executive summary

Phase C0 verified the **production** catalog (not local seed) via a read-only Prisma select on the live OVH database.

| Fact | Value | Evidence class |
|------|-------|----------------|
| Production app commit | `9e5bd2b` | VERIFIED (VPS `git rev-parse`) |
| Repo tip at audit | `42c816e` (docs after Phase B deploy) | VERIFIED |
| Active products | **16** / 16 | VERIFIED (prod DB) |
| Inactive products | **0** | VERIFIED |
| Brands (active) | **11** (4 with zero products) | VERIFIED |
| Public category keys in use | windows(4), office(2), security(4), backup(1), adobe(1), autodesk(1), cloud(3) | VERIFIED |
| `other` key in use | **0 products** | VERIFIED |
| Every active PDP has persisted `categoryKey` | **Yes** (no NULL) | VERIFIED |
| Sitemap products / brands / categories | 16 / 11 / 7 (93 unique URLs) | VERIFIED (live sitemap) |

**Headline for Owner:** persisted `categoryKey` values already match the seven baseline shelves for all 16 SKUs. C1 should focus on **attribute quality, filters, empty brands, search gaps, and merchandising** — not mass reclassification — unless Owner overrides specific rows in §4.

**No data or code was modified.** Temporary read-only export lived under `/tmp` on VPS and a local temp file; not committed.

---

## 2. Repository and commit baseline

| Item | Value |
|------|--------|
| Branch | `main` |
| Production running commit | `9e5bd2b` (Phase B Navigation & IA) |
| Local/repo tip | `42c816e` (Phase B deploy report only) |
| IA baseline | `docs/website-audit/KEYON_IA_BASELINE_v1.md` |
| ADR | `docs/adr/ADR-006-storefront-ia.md` |
| Prior inventory caveat | Local DB ≠ prod; categoryKey was UNKNOWN — **now verified** |

Phase A/B behaviors preserved (not re-tested as rewrite scope; spot-checked category H1/canonical/BreadcrumbList still OK).

---

## 3. Actual catalog data source and evidence

### Source of truth (production)

| Layer | Role |
|-------|------|
| **PostgreSQL via Prisma `Product` / `Brand` / `ProductVariant`** on OVH | Authoritative catalog |
| `web/src/storefront/lib/shop-catalog.ts` → `loadShopCatalog()` | Storefront listing reads **active** products + active variants |
| `categoryKey` column on `Product` | Primary taxonomy (fallback `inferCategory()` only if missing/invalid) |
| CMS JSON | Not the product SoT (nav mega is `ia.ts`; home tiles may reference category keys) |
| Scripts under `web/scripts/create-*.ts` / `update-*-catalog.ts` | Historical seed/ops writers — **not** re-run in C0 |

### Evidence method (safe)

1. SSH to production host.
2. Source `/opt/keyon/.env.production` **without printing** credentials.
3. Node + `@prisma/client` **findMany/select only**.
4. Wrote `/tmp/keyon-c0-catalog-readonly.json` (product/brand fields only).
5. Cross-checked live `https://keyon.vn/sitemap.xml` and `/products` UI counts.

**Credentials / customer PII:** not exported, not printed in this report.

### Evidence legend used below

| Tag | Meaning |
|-----|---------|
| VERIFIED | Read from prod DB or live HTTP |
| INFERRED | Heuristic from name/brand/title only |
| UNKNOWN | No reliable field or test |

---

## 4. Complete SKU classification matrix

One row per **product** (commercial PDP). Variant SKUs summarized; full variant dump available from C0 export if Owner requests offline.

**Audience:** no dedicated DB column → marked UNKNOWN (optional INFERRED note).  
**Proposed categoryKey:** same as current unless Owner decides otherwise (recommended default **KEEP**).

| Product ID | Primary SKU (lowest price active) | Name | Slug | categoryKey (VERIFIED) | Proposed | Brand | Audience | Product Type (from `offeringProfile` / nature) | License channel (sample) | Term (sample) | Fulfillment (sample) | Pricing | Platform (DB JSON) | Availability | Evidence | Recommendation |
|------------|-----------------------------------|------|------|------------------------|----------|-------|----------|--------------------------------------------------|--------------------------|---------------|----------------------|---------|---------------------|--------------|----------|----------------|
| `cmuo25t4u0002h2u25foy1vei` | ACRONIS-CPC-STARTER (+3 tiers) | Acronis Cyber Protect Cloud | `acronis-cyber-protect-cloud` | `backup` | `backup` | acronis | UNKNOWN (B2B-leaning INFERRED) | `INFRASTRUCTURE` stored; commercially backup **software** | SUBSCRIPTION | 1_MONTH | MANUAL | Subscription tiers | `[]` empty | Active | Prod DB | **KEEP** category; **REVIEW** offeringProfile + platforms |
| `cmunvx0je0001h22apk9s7v96` | ADOBE-ILLUSTRATOR-IND-1Y | Adobe Illustrator | `adobe-illustrator` | `adobe` | `adobe` | adobe | UNKNOWN (Both INFERRED) | SOFTWARE | SUBSCRIPTION | 1_YEAR | MANUAL | Subscription | windows,macos,ios,web | Active | Prod DB | **KEEP** |
| `cmuf1ax03000yh2ph19f3yd90` | ACDLT-2027-1Y | Autodesk AutoCAD LT 2027 | `autodesk-autocad-lt-2027` | `autodesk` | `autodesk` | autodesk | UNKNOWN (Both INFERRED) | NULL profile | SUBSCRIPTION channel / `licenseModel=PERPETUAL` **inconsistent** | 1_YEAR | MANUAL | Subscription-priced | windows | Active | Prod DB | **KEEP** cat; **REVIEW** licenseModel vs term |
| `cmunta8rn0002h25jfe70nme3` | BDF-TS-5D-1Y | Bitdefender Total Security | `bitdefender-total-security` | `security` | `security` | bitdefender | UNKNOWN (Personal INFERRED) | SOFTWARE | SUBSCRIPTION | 1_YEAR | MANUAL | Subscription | windows,macos,android,ios | Active | Prod DB | **KEEP** |
| `cmunp5iwo0001h298tiu8hzzb` | KYN-DS-BASIC-1M (+15 plans) | Dedicated Server | `dedicated-server` | `cloud` | `cloud` | keyon | UNKNOWN (Business INFERRED) | INFRASTRUCTURE | null channel | 1_MONTH…1_YEAR | MANUAL | Recurring infra | `[]` | Active | Prod DB | **KEEP** |
| `cmuqp1gl20007h2oednthxstv` | KAS-PLUS-1D-1Y (+3) | Kaspersky Plus | `kaspersky-plus` | `security` | `security` | kaspersky | UNKNOWN (Personal INFERRED) | SOFTWARE | SUBSCRIPTION | 1_YEAR | MANUAL | Subscription | multi-OS | Active | Prod DB | **KEEP** |
| `cmuqs845u0007h21tdwdhp244` | KAS-PREMIUM-1D-1Y (+3) | Kaspersky Premium | `kaspersky-premium` | `security` | `security` | kaspersky | UNKNOWN (Personal INFERRED) | SOFTWARE | SUBSCRIPTION | 1_YEAR | MANUAL | Subscription | multi-OS | Active | Prod DB | **KEEP** |
| `cmuqlk4lw0007h2hhjnuzfqk1` | KAS-STD-1D-1Y (+3) | Kaspersky Standard | `kaspersky-standard` | `security` | `security` | kaspersky | UNKNOWN (Personal INFERRED) | SOFTWARE | SUBSCRIPTION | 1_YEAR | MANUAL | Subscription | multi-OS | Active | Prod DB | **KEEP** |
| `cmuecnx3y0001h2pha1qz94cx` | MS365-PERSONAL-1Y | Microsoft 365 Personal | `microsoft-365-personal` | `office` | `office` | microsoft | UNKNOWN (Personal INFERRED) | NULL profile | RETAIL | 1_YEAR | MANAGED_SUBSCRIPTION | Subscription | multi + web | Active | Prod DB | **KEEP**; gap: no M365 Business PDP |
| `cmsbv5f68000ugf6rl63mjs3b` | OFF2024-HOME | Office 2024 Home | `office-2024-home` | `office` | `office` | microsoft | UNKNOWN (Personal INFERRED) | NULL profile | RETAIL | PERPETUAL | INSTANT | Perpetual license | windows | Active | Prod DB | **KEEP** |
| `cmumizh550001h2pt67mwgclf` | KYN-CS-BASIC-1M (+15) | **VPS Linux** (display) | `cloud-server` | `cloud` | `cloud` | keyon | UNKNOWN (Both INFERRED) | INFRASTRUCTURE | null channel | monthly…yearly | MANUAL | Recurring | `[]` | Active | Prod DB | **KEEP** cat+URL; distinct from `/services/cloud-server` |
| `cmunko69d0001h2714pintfhs` | KYN-VPSW-BASIC-1M (+15) | VPS Windows | `vps-windows` | `cloud` | `cloud` | keyon | UNKNOWN (Both INFERRED) | INFRASTRUCTURE | null channel | monthly…yearly | MANUAL | Recurring | `[]` | Active | Prod DB | **KEEP** |
| `cmudnwats0002h2o8c3iynulq` | MS-W11-HOME-OEM (+ Retail) | Windows 11 Home | `windows-11-home` | `windows` | `windows` | microsoft | UNKNOWN (Personal INFERRED) | NULL profile | OEM / RETAIL | PERPETUAL | MANUAL | Perpetual | windows | Active | Prod DB | **KEEP** |
| `cmsbv5f21000kgf6ri7nzqdk4` | WIN11-PRO-RET | Windows 11 Pro | `windows-11-pro` | `windows` | `windows` | microsoft | UNKNOWN (Both INFERRED) | NULL profile | RETAIL | PERPETUAL | INSTANT | Perpetual | windows | Active | Prod DB | **KEEP** |
| `cmuff4zwm002eh2phkte7621v` | MS-W11PWS-RET-1PC | Windows 11 Pro for Workstations | `windows-11-pro-for-workstations` | `windows` | `windows` | microsoft | UNKNOWN (Business INFERRED) | NULL profile | RETAIL | PERPETUAL | MANUAL | Perpetual | windows | Active | Prod DB | **KEEP** |
| `cmudueedi0001h2kd2d46o24f` | WIN-SERVER-2025-STD-16C | Windows Server 2025 Standard | `windows-server-2025-standard` | `windows` | `windows` | microsoft | UNKNOWN (Business INFERRED) | NULL profile | RETAIL | PERPETUAL | MANUAL | Perpetual | windows | Active | Prod DB | **KEEP** (server stays under OS shelf per baseline); merchandising order REVIEW |

**Inactive SKUs:** none.

**Not in catalog (confirmed absent):** eSIM, EDR/XDR, M365 Business — do **not** create categories.

---

## 5. Category-by-category assessment

Live counts match prod DB and `/products` sidebar (2026-12-18).

| Category | URL | Active PDPs | Composition | Classification accuracy | Audience mix | Commercial meaning | Filters needed | Empty state | SEO (H1 / canonical / BreadcrumbList / sitemap) | Merchandising order suggestion |
|----------|-----|-------------|-------------|-------------------------|--------------|--------------------|----------------|-------------|--------------------------------------------------|--------------------------------|
| windows | `/categories/windows` | 4 | Home, Pro, Pro WS, Server 2025 | Accurate | Personal + Business mixed | Strong | License channel (OEM/Retail), client vs server | N/A (has stock) | H1 baseline label; canon OK; BC OK; in sitemap | Client OS first, Server last |
| office | `/categories/office` | 2 | M365 Personal + Office 2024 Home | Accurate | Personal-heavy | Strong but **thin B2B** | Product type (subscription vs perpetual) | N/A | OK | M365 then perpetual Office |
| security | `/categories/security` | 4 | 3× Kaspersky + Bitdefender | Accurate consumer AV | Personal-heavy | Strong consumer; weak enterprise | Brand, device seats | N/A | OK | Standard → Plus → Premium → Bitdefender |
| backup | `/categories/backup` | 1 | Acronis CPC only | Accurate shelf | Both/B2B-leaning | Viable but thin | Plan tier (on PDP) | N/A | OK | Single PDP; CTA to backup **service** for DR work |
| adobe | `/categories/adobe` | 1 | Illustrator only | Accurate | Both | Thin shelf | — | N/A | OK | Keep; expand SKUs later without new category |
| autodesk | `/categories/autodesk` | 1 | AutoCAD LT 2027 | Accurate | Both | Thin shelf | — | N/A | OK | Keep |
| cloud | `/categories/cloud` | 3 | VPS Linux (`cloud-server`), VPS Windows, Dedicated | Accurate | Both/B2B | Strong infra | OS (linux/windows), product type (VPS vs dedicated) | N/A | H1 “VPS & Máy chủ”; OK | VPS Linux → VPS Windows → Dedicated |
| other | _(not public)_ | 0 | — | — | — | Must not become public nav | — | — | Excluded from sitemap | Keep internal only |

### Special attention

| Topic | Finding |
|-------|---------|
| Windows Home/Pro vs Server | Same `windows` key — OK per baseline; sort Server after clients |
| M365 Personal vs Office Home | Both `office` — OK; need Business SKUs later (catalog gap, not remapping) |
| Consumer AV vs enterprise security | All current security SKUs are consumer; Solutions/Services cover enterprise narrative |
| Backup license vs backup service | Product = Acronis license; Service = `/services/backup-disaster-recovery` — keep boundary |
| VPS / Dedicated | All `cloud`; product `/products/cloud-server` display **VPS Linux** ≠ service `/services/cloud-server` |
| `/products` vs category | Sidebar counts: Tất cả 16; matches DB |

---

## 6. Product attributes audit

| Baseline attribute | Exists? | Storage | Data quality | Filterable today? | Normalized? | All product types? | Required? |
|--------------------|---------|---------|--------------|-------------------|-------------|--------------------|-----------|
| Audience Personal/Business/Both | **No** dedicated field | — | UNKNOWN | No | — | — | Optional (recommend C1+) |
| Product Type | Partial | `offeringProfile` (SOFTWARE\|INFRASTRUCTURE\|SERVICE\|OTHER) | Sparse (many NULL; Acronis marked INFRASTRUCTURE) | No | Enum-ish | Intended yes | Optional until backfilled |
| Brand | Yes | `Brand` relation | Good | Indirect (search by brand name; no brand checkbox) | Yes | Yes | Required (schema) |
| License Type / channel | Partial | `ProductVariant.licenseChannel` (+ defaults on Product) | Mixed; infra often **null** | Yes — but via **inferred** Retail/OEM/Volume/Subscription from names | Partial | Software-centric | Optional |
| Subscription Duration / term | Partial | `licenseTerm` | Good on most variants | No dedicated filter | Partial enum strings | Infra + software | Optional |
| Fulfillment Type | Yes | `fulfillmentStrategy` | Good | No (shown as labels) | Enum | Yes | Ops-required |
| Pricing Model | Indirect | price + compareAt + salesMotion | Usable | Price range only | — | Yes | — |
| OS / Platform | Partial | `Product.platforms` JSON | Filled for software; **empty for cloud/backup** | Yes — but shop uses **`inferPlatforms()`**, ignoring DB JSON → macOS/Android counts wrong | Weak | Software yes; infra different | Optional |
| Availability / Stock | Indirect | variant `active` + inventory models | Listing only shows products with ≥1 active variant | No stock filter on shop | — | Yes | Ops |

**Redundant / avoid:** do not add parallel “category” URL fields; do not duplicate brand into free-text.

---

## 7. Recommended filter model (populate-able)

### `/products` (global)

| Filter | Source | Reliable now? | Recommendation |
|--------|--------|---------------|----------------|
| Category facets | `categoryKey` | Yes | Keep (already) |
| Text query | name + brand + package label | Partial | Keep; extend to SKU/slug in C1 (Owner decision) |
| Price range | min variant price | Yes | Keep; fix max-slider vs label inconsistency |
| License channel | prefer `licenseChannel`, fallback infer | Medium | Prefer persisted channel; hide Volume when count=0 |
| Platform | prefer `platforms` JSON | Low until backfill | Switch off pure infer; backfill cloud platforms |
| Brand | `brandId` | Yes | **Add** brand multi-select (data ready) |
| Sort | client | Yes | Keep |

### Per category (add only if useful)

| Category | Extra filters |
|----------|---------------|
| windows | License channel; optional “Client vs Server” (derived from name/slug — INFERRED until typed) |
| office | Subscription vs perpetual (from `licenseTerm`) |
| security | Brand; seats (from `seatsLabel`) |
| backup | Plan tier on PDP; listing thin |
| adobe / autodesk | Minimal |
| cloud | Product family (VPS Linux / VPS Windows / Dedicated) via slug/name until typed attribute |

**Do not** invent audience filter until Audience is stored.

---

## 8. Brand page disposition matrix

| Brand slug | Active products | In sitemap? | Empty UI (“Chưa có sản phẩm đang bán”) | Linked from primary mega? | Disposition |
|------------|-----------------|-------------|----------------------------------------|---------------------------|-------------|
| microsoft | 6 | Yes | No | No (brands not in Phase B mega) | **KEEP_PUBLIC** |
| kaspersky | 3 | Yes | No | No | **KEEP_PUBLIC** |
| keyon | 3 | Yes | No | No | **KEEP_PUBLIC** |
| adobe | 1 | Yes | No | No | **KEEP_PUBLIC** |
| autodesk | 1 | Yes | No | No | **KEEP_PUBLIC** |
| bitdefender | 1 | Yes | No | No | **KEEP_PUBLIC** |
| acronis | 1 | Yes | No | No | **KEEP_PUBLIC** |
| eset | 0 | **Yes** | Yes | No | **HIDE_FROM_NAV** (already) + **REMOVE_FROM_SITEMAP** + **SEO_REVIEW_REQUIRED** |
| norton | 0 | **Yes** | Yes | No | same |
| mcafee | 0 | **Yes** | Yes | No | same |
| vmware | 0 | **Yes** | Yes | No | same |

Baseline rules: do not delete brand records/URLs; no redirects without Owner approval. Sitemap currently includes **all** `Brand.active=true` regardless of product count (`sitemap.ts`).

---

## 9. `/products` vs `/categories` role assessment

| Dimension | `/products` | `/categories` hub | `/categories/{slug}` |
|-----------|-------------|-------------------|----------------------|
| Intent | Full catalog + search/filters | Category overview entry | Single-shelf browse |
| H1 (live) | “Cửa hàng” | “Danh mục sản phẩm” | Baseline shelf labels |
| Data | All 16 active w/ variants | Cards / links | Filtered by `categoryKey` |
| `?cat=` | 301 → `/categories/{slug}` | — | — |
| Search `?q=` | Supported; robotsIndex false when q set | — | Can pass `?q=` after redirect |
| Canonical | Catalog SEO path | Hub | `/categories/{slug}` |
| Sitemap | Not as duplicate of categories | In MAIN_SEO_PATHS | 7 public keys |
| Competition risk | Low if hub stays overview | Must not become second full catalog | OK |

**Assessment:** Roles match baseline. No URL/SEO changes in C0. Optional C1 copy: align `/products` H1 closer to “Tất cả sản phẩm” if Owner wants clearer intent (content-only).

---

## 10. Search and filter test results

Tests against **https://keyon.vn** (client-side filter after catalog load).

| Test | Result | Notes |
|------|--------|-------|
| Exact name “Windows 11 Pro” | HIT (2) | Also matches Pro for Workstations (substring) |
| Case “windows 11 pro” | HIT | Case-insensitive |
| Brand “Kaspersky” / “kaspersky” | HIT (3) | |
| Brand “Microsoft” | HIT (6) | |
| “VPS Linux” / “vps linux” | HIT (1) → `cloud-server` | |
| “Acronis” / “AutoCAD” | HIT | |
| SKU `KYN-CS-BASIC-1M` | **MISS** | Search haystack = productName + brandName + packageName only — **no SKU** |
| Vietnamese “Bảo mật” | 0 results | No product name contains that phrase |
| Unaccented “Bao mat” | 0 | No accent folding |
| Nonsense query | Empty OK | |
| Category facet counts | Match DB | 16 / 4 / 2 / 1 / 4 / 1 / 3 / 1 |
| License Volume checkbox | Count **0** | Still shown |
| Platform macOS / Android | UI **0** | DB has macos/android on AV/Adobe — **inferPlatforms ignores DB** |
| Platform Linux | 1 | From name heuristic (VPS Linux) |
| Price slider | Usable | Max thumb vs label inconsistency observed |
| Clear filters / sort | Present in UI | Spot-checked structure |
| Mobile filter sheet | Present (`filtersOpen`) | Not fully device-lab tested |
| Pagination | 16 ≤ page size 24 | Single page |

---

## 11. SEO findings

| Item | Status |
|------|--------|
| Category H1 / canonical / BreadcrumbList | PASS (Phase A intact) |
| Sitemap unique | 93 / 0 dupes |
| Empty brands in sitemap | **Issue** — 4 empty brands indexed |
| Search result pages | `robotsIndex: false` when `?q=` — good |
| PDP `/products/cloud-server` | Indexed; title/display VPS Linux — keep URL |
| Service `/services/cloud-server` | Separate URL — naming collision is UX/SEO clarity, not duplicate PDP |

---

## 12. Risks and unknowns

1. **Audience** not stored → cannot ship reliable Personal/Business filters yet.  
2. **Platform filter lies** relative to DB JSON (infer-only).  
3. **licenseModel vs licenseChannel/term** inconsistencies (e.g. AutoCAD, M365 Personal).  
4. **Empty brand URLs** still 200 + sitemap → soft SEO debt.  
5. **Thin shelves** (adobe/autodesk/backup) — commercially OK short-term; do not invent categories.  
6. **Catalog gap:** no Microsoft 365 Business / enterprise security SKUs.  
7. Local seed DB still diverges — never use for C1 mapping without prod re-export.  
8. Mobile filter UX depth and accent-insensitive search — partially unverified.

---

## 13. Proposed implementation backlog (C1+ planning only)

Ordered for Owner approval; **not started**.

| ID | Work | Migration? | Depends on Owner |
|----|------|------------|------------------|
| C1-a | Apply Owner-approved SKU matrix (likely no categoryKey writes) | No if KEEP-all | §4 matrix sign-off |
| C1-b | Sitemap: exclude brands with 0 active products | No | Empty-brand disposition |
| C1-c | Hide empty license/platform filter options; prefer DB platforms | No | — |
| C1-d | Search: include SKU + slug; optional accent folding | No | Confirm scope |
| C1-e | Brand multi-select filter on `/products` | No | — |
| C1-f | Backfill `offeringProfile` + `platforms` for infra/backup | Data write | Field rules |
| C1-g | Normalize licenseModel/channel/term inconsistencies | Data write | Ops rules |
| C1-h | Optional Audience field | **Yes (schema)** if approved | Attribute design |
| C1-i | Merchandising sort within categories | Maybe sortOrder field later | Order preference |
| C1-j | `/products` H1/description copy polish | No | Copy approval |
| — | eSIM/EDR/XDR categories | Forbidden until SKUs exist | — |

### Recommendation template (examples)

**Empty brands sitemap**  
- Current: active brands with 0 products in sitemap.  
- Proposed: omit from sitemap; keep URL 200; no delete.  
- Business: avoid empty index pages.  
- SEO: reduce thin URLs; SEO_REVIEW before noindex.  
- Journey: primary nav already omits brands.  
- Tech: change `sitemap.ts` brand query.  
- Risk: low. Migration: no.

**Platform filter**  
- Current: `inferPlatforms` only.  
- Proposed: use `Product.platforms` when non-empty.  
- Business: accurate macOS/Android facets.  
- SEO: none. Journey: better filter trust.  
- Tech: `shop-catalog.ts` mapping.  
- Risk: low after backfill. Migration: no.

---

## 14. Required Owner decisions

1. **Approve SKU matrix §4** — confirm KEEP-all `categoryKey` (or mark exceptions).  
2. **Empty brands:** approve `REMOVE_FROM_SITEMAP` + keep URLs vs delay for SEO_REVIEW only.  
3. **Search:** authorize SKU/slug matching and/or Vietnamese accent folding in C1?  
4. **Audience attribute:** defer vs add schema field (migration) in later C slice?  
5. **Thin shelves:** accept adobe/autodesk/backup as-is until new SKUs?  
6. **Windows Server** remains under `windows` (recommended) vs future sub-filter only?  
7. **Acronis `offeringProfile=INFRASTRUCTURE`:** reclassify to SOFTWARE (data fix) when allowed?  
8. Authorize **C1 implementation** scope after this review (separate brief).

---

## 15. Explicit confirmation — no changes made

| Action | Status |
|--------|--------|
| Product / variant / brand updates | **Not performed** |
| categoryKey writes | **Not performed** |
| Prisma migrate / schema edit | **Not performed** |
| Seed/sync scripts | **Not run** |
| URL / redirect / canonical / sitemap code edits | **Not performed** |
| noindex / unpublish | **Not performed** |
| Production deploy | **Not performed** |
| Application source changes | **Not performed** |
| Read-only prod SELECT export | Performed (temporary `/tmp`, not committed) |

Working tree after C0 report commit contains **documentation only**.

---

## STOP

**STOP — WAIT FOR OWNER REVIEW AND APPROVAL OF THE SKU CLASSIFICATION MATRIX.**

Do not implement C1. Do not apply SKU mappings. Do not run migrations. Do not deploy.

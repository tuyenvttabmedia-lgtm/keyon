# KEYON — Page Migration Matrix

**Status:** MATRIX ONLY — **no redirects, renames, or content migrations executed**  
**Date:** 2026-12-18  
**SEO note:** Prefer KEEP + content/role fix over URL change. Redirects listed only where collision or breakage warrants Owner approval.

Priority: **P0** critical · **P1** high · **P2** medium · **P3** low

---

## Legend — Proposed Action

| Action | Meaning |
|--------|---------|
| KEEP | Retain URL; optional copy/IA polish |
| KEEP + FIX | Retain URL; required on-page/nav fix |
| RESTRUCTURE | Same URL or controlled rename; change role/template/slug |
| DEMOTE | Keep URL; remove from primary nav |
| MERGE INTENT | Do not delete URL; align content so one URL owns the intent |
| NOINDEX / UNPUBLISH | Stop indexing hollow pages (Owner approval) |
| REDIRECT | Only after Owner approval + 301 plan |
| N/A | Not a public migrated page |

---

## A. Hubs & main SEO pages

| Current URL | Current Type | Proposed Action | Target URL | SEO Risk | Priority |
|-------------|--------------|-----------------|------------|----------|----------|
| `/` | Homepage | KEEP + FIX (footer link hygiene) | `/` | Low | P1 |
| `/products` | Product Listing | KEEP | `/products` | Low | — |
| `/categories` | Category hub | KEEP + FIX (sitemap dup) | `/categories` | Low | P2 |
| `/solutions` | Solution Listing | KEEP | `/solutions` | Low | — |
| `/business` | Business hub | KEEP | `/business` | Low | — |
| `/services` | Services hub | KEEP | `/services` | Low | — |
| `/brands` | Brand index | KEEP + FIX (empty brands) | `/brands` | Medium | P1 |
| `/kien-thuc` | Knowledge hub | KEEP | `/kien-thuc` | Low | — |
| `/support` | Support hub | KEEP | `/support` | Low | — |
| `/faq` | Static | KEEP | `/faq` | Low | P3 |
| `/how-it-works` | Static | KEEP | `/how-it-works` | Low | — |
| `/about` | Static | KEEP | `/about` | Low | — |
| `/contact` | Static | KEEP | `/contact` | Low | — |
| `/contact/quote` | Conversion | KEEP | `/contact/quote` | Low | — |
| `/policy` | Policy hub | KEEP | `/policy` | Low | — |

---

## B. Categories

| Current URL | Current Type | Proposed Action | Target URL | SEO Risk | Priority |
|-------------|--------------|-----------------|------------|----------|----------|
| `/categories/windows` | Product Category | KEEP + FIX (H1, optional server facet) | same | Low if H1 fixed | **P0** (H1) |
| `/categories/office` | Product Category | KEEP + FIX (H1); add Business SKUs when ready | same | Low | P0/P1 |
| `/categories/adobe` | Product Category | KEEP + FIX (H1) | same | Low | P0 |
| `/categories/autodesk` | Product Category | KEEP + FIX (H1) | same | Low | P0 |
| `/categories/security` | Product Category | KEEP + FIX (H1); MERGE INTENT vs solution (consumer buy here) | same | Medium | P0/P1 |
| `/categories/backup` | Product Category | KEEP + FIX (H1) | same | Low | P0 |
| `/categories/cloud` | Product Category | KEEP + FIX (H1); MERGE INTENT — own “buy VPS/dedicated” | same | Medium | P0/P1 |

---

## C. Product detail pages

| Current URL | Current Type | Proposed Action | Target URL | SEO Risk | Priority |
|-------------|--------------|-----------------|------------|----------|----------|
| `/products/windows-11-home` | PDP | KEEP | same | Low | — |
| `/products/windows-11-pro` | PDP | KEEP | same | Low | — |
| `/products/windows-11-pro-for-workstations` | PDP | KEEP | same | Low | — |
| `/products/windows-server-2025-standard` | PDP | KEEP | same | Low | — |
| `/products/office-2024-home` | PDP | KEEP | same | Low | — |
| `/products/microsoft-365-personal` | PDP | KEEP | same | Low | — |
| `/products/adobe-illustrator` | PDP | KEEP | same | Low | — |
| `/products/autodesk-autocad-lt-2027` | PDP | KEEP | same | Low | — |
| `/products/kaspersky-standard` | PDP | KEEP | same | Low | — |
| `/products/kaspersky-plus` | PDP | KEEP | same | Low | — |
| `/products/kaspersky-premium` | PDP | KEEP | same | Low | — |
| `/products/bitdefender-total-security` | PDP | KEEP | same | Low | — |
| `/products/acronis-cyber-protect-cloud` | PDP | KEEP | same | Low | — |
| `/products/vps-windows` | PDP | KEEP | same | Low | — |
| `/products/dedicated-server` | PDP | KEEP | same | Low | — |
| `/products/cloud-server` | PDP (title: VPS Linux) | **RESTRUCTURE** (prefer rename slug) | `/products/vps-linux` (proposed) | Medium | **P0** |

Alias note (not in sitemap): `/products/office-home-2024` → 404 today; if historical traffic exists (**UNKNOWN**), consider 301 → `/products/office-2024-home` (P2).

---

## D. Brands

| Current URL | Current Type | Proposed Action | Target URL | SEO Risk | Priority |
|-------------|--------------|-----------------|------------|----------|----------|
| `/brands/microsoft` | Brand | KEEP | same | Low | — |
| `/brands/kaspersky` | Brand | KEEP | same | Low | — |
| `/brands/keyon` | Brand | KEEP | same | Low | — |
| `/brands/adobe` | Brand | KEEP | same | Low | — |
| `/brands/autodesk` | Brand | KEEP | same | Low | — |
| `/brands/bitdefender` | Brand | KEEP | same | Low | — |
| `/brands/acronis` | Brand | KEEP | same | Low | — |
| `/brands/eset` | Brand (0 PDP) | NOINDEX / UNPUBLISH or stock | same or remove from sitemap | Medium (soft 404 UX) | **P1** |
| `/brands/norton` | Brand (0 PDP) | NOINDEX / UNPUBLISH or stock | same | Medium | **P1** |
| `/brands/mcafee` | Brand (0 PDP) | NOINDEX / UNPUBLISH or stock | same | Medium | **P1** |
| `/brands/vmware` | Brand (0 PDP) | NOINDEX / UNPUBLISH or stock | same | Medium | **P1** |

---

## E. Solutions

| Current URL | Current Type | Proposed Action | Target URL | SEO Risk | Priority |
|-------------|--------------|-----------------|------------|----------|----------|
| `/solutions/microsoft-365-office` | Solution | KEEP; MERGE INTENT (outcome, not SKU list clone) | same | Medium if left as category clone | P1 |
| `/solutions/cloud` | Solution | KEEP; MERGE INTENT vs category/service | same | High cluster | P1 |
| `/solutions/security` | Solution | KEEP / RESTRUCTURE copy (consult-first; not AV storefront clone) | same | High | P1 |
| `/solutions/backup` | Solution | KEEP; distinguish license vs DR service | same | Medium | P1 |
| `/solutions/license-management` | Solution | KEEP (NAV-02 canonical) | same | Low | — |
| `/solutions/by-need` | Soft landing | DEMOTE from nav; KEEP URL | same | Low | P2 |
| `/solutions/productivity` | Missing (ADR stale) | REDIRECT if any external links (**UNKNOWN**) | `/solutions/microsoft-365-office` | Low | P3 |

---

## F. Business pages

| Current URL | Current Type | Proposed Action | Target URL | SEO Risk | Priority |
|-------------|--------------|-----------------|------------|----------|----------|
| `/business/volume-licensing` | Business | KEEP | same | Low | — |
| `/business/subscriptions` | Business | KEEP | same | Low | — |
| `/business/contracts` | Business | KEEP | same | Low | — |
| `/business/licensing-consulting` | Business | KEEP | same | Low | — |
| `/business/implementation` | Business | RESTRUCTURE label/role vs `/services/*` | same | Medium | P1 |

---

## G. Services

| Current URL | Current Type | Proposed Action | Target URL | SEO Risk | Priority |
|-------------|--------------|-----------------|------------|----------|----------|
| `/services/microsoft-365-email-deployment` | Service | KEEP | same | Low | — |
| `/services/email-data-migration` | Service | KEEP | same | Low | — |
| `/services/cloud-server` | Service | KEEP or RESTRUCTURE slug after PDP rename | same or `/services/vps-server-deployment` | Medium if renamed | P1 |
| `/services/backup-disaster-recovery` | Service | KEEP | same | Low | — |
| `/services/security-deployment` | Service | KEEP | same | Low | — |
| `/services/microsoft-365-management` | Service | KEEP | same | Low | — |
| `/services/managed-it` | Service | KEEP | same | Low | — |

---

## H. Knowledge

| Current URL | Current Type | Proposed Action | Target URL | SEO Risk | Priority |
|-------------|--------------|-----------------|------------|----------|----------|
| `/kien-thuc/huong-dan` | Listing | KEEP | same | Low | — |
| `/kien-thuc/chuyen-sau` | Listing | KEEP | same | Low | — |
| `/kien-thuc/tin-tuc` | Listing | KEEP | same | Low | — |
| `/kien-thuc/huong-dan/microsoft-365-cho-doanh-nghiep-chon-goi-nao-phu-hop` | Article | KEEP | same | Low | — |
| `/kien-thuc/huong-dan/windows-11-pro-vs-home` | Article | KEEP | same | Low | — |
| `/kien-thuc/huong-dan/cach-trien-khai-microsoft-365-cho-doanh-nghiep-tu-a-z` | Article | KEEP | same | Low | — |
| `/kien-thuc/chuyen-sau/subscription-software-la-gi-cach-hoat-dong-va-chi-phi` | Article | KEEP | same | Low | — |
| `/kien-thuc/chuyen-sau/chi-phi-microsoft-365-cho-doanh-nghiep-duoc-tinh-nhu-the-nao` | Article | KEEP | same | Low | — |
| `/kien-thuc/chu-de/ban-quyen` | Topic | KEEP | same | Low | — |
| `/kien-thuc/chu-de/windows` | Topic | KEEP | same | Low | — |
| `/kien-thuc/chu-de/m365` | Topic | KEEP | same | Low | — |
| `/kien-thuc/chu-de/doanh-nghiep` | Topic | KEEP | same | Low | — |
| `/kien-thuc/chu-de/bao-mat` | Topic | KEEP | same | Low | — |
| `/blog` | Legacy | KEEP redirect (already 308) | `/kien-thuc/tin-tuc` | Low | — |
| `/knowledge` | Broken | REDIRECT hub | `/kien-thuc` | Medium | **P1** |
| `/knowledge/news` | Broken footer target | REDIRECT | `/kien-thuc/tin-tuc` | Medium | **P0** |

---

## I. Policies & static pages

| Current URL | Current Type | Proposed Action | Target URL | SEO Risk | Priority |
|-------------|--------------|-----------------|------------|----------|----------|
| `/policy/terms` | Static | KEEP | same | Low | — |
| `/policy/delivery` | Static | KEEP | same | Low | — |
| `/policy/refund` | Static | KEEP | same | Low | — |
| `/policy/warranty` | Static | KEEP | same | Low | — |
| `/policy/privacy` | Static | KEEP | same | Low | — |
| `/policy/payment` | Static | KEEP | same | Low | — |
| `/policy/support` | Static | KEEP | same | Low | — |
| `/policy/complaint` | Static | KEEP | same | Low | — |
| `/policy/pricing` | Static | KEEP | same | Low | — |
| `/policy/service-provision` | Static | KEEP | same | Low | — |
| `/policy/anti-bribery-anti-corruption` | Static | KEEP | same | Low | — |
| `/pages/shopping-guide` | Static | KEEP | same | Low | — |
| `/pages/payment-guide` | Static | KEEP | same | Low | — |

---

## J. Non-public (no migration)

| Pattern | Action |
|---------|--------|
| `/account/**`, `/checkout/**`, auth routes, `/admin/**`, `/api/**`, `/demo/**` | N/A — remain non-indexable |

---

## K. Summary counts (matrix actions)

| Action class | Approx. URL count |
|--------------|------------------:|
| KEEP (as-is or light polish) | ~70+ |
| KEEP + FIX | ~10 (categories H1 + hubs hygiene) |
| RESTRUCTURE / rename candidates | 2–3 (`cloud-server` product/service, business implementation labeling) |
| NOINDEX / UNPUBLISH candidates | 4 empty brands |
| REDIRECT gaps to add | `/knowledge`, `/knowledge/news` (+ optional productivity/office alias) |
| REMOVE | **0** recommended without GSC/backlink review |

**No migration should be executed until Owner approval.**

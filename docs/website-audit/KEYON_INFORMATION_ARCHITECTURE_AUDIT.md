# KEYON — Information Architecture Audit

**Status:** AUDIT ONLY — no changes applied  
**Date:** 2026-12-18  
**Companion:** `KEYON_WEBSITE_FULL_INVENTORY.md`  
**Architecture baseline:** ADR-006 (Accepted) + frozen nav in `web/src/storefront/nav/ia.ts`

---

## 1. Executive architecture assessment

KEYON already has a **sound conceptual model** (Brand ≠ Category ≠ Solution ≠ Service ≠ Business ≠ Navigation). Implementation Phase 1–2 of ADR-006 is largely shipped.

The current pain is **not missing layers** — it is **layer collision in labels, URLs, and customer journeys**:

1. Same Vietnamese labels appear in Products, Solutions, and Services (`Cloud & Hạ tầng`, `Bảo mật`, backup).
2. One **slug collision**: product `/products/cloud-server` (VPS Linux) vs service `/services/cloud-server` (deployment).
3. Catalog is **thin and consumer-skewed** while navigation advertises full B2B/MSP depth.
4. Category pages use wrong visible H1 (`Cửa hàng`) despite correct title tags.
5. Empty brand pages and a stale `/knowledge/news` link damage trust and SEO hygiene.
6. B2C vs B2B is **not a first-class taxonomy** — only implied by page type and CTA.

**Overall grade (IA health):** usable for a small catalog, **not scalable** without tightening roles and emptying/hiding hollow shelves.

---

## 2. Navigation audit

### 2.1 Structure

| Criterion | Score | Finding |
|-----------|-------|---------|
| Findability | Medium | 6 megas cover destinations, but parallel Cloud/Security paths confuse |
| Clarity | Medium–Low | “Giải pháp” vs “Dịch vụ” vs “Doanh nghiệp” unclear to non-IT buyers |
| Consistency | Medium | Code IA consistent; footer CMS lagging (`/knowledge/news`) |
| Scalability | Low–Medium | Adding brands/categories will widen megas further; brands correctly **not** forced into primary nav (good) |
| Depth | OK | 2 levels (mega → leaf); not excessively nested |
| Mobile | Assumed OK per ADR exit criteria | Accordion mirrors desktop destinations (code); live mobile UX **spot-check limited** |

### 2.2 Redundant / confusing menu items

| Issue | Priority | Detail |
|-------|----------|--------|
| Duplicate topical labels across megas | **P1** | Cloud / Bảo mật / Backup appear under Products **and** Solutions (and related Services) |
| Business “Dịch vụ triển khai” vs Services mega | **P1** | `/business/implementation` vs `/services/*` — same mental model for buyers |
| `Giải pháp theo nhu cầu` | **P2** | Soft landing; overlaps consulting CTA |
| FAQ under Kiến thức **and** Support | **P3** | Acceptable cross-link, mild redundancy |
| Footer missing strong Services column (observed) | **P2** | Homepage link scrape lacked `/services` deep links |
| Stale `/knowledge/news` | **P0** | Live homepage still emits legacy path |

### 2.3 Products mixed with solutions?

**Yes, at the label layer.** Destinations differ (`/categories/*` vs `/solutions/*`) but copy and mega titles reuse the same nouns. A customer cannot tell whether “Bảo mật” means “buy antivirus now” or “explore a security program.”

### 2.4 Personal vs business in menu?

**Weak.** No “Cá nhân” / “Doanh nghiệp” product split in Sản phẩm mega. “Doanh nghiệp” mega is buying-motion, not product taxonomy. Consumer AV and Windows Server sit in the same Products tree.

---

## 3. Product catalog & category audit

### 3.1 Current classification model

**Primary:** product-type shelves (`windows`, `office`, `adobe`, `autodesk`, `security`, `backup`, `cloud`).  
**Secondary:** Brand pages.  
**Not primary:** use-case, personal-vs-business, license type, subscription model (filters exist in shop utils but are not IA pillars).

### 3.2 Live catalog shape (16 PDPs)

| Shelf | Live SKUs | Fit |
|-------|-----------|-----|
| windows | Home, Pro, Pro Workstation, Server 2025 | Mixes B2C OS + B2B server — **should eventually split or facet** |
| office | Office 2024 Home, M365 Personal | **Missing** M365 Business / Apps for Business PDPs despite B2B messaging |
| security | 3× Kaspersky + Bitdefender | Almost entirely **consumer AV**; no EDR/XDR |
| backup | Acronis Cyber Protect Cloud | Thin; enterprise tone OK |
| cloud | VPS Linux (`cloud-server`), VPS Windows, Dedicated | Infra rental — different commerce model than licenses |
| adobe / autodesk | 1 each | Thin but coherent |

### 3.3 Empty / misleading shelves

| Item | Finding | Priority |
|------|---------|----------|
| Brands eset / norton / mcafee / vmware | Indexed brand pages with **0** sitemap PDPs | **P1** |
| Category `backup` | Only 1 PDP | Acceptable; avoid over-promising in nav copy |
| Hypothetical eSIM / EDR | **Not in catalog** | Do not create categories yet |

### 3.4 Misclassification / multi-category products

- No evidence of one SKU assigned to multiple category URLs (categories are exclusive keys).
- **Naming misclassification:** PDP slug `cloud-server` titles as **VPS Linux** — slug implies generic cloud server / collides with service.
- Windows Server under `windows` is logical for “OS family” but poor for “enterprise server software” discovery.

### 3.5 Recommended classification model for KEYON

Given actual inventory (licenses + a few infra SKUs + professional services):

1. **Keep type shelves** for shop (fast buy).  
2. **Add audience facet** (Personal / Business) as filter + PDP badge — not six new top nav items.  
3. **Keep Solutions** for problem framing (thin content, deep links to categories/PDPs/services).  
4. **Keep Services** for scoped delivery/MSP — never as product shelves.  
5. **Defer** eSIM / EDR / XDR categories until SKUs exist.

---

## 4. Product vs Solution vs Landing vs Service

| Layer | Intended role (ADR + e-comm best practice) | Current quality | Main issue |
|-------|--------------------------------------------|-----------------|------------|
| PDP | Identity, editions, price, buy | Present for 16 SKUs | Some titles thin (`VPS Linux`); slug collisions |
| Category | Browse / SEO for shelf | Titles OK | H1 always “Cửa hàng” (**P0 UX/SEO**) |
| Solution | Problem → recommended products | Soft landings with CTAs to categories | Content often mirrors category intent |
| Business | How to buy/renew/consult with KEYON | Clearer | Implementation overlaps Services |
| Service | Deploy/manage scoped work | Clear topics | Naming overlaps Cloud product |
| Knowledge | Education | Good URL IA (`/kien-thuc`) | Thin article count (5) |
| Campaign landing | Paid traffic specific | Mostly hubs + quote | No explosion of ad LPs (good) |

### Duplicate-purpose clusters

| Cluster | URLs | Verdict |
|---------|------|---------|
| Cloud | `/categories/cloud`, `/solutions/cloud`, `/services/cloud-server`, `/products/cloud-server`, `/products/vps-windows`, `/products/dedicated-server` | **Highest overlap** — needs role matrix |
| Security | `/categories/security`, `/solutions/security`, `/services/security-deployment`, 4 AV PDPs | Solution currently ≈ category for consumer AV |
| Backup | category + solution + service + Acronis PDP | Acceptable if copy distinguishes **license** vs **deployment** |
| M365 | category office + solution + 2 services + articles + Personal PDP | Strong theme; **gap** on Business SKU |

---

## 5. Customer journey simulations

### Journey 1 — Individual antivirus buyer

| Step | Observation |
|------|-------------|
| Start | Homepage or Google “kaspersky bản quyền” |
| Menu | Sản phẩm → Bảo mật |
| Clicks | ~2–3 to category or brand; +1 to PDP |
| Intuitive? | **Yes** for Kaspersky/Bitdefender |
| Confusion | Solutions → Bảo mật feels similar; enterprise security language on thin consumer shelf |
| CTA | Buy on PDP — matches intent |
| Dead ends | Empty ESET/Norton/McAfee brands if landed via brand index |

**Friction:** Low–Medium. **P1** empty brands.

### Journey 2 — Microsoft license buyer (M365 / Windows Server)

| Step | Observation |
|------|-------------|
| Start | Sản phẩm → Microsoft 365 & Office **or** Windows & OS; or Brands → Microsoft |
| Clicks | 2–4 |
| Intuitive? | Partial |
| Confusion | Expects M365 Business; sitemap only shows **M365 Personal** + Office Home. Windows Server is under Windows shelf (OK) but B2B buyers may look under Doanh nghiệp first and not see SKUs |
| CTA | PDP buy vs Quote — OK if stocked; Business SKU gap forces quote path |

**Friction:** Medium. Catalog gap > nav gap.

### Journey 3 — Enterprise security (EDR/XDR)

| Step | Observation |
|------|-------------|
| Start | Giải pháp → Bảo mật or Dịch vụ → Triển khai bảo mật |
| Result | Lands on consumer AV category / soft solution / service consult |
| Reach correct product? | **No EDR/XDR SKU exists** |
| Confusion | High — marketing depth > catalog |

**Friction:** High (expectation mismatch). **Do not invent category**; adjust promises / CTA to consult-only until SKUs exist.

### Journey 4 — Business IT manager (Managed IT / MSP)

| Step | Observation |
|------|-------------|
| Start | Dịch vụ → Managed IT / MSP **or** Doanh nghiệp |
| Clicks | 2 |
| Intuitive? | **Yes** if they open Dịch vụ |
| Confusion | May open Giải pháp or Doanh nghiệp first; Managed IT only under Services |
| CTA | Quote / contact — matches |

**Friction:** Medium (discoverability depends on choosing correct mega).

### Journey 5 — eSIM traveler

| Step | Observation |
|------|-------------|
| Start | Any |
| Result | **No eSIM** — `/esim` 404 |
| Menu | None |

**Friction:** N/A — product not offered. Do not add nav.

---

## 6. SEO architecture audit

### 6.1 URL structure

| Pattern | Status |
|---------|--------|
| `/products/{slug}` PDP | Good |
| `/categories/{slug}` | Good (ADR amend) |
| `/solutions/{slug}`, `/services/{slug}`, `/business/{slug}` | Good separation |
| `/kien-thuc/...` Vietnamese | Good |
| `/brands/{slug}` | Good |

Unnecessary wholesale URL rename: **not recommended**.

### 6.2 Technical SEO findings

| Finding | Priority | Evidence |
|---------|----------|----------|
| Sitemap duplicate `/categories` | **P2** | `MAIN_SEO_PATHS` + explicit push in `sitemap.ts` |
| Category H1 = “Cửa hàng” on all category URLs | **P0** | Live `/categories/windows`; `ShopView.tsx` |
| `/knowledge` 404 vs ADR 301 | **P1** | Live fetch; homepage still links `/knowledge/news` |
| Empty brand indexability | **P1** | 4 brands, 0 PDPs |
| Canonicals present on sampled pages | OK | Live fetch |
| robots.txt Disallow private areas | OK | Live |
| Cloudflare AI crawler blocks | OK / policy | Live robots |
| Keyword cannibalization Cloud/Security triples | **P1** | Overlapping titles/intents |
| Schema | Partial | ItemList on categories present; full Product/Org coverage **NOT fully verified** |
| Thin knowledge corpus (5 articles) | **P2** | Sitemap |
| Stale ADR `/solutions/productivity` | **P3** docs | Live 404; code uses `microsoft-365-office` |

### 6.3 Keyword group check (verified targeting, not assumed)

| Keyword theme | Competing URLs | Cannibalization risk |
|---------------|----------------|----------------------|
| Mua phần mềm bản quyền | `/`, `/products`, `/categories` | Medium — acceptable hub split if titles differ |
| Phần mềm diệt virus / Kaspersky / Bitdefender | category security + PDPs + solution security | Medium — PDPs should win; solution must not rank as SKU page |
| Microsoft 365 bản quyền / doanh nghiệp | solution + category + articles + Personal PDP | **High for “doanh nghiệp”** — Business SKU missing; content over-promises |
| Windows Server bản quyền | PDP Server 2025 + windows category | Low–Medium |
| Bảo mật doanh nghiệp / EDR | solution/service only | High intent mismatch (no product) |
| Managed IT / MSP | `/services/managed-it` | Low (clear) |
| Cloud / VPS | category, solution, service, 3 PDPs | **High** — especially `cloud-server` slug |

### 6.4 Internal linking

Strengths: Solutions CTAs point to categories; Business cross-links; Knowledge themes align Microsoft.  
Weaknesses: Footer legacy knowledge link; empty brands still linked from `/brands`; Products vs Categories dual hubs without strong differentiation copy.

---

## 7. Scalability & future expansion

| Product group | Status now | Nav readiness |
|---------------|------------|---------------|
| Microsoft licensing | Partial (Personal/Home/Windows/Server) | Ready via office/windows |
| Microsoft Cloud (tenant services) | Mostly services pages | OK under Services |
| Endpoint Security (consumer) | Present | OK |
| EDR / XDR | **Absent** | Do **not** add nav yet |
| Backup & DR | Thin product + service | OK |
| Cloud infra rental | Present | Rename collision first |
| Managed IT / MSP | Service page only | OK |
| Digital subscriptions / eSIM | **Absent** | Do not create shelf |

**Scalability risk:** Adding more Solutions/Services that mirror category names will worsen cannibalization. Prefer **fewer solutions**, richer PDPs/categories, and audience filters.

---

## 8. Prioritized findings

### P0 — Critical

1. Category pages render H1 **“Cửa hàng”** instead of category name (UX + on-page SEO).  
2. Live link to `/knowledge/news` (broken/legacy).  
3. Slug/title collision: `/products/cloud-server` (VPS Linux) vs `/services/cloud-server`.

### P1 — High

4. Overlapping Cloud / Security / Backup intents across Category–Solution–Service.  
5. Empty indexed brands (ESET, Norton, McAfee, VMware).  
6. Weak B2B/B2C separation; M365 Business SKU gap vs B2B messaging.  
7. `/knowledge` 404 despite ADR.  
8. Business implementation vs Services mega boundary unclear.  
9. Enterprise security journey dead-ends (no EDR/XDR).  

### P2 — Medium

10. Sitemap duplicate `/categories`.  
11. Solution pages too similar to category pages.  
12. Footer incomplete Services representation.  
13. Thin article set for Knowledge SEO.  
14. `by-need` solution low unique value.

### P3 — Low

15. FAQ dual placement.  
16. ADR text still mentions `/solutions/productivity`.  
17. Minor label polish (English/Vietnamese mix in Services).

---

## 9. What is working (preserve)

- Six-mega IA with Brands **out** of primary nav.  
- `/categories/{slug}` canonical shop shelves.  
- `/kien-thuc` Vietnamese knowledge tree.  
- Distinct hubs for Business buying motion vs Services delivery.  
- Limited number of campaign landings (no LP sprawl).  
- Legacy `/blog` and `?cat=` redirects working.

---

**Next:** `KEYON_PROPOSED_INFORMATION_ARCHITECTURE.md` (proposal only — pending Owner approval).

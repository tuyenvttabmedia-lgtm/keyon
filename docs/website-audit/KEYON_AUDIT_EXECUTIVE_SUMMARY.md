# KEYON — Website IA & Catalog Audit — Executive Summary

**FINAL STATUS: `AUDIT_COMPLETE` → Owner Direction locked in `KEYON_IA_BASELINE_v1.md`**  
**Implementation status:** `BASELINE_LOCKED_AWAITING_PHASE_A`  
**Date:** 2026-12-18 (audit) · Baseline confirmed 2026-12-18  
**Site:** https://keyon.vn/  
**Scope (audit):** Analysis only — **no code, DB, URL, SEO, content, or deploy changes**  
**Next:** Follow `KEYON_IA_BASELINE_v1.md` Phase A→F after explicit start of implementation.

### Report pack

1. `KEYON_WEBSITE_FULL_INVENTORY.md`  
2. `KEYON_INFORMATION_ARCHITECTURE_AUDIT.md`  
3. `KEYON_PROPOSED_INFORMATION_ARCHITECTURE.md`  
4. `KEYON_PAGE_MIGRATION_MATRIX.md`  
5. `KEYON_AUDIT_EXECUTIVE_SUMMARY.md` (this file)

---

## 1. Current architecture assessment

KEYON’s **layer model is correct** (ADR-006): Products buy SKUs, Solutions frame problems, Business handles enterprise purchasing motion, Services deliver scoped IT work, Knowledge educates.

The live site struggles because those layers **reuse the same words and sometimes the same slugs**, while the **sellable catalog is small (16 PDPs)** and skewed to consumer software + a few infra rentals. Navigation advertises a fuller B2B/security/MSP story than the shelf can fulfill.

**Verdict:** Foundation OK · Execution noisy · Not ready to scale categories/menus without cleanup.

---

## 2. Counts (discovered — not estimated)

| Metric | Value | Source |
|--------|------:|--------|
| Sitemap entries (raw) | **94** | Live `sitemap.xml` |
| Unique sitemap URLs | **93** | Deduped (`/categories` duplicated) |
| Active product detail pages | **16** | Sitemap `/products/*` |
| Public product categories | **7** (+ `other` in code, not public) | `PRODUCT_CATEGORY_KEYS` + sitemap |
| Active brands in sitemap | **11** | Sitemap |
| Brands with 0 PDPs in sitemap | **4** | eset, norton, mcafee, vmware |
| Solution detail pages | **6** | + hub |
| Service detail pages | **7** | + hub |
| Business detail pages | **5** | + hub |
| Indexed knowledge articles | **5** | Sitemap |
| Topic archives | **5** | Sitemap |
| Policy pages | **11** | + hub |
| Static CMS pages | **2** | shopping/payment guides |
| Primary nav megas | **6** | `ia.ts` |
| Overlapping topic clusters (Cloud / Security / Backup) | **3 major** | Audit |
| Redundant / confusing menu patterns | **≥6** | Duplicate labels, Business vs Services “triển khai”, by-need, FAQ dual, footer stale link, empty brands in discovery |
| eSIM pages | **0** | `/esim` 404 |
| EDR/XDR PDPs | **0** | Not in catalog |

Local Prisma was **not** used as catalog truth (seed/test pollution).

---

## 3. Top 10 UX issues

1. **P0** — Category pages show H1 “Cửa hàng” instead of the category name.  
2. **P0** — Product slug `/products/cloud-server` displays as “VPS Linux” and collides mentally/technically with `/services/cloud-server`.  
3. **P0** — Homepage still links `/knowledge/news` (legacy; not canonical Knowledge IA).  
4. **P1** — Identical labels (Cloud, Bảo mật, Backup) across Products and Solutions.  
5. **P1** — Empty brand pages (ESET/Norton/McAfee/VMware) in the brand index.  
6. **P1** — B2B messaging (M365 doanh nghiệp, enterprise security) without matching Business SKUs / EDR.  
7. **P1** — “Doanh nghiệp → Dịch vụ triển khai” overlaps “Dịch vụ” mega.  
8. **P1** — Enterprise security journey dead-ends on consumer AV.  
9. **P2** — `/products` vs `/categories` dual hubs without clear shopper explanation.  
10. **P2** — Soft solution `/solutions/by-need` adds nav noise with little unique value.

---

## 4. Top 10 SEO risks

1. **P0** — Wrong H1 on all category URLs undermines on-page relevance.  
2. **P1** — Keyword cannibalization in Cloud cluster (category + solution + service + 3 PDPs).  
3. **P1** — Security intent split between category (buy AV) and solution (enterprise narrative).  
4. **P1** — “Microsoft 365 doanh nghiệp” content/solution without Business PDP.  
5. **P1** — Indexable empty brand URLs.  
6. **P1** — `/knowledge` 404; footer legacy path leaks crawl/UX equity.  
7. **P2** — Duplicate `/categories` in sitemap.  
8. **P2** — Thin Knowledge corpus (5 articles) vs ambitious hub IA.  
9. **P2** — Schema completeness beyond spot-checks **NOT FULLY VERIFIED**.  
10. **P3** — Stale ADR reference to `/solutions/productivity` (404) vs live `microsoft-365-office`.

GSC traffic/backlinks per URL: **UNKNOWN** (no access this audit).

---

## 5. Recommended future architecture (summary)

- Keep **6 megas**; fix **labels and roles**, don’t add menus.  
- Keep type-based **categories**; add **Personal/Business facets** on shop/PDP — not new top-level items.  
- Solutions: **lean** (≤5 in mega); problem framing only; deep-link to categories/PDPs/services.  
- Services: delivery/MSP only; rename Cloud service label to avoid PDP clash.  
- Rename or retarget **`/products/cloud-server` → clearer VPS Linux slug** (Owner approval + 301).  
- Unpublish/noindex **empty brands** or stock them.  
- Restore **`/knowledge` → `/kien-thuc`** redirects; purge footer legacy links.  
- Do **not** create eSIM/EDR/XDR categories until products exist.  
- Prefer enriching **PDP + Category + few Solutions** over new landing pages.

Full tree: `KEYON_PROPOSED_INFORMATION_ARCHITECTURE.md`.

---

## 6. Implementation roadmap (after approval only)

| Phase | Work | Depends on Owner |
|-------|------|------------------|
| **A — Hygiene (1–3 days)** | Fix category H1; footer `/knowledge/news`; add `/knowledge` 301s; sitemap dedupe | Approve quick Outer Layer fixes |
| **B — Collision (3–5 days)** | PDP `cloud-server` rename + 301; service label disambiguation; nav label qualifiers | Approve URL rename |
| **C — Trust (2–4 days)** | Empty brand policy (noindex/unpublish/stock); Business vs Services copy boundary | Choose brand policy |
| **D — Intent (1–2 weeks)** | Rewrite Solution pages to non-category clones; security consult-first; demote by-need | Approve solution strategy |
| **E — Catalog (business)** | Add M365 Business (and real enterprise security) SKUs before promising them in IA | Commercial/supply decision |
| **F — Measure** | GSC map before any further redirects | Access |

**Do not start A–F until Owner decisions below are explicit.**

---

## 7. Owner Decision section — LOCKED

Canonical baseline: **`KEYON_IA_BASELINE_v1.md`**.

| ID | Decision | Locked choice |
|----|----------|---------------|
| D1 | Navigation | Keep **6 megas**; labels/children per Baseline §2 |
| D2 | Categories | Keep **7 shelves**; Audience/Brand/License = **filters**, not new category URLs; no EDR/eSIM shelves |
| D3 | Solutions | **5** mega solutions; demote `by-need`; rewrite to non-category clones (Phase D) |
| D4 | PDP templates | **3 variants** in one PDP system |
| D5 | URLs | **Keep** `/products/cloud-server` (display = VPS Linux); **301** `/knowledge` → `/kien-thuc`, `/knowledge/news` → `/kien-thuc/tin-tuc`; no bulk renames without GSC |
| D6 | Empty brands | Hide from nav + sitemap; SEO check before noindex/unpublish |
| D7 | Order | **Phase A → F** as in Baseline §8 |

---

## 8. Stop condition (audit) / handoff

Audit itself performed **no** implementation. Owner Direction is confirmed.

**Next gate:** start **Phase A – Website Hygiene** only when Owner (or follow-on task) explicitly begins implementation against `KEYON_IA_BASELINE_v1.md`.

**`BASELINE_LOCKED_AWAITING_PHASE_A`**

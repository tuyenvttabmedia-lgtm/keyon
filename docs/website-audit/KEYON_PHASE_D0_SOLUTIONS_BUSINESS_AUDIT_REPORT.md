# KEYON — Phase D0 Solutions & Business Discovery / Content Audit

**Final verdict:** `D0_COMPLETE_READY_FOR_OWNER_REVIEW`  
**Mode:** READ-ONLY — discovery only (no code / content / CMS / DB write / deploy)  
**Audit date (UTC):** 2026-12-18  
**Site:** https://keyon.vn  

---

## 0. Git / environment evidence

| Item | Value |
|------|--------|
| Local branch | `main` |
| Local HEAD (docs tip) | `e95d20aec028648b34a1ee223a27f737504e86ac` — Phase C1 prod deploy report |
| Working tree at audit start | clean (`main...origin/main`) |
| Authorized Phase C1 app commit (prod pin) | `11d75619dc8eea60f0408c8f2498eba36d190365` |
| Prior prod baseline | `9e5bd2b` (Phase B) |
| Production verification | Live HTTP/HTML + read-only catalog evidence from C0/C1 (16 active SKUs) |
| This D0 deliverable | Docs-only report; **no** app change; **no** production deploy |

**Authoritative docs used (all found under expected paths):**

1. `docs/website-audit/KEYON_IA_BASELINE_v1.md` (**locked IA — precedence**)
2. `docs/adr/ADR-006-storefront-ia.md` (note: older ADR still mentions `/solutions/productivity`; baseline + prod use `/solutions/microsoft-365-office`)
3. `docs/website-audit/KEYON_WEBSITE_FULL_INVENTORY.md`
4. `docs/website-audit/KEYON_PROPOSED_INFORMATION_ARCHITECTURE.md`
5. `docs/website-audit/KEYON_PHASE_B_IMPLEMENTATION_REPORT.md`
6. `docs/website-audit/KEYON_PHASE_B_PRODUCTION_DEPLOY_REPORT.md`
7. `docs/website-audit/KEYON_PHASE_C0_CATALOG_DISCOVERY_REPORT.md`
8. `docs/website-audit/KEYON_PHASE_C1_IMPLEMENTATION_REPORT.md`
9. `docs/website-audit/KEYON_PHASE_C1_PRODUCTION_DEPLOY_REPORT.md`

---

## 1. Executive summary

### Current state

- Phase A–C closed (C with limitations). Prod app remains pinned at **`11d7561`**.
- Solutions / Business / Services **routes and mega IA from Phase B are structurally correct** and live (HTTP 200, correct canonicals).
- Content quality is **uneven**: several landings are polished marketing shells; product/service **reality wiring** is incomplete or misleading in places.

### Overall readiness for Phase D1

**Ready for Owner-scoped D1** after decisions in §10. D1 should be **content/CTA/link correctness**, not IA redesign and not catalog expansion.

### Main risks (ranked)

1. **Broken conversion (P0):** `/business/implementation` primary CTA → `/products/keyon-license-handover` returns **HTTP 404** on production.
2. **Overclaim / wrong featured SKUs (P0):**  
   - `/solutions/microsoft-365-office` features **Windows** PDPs (`windows-11-home`, `windows-11-pro`) alongside Office/M365.  
   - `/solutions/cloud` features **Acronis Cyber Protect Cloud** (backup SKU) as “cloud” infrastructure.  
   - `/solutions/security` copy describes email / identity / network pillars while live featured SKUs are **consumer antivirus** only.
3. **Label inconsistency (P0/P1):** Nav baseline = “Hỗ trợ bàn giao license”, but page title/meta/breadcrumb/footer/FAQ still say **“Dịch vụ triển khai”** — confuses Business vs Services.
4. **Missing Solutions ↔ Services bridges:** No solution page currently deep-links related `/services/*` (all five solution detail pages: `services=[]` in live HTML).
5. **Thin backup merchandising:** Only **1** active backup SKU (Acronis); page still speaks broadly about PC/server/M365/Cloud backup.
6. **SEO gap:** Solutions/Business pages generally **lack BreadcrumbList JSON-LD** (Services have it). Visual breadcrumbs exist in UI.

### Most important recommendations

1. Fix or remove the broken handover SKU CTA; route customers to `/contact/quote?intent=implementation` until a real SKU exists.  
2. Tighten featured-product loaders so Solutions only surface **category-true** active SKUs (no Windows under M365-office; no Acronis under Cloud infra).  
3. Align all “implementation” wording to baseline **Hỗ trợ bàn giao license**; keep technical deploy on `/services/*`.  
4. Add verified cross-links: Solutions → relevant Categories + Services + Quote (not a second catalog).  
5. Soften Security/Backup claims to match the 16-SKU reality; prefer consultation CTAs where enterprise capability is not sellable yet.

**No D1 implementation has started in this phase.**

---

## 2. Route inventory

### 2.1 Solutions

| URL | HTTP | In sitemap | Mega menu | Notes |
|-----|------|------------|-----------|--------|
| `/solutions` | 200 | Yes | Hub | Hub landing |
| `/solutions/microsoft-365-office` | 200 | Yes | Yes | Canonical solution |
| `/solutions/cloud` | 200 | Yes | Yes | Canonical |
| `/solutions/security` | 200 | Yes | Yes | Canonical |
| `/solutions/backup` | 200 | Yes | Yes | Canonical |
| `/solutions/license-management` | 200 | Yes | Yes | Canonical |
| `/solutions/by-need` | 200 | Yes | **No** (demoted) | Still public + sitemap |
| `/solutions/productivity` | **404** | No | No | ADR legacy path; correctly absent |

### 2.2 Business (+ quote)

| URL | HTTP | In sitemap | Mega menu |
|-----|------|------------|-----------|
| `/business` | 200 | Yes | Hub |
| `/business/volume-licensing` | 200 | Yes | Yes |
| `/business/subscriptions` | 200 | Yes | Yes |
| `/business/contracts` | 200 | Yes | Yes |
| `/business/licensing-consulting` | 200 | Yes | Yes |
| `/business/implementation` | 200 | Yes | Yes (“Hỗ trợ bàn giao license”) |
| `/contact/quote` | 200 | Yes | Linked as quote endpoint |
| `/contact/sales` | redirect → `/contact/quote` | — | Legacy |

### 2.3 Services (boundary reference)

| URL | HTTP | In sitemap | Structured data (live) |
|-----|------|------------|-------------------------|
| `/services` | 200 | Yes | — |
| `/services/microsoft-365-email-deployment` | 200 | Yes | BreadcrumbList + FAQPage |
| `/services/email-data-migration` | 200 | Yes | BreadcrumbList + FAQPage |
| `/services/cloud-server` | 200 | Yes | BreadcrumbList |
| `/services/backup-disaster-recovery` | 200 | Yes | BreadcrumbList + FAQPage |
| `/services/security-deployment` | 200 | Yes | BreadcrumbList + FAQPage |
| `/services/microsoft-365-management` | 200 | Yes | BreadcrumbList + FAQPage |
| `/services/managed-it` | 200 | Yes | BreadcrumbList + FAQPage |

**Implementation sources:** dedicated landings under `web/src/storefront/components/solutions/*`, `.../business/*`, `.../services/*`; routers `solutions/[slug]/page.tsx`, `business/[slug]/page.tsx`, `services/[slug]/page.tsx`.

---

## 3. Solutions page-by-page assessment

### 3.1 `/solutions/microsoft-365-office`

| Field | Finding |
|-------|---------|
| Title / meta | `Microsoft 365 & Office \| KEYON` — OK |
| Canonical | `https://keyon.vn/solutions/microsoft-365-office` — OK |
| H1 | “Microsoft 365 & Office cho công việc hiện đại” |
| Audience | Personal / team / enterprise (work modes in UI) |
| Problem / solution | License productivity stack; handover + account tracking |
| Category links | `/categories/office` (primary) — VERIFIED |
| Featured SKUs (live) | `microsoft-365-personal`, `office-2024-home`, **`windows-11-home`**, **`windows-11-pro`** |
| Service links | **None** |
| CTAs | Category + `/contact/quote` |
| Structured data | No BreadcrumbList JSON-LD |
| Overlap | `/categories/office`, home M365 panel (also mixes Windows), Knowledge M365 articles, `/services/microsoft-365-email-deployment` |
| Reality check | **PARTIAL** — Office/M365 SKUs real; Windows featured is **category-wrong** for this solution; no M365 Business SKU (C0 gap); Teams search link may be empty |

**Recommended D1 direction:** Restrict featured loader to `categoryKey=office` (and true M365/Office names). Move Windows messaging to `/categories/windows` or Cloud/OS journeys. Link Services email deployment as optional technical path. Prefer quote when Business SKUs absent.

### 3.2 `/solutions/cloud`

| Field | Finding |
|-------|---------|
| Title / meta | Cloud & hạ tầng — accurate for VPS/Dedicated |
| H1 | “Cloud & Hạ tầng cho doanh nghiệp” |
| Audience | SMB → growing → large (segment cards) |
| Problem / solution | Infra packages; self-managed OS; KEYON support ≠ managed IT |
| Category links | `/categories/cloud` — VERIFIED |
| Featured SKUs (live) | `cloud-server`, `vps-windows`, `dedicated-server`, **`acronis-cyber-protect-cloud`** |
| Service links | **None** (should relate to `/services/cloud-server`, optionally managed-it) |
| CTAs | Category + quote |
| Overlap | Catalog cloud shelf, PDPs, `/services/cloud-server`, backup solution |

**Reality check:** Infra SKUs **VERIFIED**. Acronis featured = **mis-wire** (name contains “cloud”). Copy about self-managed is good; still under-links technical deployment service.

### 3.3 `/solutions/security`

| Field | Finding |
|-------|---------|
| Title | “Giải pháp bảo mật & phần mềm bảo mật” |
| H1 | “Giải pháp bảo mật cho doanh nghiệp” |
| Pillars | Device, **email**, data, **identity**, **network** |
| Featured SKUs | Bitdefender Total Security + 3× Kaspersky — all `categoryKey=security` |
| Service links | **None** → `/services/security-deployment` unused |
| CTAs | `/categories/security` + quote |

**Reality check:** Featured AV SKUs **VERIFIED**. Enterprise security outcomes (email/identity/network) are **over-broad** vs catalog (consumer/multi-device AV). Risk of misleading B2B search intent vs `/services/security-deployment`.

### 3.4 `/solutions/backup`

| Field | Finding |
|-------|---------|
| Title | Phần mềm sao lưu và khôi phục |
| Featured SKUs | Only `acronis-cyber-protect-cloud` |
| Category | `/categories/backup` — VERIFIED (1 product) |
| Service links | **None** → `/services/backup-disaster-recovery` |
| Breadth claims | PC / server / M365 / Cloud in copy |

**Reality check:** Product link **VERIFIED** but **thin**. Strategy/DR narrative overlaps Services DR page; Acronis PDP is the only buy path. Prefer consultation + honest single-SKU merchandising.

### 3.5 `/solutions/license-management`

| Field | Finding |
|-------|---------|
| H1 | “License đã mua — xem rõ trong Tài khoản KEYON” |
| Capability | Account assets, expiry visibility, renew via repurchase/quote — **not** full SAM |
| Product links | None (correct — capability page) |
| Related | Cross-links to subscriptions / volume / account |
| Service links | None |

**Reality check:** **PARTIAL / honest** relative to Account assets. Good boundary vs Business renewals. Avoid promising enterprise SAM/alerts beyond implemented account UX.

### 3.6 `/solutions/by-need` (demoted)

| Field | Finding |
|-------|---------|
| Status | 200, in sitemap, **not** in mega |
| Role | Composition / scale mixer → other solutions + consulting |
| Unique value | Light “which mix for my scale” guide |
| Overlap | Strong overlap with `/business/licensing-consulting` and Solutions hub |

**Recommendation:** Keep URL (baseline allows). Consider sitemap demotion or clearer “guide → consult” CTA in D1; do **not** re-add to mega.

### 3.7 Solutions hub `/solutions`

Cards include baseline five + by-need chip in hub chrome. Primary conversion to quote. Not a product catalog — OK.

---

## 4. Business page-by-page assessment

### 4.1 `/business` (hub)

Intent: B2B entry. Links into volume / subscriptions / contracts / consulting / implementation / quote. **OK** structurally.

### 4.2 `/business/volume-licensing`

| Field | Finding |
|-------|---------|
| Intent | Volume procurement + quote |
| Process | Segment by seat bands → `/contact/quote?intent=volume-quote&volume=…` |
| Cross-links | Solutions topics (good) |
| Deliverables | Advice, quote, handover — not instant cart for enterprise volume |
| Reality | **PARTIAL** — workable **quotation** path exists; no automated volume checkout; no invented pricing |

**Gap:** Does not deeply explain procurement artifacts (PO, tax invoice, contract) — those lean on Contracts + sales process.

### 4.3 `/business/subscriptions`

| Field | Finding |
|-------|---------|
| Intent | Buy subscription terms + renew |
| CTAs | Quote with `intent=subscription-consult`; Account assets |
| Reality | Catalog has subscription-priced SKUs (M365, security, Acronis, infra monthly). **No auto-renew billing** claimed in license-management; renew is repurchase/quote — must stay consistent |

**Gap:** Clarify customer responsibility (manual renew) vs any “subscription control center” UI metaphors so they are not read as SaaS billing portal.

### 4.4 `/business/contracts`

| Field | Finding |
|-------|---------|
| Intent | Track orders/licenses; PO/contracts via sales |
| Primary CTA | `/account/orders` |
| Secondary | `/contact/quote?intent=business` |
| Reality | Useful as **account + sales bridge**; not a full CLM system. Copy correctly notes legal contracts are separate |

**Gap:** Thin on “what KEYON issues” (invoice/contract types). Risk of duplicating Account Orders UX without adding commercial clarity.

### 4.5 `/business/licensing-consulting`

| Field | Finding |
|-------|---------|
| Intent | Pre-purchase license choice |
| Form | In-page consultation → `POST /api/quote` with `sourcePath=/business/licensing-consulting` |
| Areas | Links `/categories/office`, `/categories/windows`, solutions |
| Reality | **VERIFIED** conversion path (quote API) |

**Overlap:** vs `/solutions/by-need` and `/contact/quote` — acceptable if consulting stays “decision help” and quote stays “commercial request”.

### 4.6 `/business/implementation` ⚠️

| Field | Finding |
|-------|---------|
| Baseline label | **Hỗ trợ bàn giao license** |
| Live title/meta | **“Dịch vụ triển khai bản quyền phần mềm”** |
| UI breadcrumb | “Dịch vụ triển khai” |
| Body intent | License handover, activation help, IT checklist; **out-of-scope** lists infrastructure install (good) |
| Primary CTA | “Mua gói bàn giao” → `/products/keyon-license-handover` → **404** |
| Secondary | `/contact/quote?intent=implementation` — OK |
| vs Services | Boundary text exists, but **wording “triển khai”** still bleeds into Services territory |

**Responsibility recommendation (no URL change):**  
Keep route `/business/implementation` as **commercial license handover / activation support**.  
Technical deployment stays on `/services/*`.  
Rename visible strings to baseline; remove or replace missing SKU CTA.

### 4.7 `/contact/quote`

| Field | Finding |
|-------|---------|
| Role | Canonical quotation endpoint |
| Intents | `volume-quote`, `subscription-consult`, `business`, `licensing-consult`, `implementation` map to request types |
| Competing flows | Consulting also posts to `/api/quote` (same backend) — OK if UX not duplicated as second public “báo giá” brand |
| Reality | **VERIFIED** as conversion sink |

---

## 5. Solutions vs Business vs Services responsibility matrix

| Topic | Solutions | Business | Services | Correct responsibility |
|-------|-----------|----------|----------|------------------------|
| Microsoft 365 | Problem/outcomes + link office SKUs | Volume / subscription / consult / quote | Email deploy, M365 management, migration | **Solutions** = why/what; **Business** = buy/renew; **Services** = technical execute |
| Cloud / VPS | Infra outcomes + cloud category | Quote for large/custom | `/services/cloud-server` deploy | Do not sell Acronis as Cloud infra |
| Security | Security outcomes + security category | Volume/consult when multi-seat | `/services/security-deployment` | Soften email/identity/network until SKUs exist |
| Backup | Backup strategy + backup category | Quote if multi-site | `/services/backup-disaster-recovery` | One SKU today — honest CTA |
| License management | Account capability story | Subscriptions renew + contracts | — | Not SAM; not Services |
| License handover | Mentions bàn giao lightly | **`/business/implementation`** | Not Services | Fix CTA; rename to bàn giao |
| Subscription / renewal | Points to account | **`/business/subscriptions`** | — | Manual renew / quote |
| Technical deployment | Should link out | Must not claim | **`/services/*`** | Keep separate |
| Managed IT | Optional mention only | — | **`/services/managed-it`** | Services only |
| Quotation | Secondary CTA | Primary commercial | Service quotes if any | **`/contact/quote` only** public quote brand |

### Duplicate / conflict findings

| Issue | Where | Impact |
|-------|-------|--------|
| “Triển khai” label on Business page | implementation title, breadcrumb, footer, FAQ, fixture | Confuses with Services hub title “Dịch vụ triển khai…” |
| Featured wrong categories | M365←Windows; Cloud←Acronis | Misleading merchandising |
| Security pillars vs AV catalog | Security solution | Overclaim |
| by-need vs consulting | both “help me choose” | Duplicate intent (acceptable if demoted) |
| Solutions lack service links | all 5 solutions | Broken journey to technical delivery |
| Home M365 panel includes Windows | `solutions-showcase-content.ts` | Reinforces M365/Windows blend |

**Do not merge URLs** without Owner SEO decision. Prefer copy/CTA/link fixes first (lower SEO risk than redirects).

---

## 6. Product / service link verification

### 6.1 Active catalog (production, 16 SKUs) — evidence reused from C0/C1 + live featured hrefs

| Product | URL | Active | Category | Brand | Supports which solution? |
|---------|-----|--------|----------|-------|--------------------------|
| Microsoft 365 Personal | `/products/microsoft-365-personal` | Yes | office | microsoft | M365-office — **VERIFIED** |
| Office 2024 Home | `/products/office-2024-home` | Yes | office | microsoft | M365-office — **VERIFIED** |
| Windows 11 Home/Pro/PWS | `/products/windows-11-*` | Yes | windows | microsoft | OS shelf — **NOT** primary for M365-office |
| Windows Server 2025 | `/products/windows-server-2025-standard` | Yes | windows | microsoft | OS / server licensing — not cloud infra PDP |
| VPS Linux | `/products/cloud-server` | Yes | cloud | keyon | Cloud — **VERIFIED** |
| VPS Windows | `/products/vps-windows` | Yes | cloud | keyon | Cloud — **VERIFIED** |
| Dedicated Server | `/products/dedicated-server` | Yes | cloud | keyon | Cloud — **VERIFIED** |
| Kaspersky Standard/Plus/Premium | `/products/kaspersky-*` | Yes | security | kaspersky | Security — **VERIFIED** (endpoint AV) |
| Bitdefender Total Security | `/products/bitdefender-total-security` | Yes | security | bitdefender | Security — **VERIFIED** |
| Acronis Cyber Protect Cloud | `/products/acronis-cyber-protect-cloud` | Yes | backup | acronis | Backup — **VERIFIED**; Cloud solution — **NOT** |
| Adobe Illustrator | `/products/adobe-illustrator` | Yes | adobe | adobe | Not in 5 mega solutions (creative) |
| Autodesk AutoCAD LT 2027 | `/products/autodesk-autocad-lt-2027` | Yes | autodesk | autodesk | Not in 5 mega solutions |

### 6.2 Broken / missing product

| Link | Status | Class |
|------|--------|-------|
| `/products/keyon-license-handover` | **404** | **NOT_AVAILABLE** (referenced by Business implementation) |

### 6.3 Services (implementation present in repo + HTTP 200)

| Service URL | Status | Class vs Solutions |
|-------------|--------|--------------------|
| `/services/microsoft-365-email-deployment` | Live landing | **VERIFIED** related to M365 solution (unlink today) |
| `/services/email-data-migration` | Live | **VERIFIED** related |
| `/services/cloud-server` | Live | **VERIFIED** related to Cloud |
| `/services/backup-disaster-recovery` | Live | **VERIFIED** related to Backup |
| `/services/security-deployment` | Live | **VERIFIED** related to Security (scope ≠ AV SKU) |
| `/services/microsoft-365-management` | Live | **VERIFIED** related |
| `/services/managed-it` | Live | **VERIFIED** (managed ops — not Solutions catalog) |

Depth of real delivery capacity (SLA/staffing) is **not proven by storefront alone** → treat service pages as **PARTIAL** commercial claims until Ops confirms.

---

## 7. Homepage / footer consistency findings

| Finding | Evidence | Severity |
|---------|----------|----------|
| Footer Business link label **“Dịch vụ triển khai”** → `/business/implementation` | Live homepage HTML + `home.fixture.ts` | **P0/P1** vs Phase B baseline |
| FAQ home label **“Dịch vụ triển khai”** | `FaqHomeSection.tsx` | P1 |
| Mega nav label correct: **“Hỗ trợ bàn giao license”** | `ia.ts` | OK |
| Home solutions showcase includes **Windows inside M365 tab** | `solutions-showcase-content.ts` | P1 (intent blend) |
| `home.fixture` still lists `/solutions/by-need` in an older solutions list | fixture | P2 if still rendered via CMS merge |
| Live home still contains `/solutions/by-need` string | HTML probe | Confirm source (fixture/CMS); keep demoted |
| Home service deep-links sparse in SSR HTML | probe | May be client sections — verify in D1 QA |
| No general homepage redesign proposed | — | Out of D0 scope |

---

## 8. SEO and technical findings

| Check | Solutions/Business | Services |
|-------|--------------------|----------|
| HTTP 200 on canonical routes | PASS | PASS |
| Canonical self URLs | PASS | PASS |
| Title / meta present | PASS | PASS |
| H1 present | PASS | PASS |
| Visual breadcrumbs | PASS | PASS |
| BreadcrumbList JSON-LD | **FAIL / missing** on Solutions & Business probed | PASS |
| FAQPage JSON-LD | Generally absent on Solutions/Business | Present on most service detail pages |
| Sitemap inclusion | All canonical Solutions/Business + by-need + quote | All 7 services + hub |
| Robots/noindex | No noindex observed on probed pages | — |
| Duplicate titles | Titles distinct enough; Security title generic (“phần mềm bảo mật”) overlaps category SEO | — |
| Legacy `/solutions/productivity` | 404 (good — do not resurrect without Owner) | — |
| Mobile | Landings use responsive grids/sheets; no D0 performance lab | Spot-check only |
| Internal broken link | **keyon-license-handover 404** | Critical |

**SEO risk note:** Softening overclaims and fixing featured SKUs is low risk. Changing `/business/implementation` **URL** would be high risk — prefer label/content only.

---

## 9. Recommended Phase D1 implementation backlog

### P0 — correctness / misleading / broken conversion

| ID | Problem | Proposed change | Routes / components | Benefit | SEO risk | Dependencies | Change type | Owner approval? |
|----|---------|-----------------|---------------------|---------|----------|--------------|-------------|-----------------|
| D1-P0-1 | Handover PDP 404 | Remove “Mua gói bàn giao” or point to quote; hide SKU until exists | `ImplementationLanding.tsx`, `service-sku.ts` | Fixes broken CTA | Low | Decide SKU destiny | Code (+ maybe data later) | **Yes** if creating real SKU/data |
| D1-P0-2 | Windows in M365 featured | Filter featured to `categoryKey=office` (true M365/Office only) | `solutions/[slug]/page.tsx` `loadProductivityFeatured` | Stops wrong merchandising | Low | None | Code | No (correctness) |
| D1-P0-3 | Acronis in Cloud featured | Filter cloud featured to `categoryKey=cloud` only | `loadCloudFeatured` | Stops wrong merchandising | Low | None | Code | No |
| D1-P0-4 | Security overclaim pillars | Rewrite pillars to match AV/endpoint reality; CTA consult for email/identity/network | `SecuritySolutionLanding.tsx` + meta | Trust / compliance | Low–med (copy) | Owner tone | Content/code | **Yes** for enterprise positioning |
| D1-P0-5 | “Dịch vụ triển khai” mismatch | Align title, meta, breadcrumb, footer, FAQ to **Hỗ trợ bàn giao license** | `business/[slug]` metadata, ImplementationLanding, home.fixture, FaqHomeSection, chrome | Clears Business vs Services | Low | None | Content/code | Confirm final Vietnamese label |

### P1 — journey / content

| ID | Problem | Proposed change | Routes | Benefit | SEO risk | Deps | Type | Owner? |
|----|---------|-----------------|--------|---------|----------|------|------|--------|
| D1-P1-1 | No Solutions→Services links | Add 1–2 verified service links per solution | 5 solution landings | Completes journey | Low | P0 copy | Code/content | No |
| D1-P1-2 | Backup thin catalog | Honest single-SKU + strong quote/service DR link | backup solution | Expectation match | Low | None | Content | No |
| D1-P1-3 | Missing BreadcrumbList on Solutions/Business | Add JSON-LD like Services | solution/business pages | SEO parity | Low | None | Code | No |
| D1-P1-4 | Subscription metaphor vs manual renew | Align subscriptions copy with account renew reality | SubscriptionsLanding | Trust | Low | None | Content | No |
| D1-P1-5 | Contracts thin commercial detail | Clarify invoice/PO/contract steps without fake CLM | ContractsLanding | B2B clarity | Low | Ops process | Content | **Yes** for legal claims |
| D1-P1-6 | Home M365 includes Windows | Align home showcase to baseline solution (Office/M365) or split messaging | `solutions-showcase-content.ts` | Consistency | Low | P0-2 | Content | Prefer Yes |
| D1-P1-7 | by-need sitemap weight | Keep URL; consider sitemap priority/demote or clearer consult CTA | by-need, sitemap | Reduce duplicate intent | Med if removed from sitemap | Owner | Code | **Yes** if sitemap change |

### P2 — polish

| ID | Problem | Proposed change | Benefit | Owner? |
|----|---------|-----------------|---------|--------|
| D1-P2-1 | ADR-006 still cites `/solutions/productivity` | Docs amendment only | Doc consistency | Yes (ADR amendment rule) |
| D1-P2-2 | Solutions FAQ blocks | Optional FAQ + FAQPage where unique | SEO | No |
| D1-P2-3 | Hub chip “Microsoft & Productivity” English mix | Localize labels | Polish | No |
| D1-P2-4 | Creative solutions gap (Adobe/Autodesk) | Out of mega — leave until Owner expands Solutions | — | Yes before new URLs |

---

## 10. Owner decision checklist

1. **Handover SKU:** Create/activate `keyon-license-handover` (data — later phase) **or** permanently quote-only for `/business/implementation`?  
2. **Security positioning:** Keep “enterprise security” narrative with consult CTAs, or reframe to “endpoint / device security licenses” matching current SKUs?  
3. **M365 solution scope:** Does “Microsoft & Năng suất” **include Windows OS**, or Windows stays only under Categories/Windows? (Affects home showcase + featured loader.)  
4. **Backup breadth:** Keep broad backup strategy copy with thin catalog, or tightly scope to Acronis + DR service?  
5. **by-need:** Keep in sitemap, demote further, or noindex? (URL keep is already allowed.)  
6. **Contracts page depth:** How much legal/PO process can be published?  
7. **Service claim strength:** Which `/services/*` promises are Ops-backed for D1 linking?  
8. **ADR-006 amendment:** Align ADR productivity URL/label to baseline `microsoft-365-office`?

---

## 11. D0 exit criteria

| Criterion | Status |
|-----------|--------|
| All relevant Solutions / Business / Services routes inspected | **PASS** (repo + live HTTP/SEO probe) |
| Solutions / Business / Services boundaries documented | **PASS** (§5) |
| Product/service links verified against real catalog | **PASS** (§6) — includes NOT_AVAILABLE handover |
| Duplicate intent identified | **PASS** |
| Content gaps documented | **PASS** |
| SEO risks assessed | **PASS** (§8) |
| D1 backlog ready for Owner review | **PASS** (§9) |
| No code/content/CMS/DB/deploy changes in D0 | **PASS** |

### Limitations of this D0

- Did not run Lighthouse/lab performance.  
- Service delivery capacity (SLA/staff) inferred from storefront only → marked PARTIAL.  
- Homepage sections that hydrate client-side may expose more links than SSR probe captured.  
- CMS JSON overrides on VPS were not file-diffed; hero images may differ from defaults without changing copy structure.

---

## Final verdict

**`D0_COMPLETE_READY_FOR_OWNER_REVIEW`**

Phase D0 discovery is complete. Highest-priority D1 candidates are broken handover CTA, wrong featured SKUs, security overclaim, and “triển khai” vs “bàn giao” wording.  

**STOP — no D1 implementation until Owner explicitly approves scope.**

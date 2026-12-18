# KEYON — Phase D1 Implementation Report

**Final verdict:** `D1_COMPLETE_WITH_LIMITATIONS`  
**Mode:** Local implementation only — **production deployment NOT authorized**  
**Date (UTC):** 2026-12-18  

---

## 1. Owner decisions and approved scope

Accepted D0 report + Owner decisions **D1-OD1 … D1-OD8**:

| ID | Decision | Applied |
|----|----------|---------|
| D1-OD1 | Handover quote-only; no SKU | Yes |
| D1-OD2 | Security = endpoint/device | Yes |
| D1-OD3 | M365 solution excludes Windows OS | Yes |
| D1-OD4 | Backup = Acronis + Backup/DR service | Yes |
| D1-OD5 | Keep `/solutions/by-need` URL + sitemap; out of mega | Preserved |
| D1-OD6 | Contracts = verified commercial process only; no CLM | Yes |
| D1-OD7 | Service links without SLA/capacity invention | Yes |
| D1-OD8 | Amend ADR-006 to IA baseline | Yes |

**Not in scope:** prod deploy, DB writes, migrations, new SKUs, URL/redirect/sitemap/robots changes, Phase E/F, homepage/footer redesign.

---

## 2. Starting branch and commit

| Item | Value |
|------|--------|
| Branch | `main` |
| Start HEAD | `37ef61a` (D0 audit report) |
| Prod pin (unchanged) | `11d7561` |
| Working tree at start | clean |

---

## 3. Implementation commit

`c148aa6409748aa5b9d75ccd66d9d97137a66a58` (`c148aa6` — Implement Phase D1 Solutions and Business content fixes.)

---

## 4. Files changed and purpose

### P0
- `web/src/storefront/components/business/ImplementationLanding.tsx` — quote-only CTA; “Hỗ trợ bàn giao license”
- `web/src/app/(storefront)/business/[slug]/page.tsx` — meta + BreadcrumbList
- `web/src/storefront/nav/ia-pages.ts` — implementation / security / backup / subscriptions copy
- `web/src/storefront/components/business/BusinessHubLanding.tsx` — handover card label
- `web/src/storefront/components/home/FaqHomeSection.tsx` — FAQ label
- `web/src/storefront/content/home.fixture.ts` — footer + solutions lead
- `web/src/server/cms/types.ts` — default footer label
- `web/data/cms/footer.json` — footer label
- `web/src/storefront/content/get-home-content.ts` — runtime remap CMS “Dịch vụ triển khai” → bàn giao
- `web/src/storefront/components/quote/QuoteRequestLanding.tsx` — implementation crumb
- `web/src/app/(storefront)/solutions/[slug]/page.tsx` — featured filters + BreadcrumbList + security/backup meta
- `web/src/storefront/components/home/solutions-showcase-content.ts` — M365 showcase without Windows
- `web/src/storefront/components/solutions/SecuritySolutionLanding.tsx` — endpoint positioning + service link
- `web/src/storefront/components/solutions/CloudSolutionLanding.tsx` — infra-only platforms + services
- `web/src/storefront/components/solutions/BackupSolutionLanding.tsx` — one-SKU honesty

### P1
- `web/src/storefront/components/solutions/RelatedTechnicalServices.tsx` — **new** shared services band
- `web/src/storefront/components/solutions/ProductivitySolutionLanding.tsx` — M365 services links
- `web/src/storefront/components/business/subscriptions/SubscriptionHero.tsx` — manual renew
- `web/src/storefront/components/business/subscriptions/RenewalDecision.tsx` — no auto-billing
- `web/src/storefront/components/business/ContractsLanding.tsx` — commercial steps; no CLM
- `web/src/app/(storefront)/solutions/page.tsx` / `business/page.tsx` — hub BreadcrumbList
- `web/src/storefront/components/solutions/ByNeedSolutionLanding.tsx` — guide → consult role

### P2
- `docs/adr/ADR-006-storefront-ia.md` — baseline alignment; productivity path superseded

### QA
- `web/scripts/phase-d1-exit.ts` — exit assertions

---

## 5. Before / after (summary by page)

| Page | Before | After |
|------|--------|-------|
| `/business/implementation` | “Dịch vụ triển khai”; CTA → 404 SKU | “Hỗ trợ bàn giao license”; CTA → `/contact/quote?intent=implementation` |
| `/solutions/microsoft-365-office` | Featured Windows + Office | Featured `categoryKey=office` only + M365 services links |
| `/solutions/cloud` | Featured Acronis + third-party cloud logos | Featured `categoryKey=cloud` only; VPS lines; cloud-server + managed-it links |
| `/solutions/security` | Enterprise email/identity/network pillars | Endpoint/device; Kaspersky/Bitdefender; security-deployment link |
| `/solutions/backup` | Broad PC/server/M365/cloud claims | One Acronis SKU + DR service distinction |
| `/business/subscriptions` | Soft “control center” renew tone | Explicit manual renew / no auto-billing |
| `/business/contracts` | Thin order tracking | Verified commercial steps; no CLM claim |
| Home M365 showcase | Included Windows | Office/M365 chips only |
| Footer/FAQ | “Dịch vụ triển khai” | “Hỗ trợ bàn giao license” (+ CMS remap) |

---

## 6. Featured SKU verification (logic)

| Solution | Constraint | Expected active SKUs |
|----------|------------|----------------------|
| M365-office | `categoryKey === "office"` | microsoft-365-personal, office-2024-home |
| Cloud | `categoryKey === "cloud"` | cloud-server, vps-windows, dedicated-server |
| Security | `categoryKey === "security"` | kaspersky-*, bitdefender-total-security |
| Backup | backup / Acronis filter (unchanged loader) | acronis-cyber-protect-cloud |

Local rehearsal DB may be empty — loaders return empty featured arrays safely (no invented cards).

---

## 7. CTA and internal-link verification

| Assertion | Result |
|-----------|--------|
| No public CTA to `/products/keyon-license-handover` in ImplementationLanding | PASS (`phase-d1-exit`) |
| Implementation primary → quote `intent=implementation` | PASS |
| Solutions → verified `/services/*` links | PASS |
| Canonical URLs unchanged | PASS |
| Mega still 6 groups; by-need demoted | PASS |

Note: `service-sku.ts` still exports handover constants for **ops scripts only** — not linked from storefront CTAs. No SKU created.

---

## 8. Business vs Services responsibility

| Concern | Owner |
|---------|--------|
| License handover / activation help | `/business/implementation` |
| Technical deploy / managed IT | `/services/*` |
| Cross-links | Solutions → Services with explicit “tách biệt catalog” wording |
| No SLA / staffing invention | Copy neutral; “xác nhận khi tư vấn” |

---

## 9. SEO metadata and BreadcrumbList

| Surface | Change |
|---------|--------|
| Solutions detail (5 + by-need) | BreadcrumbList JSON-LD |
| Solutions hub | BreadcrumbList |
| Business detail (5) | BreadcrumbList |
| Business hub | BreadcrumbList |
| Security / Backup titles | Updated to endpoint / Acronis honesty |
| Services structured data | Untouched |

---

## 10. Desktop / mobile QA

- Build generated all `/solutions/[slug]` and `/business/[slug]` static params successfully.
- Landings retain existing responsive grids / hero shells; no layout system change.
- Full browser matrix deferred to Owner prod deploy review (local-only authorization).

---

## 11. Test commands and results

| Command | Result |
|---------|--------|
| `npx tsx scripts/phase-d1-exit.ts` | **PASS** |
| ESLint on changed files | **PASS** |
| `npx tsc --noEmit` | **PASS** |
| `npm run build` | **PASS** (pre-existing unrelated warnings only) |

---

## 12. Known limitations

1. **No production verification** of featured SKUs against live DB in this phase (local-only).  
2. **CMS prod `footer.json` on VPS** may still say “Dịch vụ triển khai” until deploy; runtime remap in `get-home-content.ts` mitigates after code ships.  
3. **Handover SKU constants** remain in `service-sku.ts` / seed scripts for historical ops — not advertised.  
4. **Backup tab UI** still lists endpoint/server/cloud tabs for filtering featured rows; with one SKU, UX is thin but honest in hero copy.  
5. **Browser desktop/mobile visual QA** not fully automated against a populated local catalog.

---

## 13. Deferred tasks

- Owner-authorized **production deploy** of D1.  
- Optional remove/archive unused `ensure-service-sku` handover tooling.  
- Ops confirmation before stronger service capability copy.  
- Phase E PDP / Phase F measurement — not started.

---

## 14. Rollback instructions

```text
git revert <D1_COMMIT_SHA>
# or reset branch to 37ef61a for local rollback of D1 only
```

No DB migration to reverse. Do **not** deploy rollback to prod unless Owner authorizes.

---

## 15. Final verdict

**`D1_COMPLETE_WITH_LIMITATIONS`**

Limitations = no prod deploy/verify in this authorization; CMS VPS file may lag until deploy; handover script constants retained offline.

**STOP — WAIT FOR OWNER REVIEW. Do not deploy. Do not begin Phase E/F.**

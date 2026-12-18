# KEYON — Phase B Implementation Report (Navigation & IA)

**Final status:** `PHASE_B_COMPLETE_WITH_LIMITATIONS`  
**Date:** 2026-12-18  
**IA baseline:** `docs/website-audit/KEYON_IA_BASELINE_v1.md`  
**Production baseline (start):** `6be5a48`  
**Implementation commit:** _(filled after commit)_  
**Branch:** `main`  
**Scope:** Phase B only — **no production deploy** (Owner-authorized)

---

## 1. Executive summary

Phase B Navigation & IA is implemented against the locked baseline:

| Goal | Result |
|------|--------|
| Six primary nav groups unchanged | **Done** — Sản phẩm → Giải pháp → Doanh nghiệp → Dịch vụ → Kiến thức → Hỗ trợ |
| Child labels + URLs per baseline | **Done** — source of truth `web/src/storefront/nav/ia.ts` |
| Demote `/solutions/by-need` from mega | **Done** — page kept (HTTP 200); absent from desktop + mobile mega |
| Business “Hỗ trợ bàn giao license” | **Done** |
| Services VPS deploy wording distinct from product VPS | **Done** — product `VPS & Máy chủ` vs service `Triển khai VPS & Máy chủ` |
| Active-state cross-mega boundaries | **Done** — `megaNavActive` in `SiteHeader` |
| URL / SEO / catalog / Phase C–F | **Untouched** |

**Status rationale (`WITH_LIMITATIONS`):** rendering QA and route checks passed locally against a throwaway Postgres rehearsal DB; footer/homepage FAQ still use older “Dịch vụ triển khai” chrome copy (footer redesign / Phase D out of scope); rehearsal catalog empty so `/products/cloud-server` 404 locally while **prod returns 200**.

**Not done (by design):** Phase C–F, footer redesign, Solutions/Business content rewrite, production deploy, migrations.

---

## 2. Baseline and commits

| Item | Value |
|------|--------|
| Production baseline before Phase B | `6be5a48` (Phase A Hotfix 1) |
| IA baseline doc | `KEYON_IA_BASELINE_v1.md` |
| ADR | `docs/adr/ADR-006-storefront-ia.md` |
| Nav SoT | `web/src/storefront/nav/ia.ts` (ADR-006) |
| Deploy | **Not performed** |

---

## 3. Files changed

| File | Change |
|------|--------|
| `web/src/storefront/nav/ia.ts` | Baseline labels/structure; demote by-need from mega; `iaAllMegaChildLinks()`; product/service VPS wording; Knowledge/Support labels |
| `web/src/storefront/components/SiteHeader.tsx` | `megaNavActive()` — categories/brands/PDP → Sản phẩm; `/contact/quote` → Doanh nghiệp; `/faq` → Kiến thức; how-it-works / contact / account orders+tickets → Hỗ trợ |
| `web/scripts/phase-b-nav-exit.ts` | **New** exit assertions vs baseline tables |
| `docs/website-audit/KEYON_PHASE_B_IMPLEMENTATION_REPORT.md` | This report |

**Explicitly untouched:** CMS navigation, footer chrome remap beyond Phase A, sitemap/robots/canonical, Solutions/Business page bodies, catalog/categories schema, Prisma, redirects.

---

## 4. Navigation before / after (mega)

### Before (pre–Phase B mega highlights)

- Solutions mega still exposed `/solutions/by-need`.
- Business child labeled “Dịch vụ triển khai” (implementation).
- Services cloud deploy label less distinct from product cloud shelf.
- Knowledge “Chuyên sâu” / Support “Cách KEYON hoạt động” / “Ticket hỗ trợ” wording drifted from baseline.

### After (Phase B)

| Group | Hub | Children (label → URL) |
|-------|-----|-------------------------|
| Sản phẩm | `/products` | Windows & Hệ điều hành → `/categories/windows`; Microsoft 365 & Office → `/categories/office`; Bảo mật máy tính → `/categories/security`; Backup & Storage → `/categories/backup`; Adobe Creative → `/categories/adobe`; Autodesk → `/categories/autodesk`; VPS & Máy chủ → `/categories/cloud` |
| Giải pháp | `/solutions` | Microsoft & Năng suất làm việc → `/solutions/microsoft-365-office`; Cloud & Hạ tầng doanh nghiệp → `/solutions/cloud`; Bảo mật doanh nghiệp → `/solutions/security`; Sao lưu & Khôi phục dữ liệu → `/solutions/backup`; Quản lý bản quyền phần mềm → `/solutions/license-management` — **no** by-need in mega |
| Doanh nghiệp | `/business` | Mua bản quyền số lượng lớn; Subscription & Gia hạn; Hợp đồng & Đơn hàng; Tư vấn bản quyền; **Hỗ trợ bàn giao license** → `/business/implementation`; Yêu cầu báo giá → `/contact/quote` |
| Dịch vụ | `/services` | Triển khai Microsoft 365 & Email; Di chuyển Email & Dữ liệu; **Triển khai VPS & Máy chủ**; Backup & Disaster Recovery; Triển khai bảo mật; Quản trị Microsoft 365; Managed IT / MSP |
| Kiến thức | `/kien-thuc` | Hướng dẫn; Kiến thức chuyên sâu; Tin tức; Câu hỏi thường gặp → `/faq` |
| Hỗ trợ | `/support` | Trung tâm hỗ trợ; Hướng dẫn sử dụng KEYON → `/how-it-works`; Tra cứu đơn hàng; Hỗ trợ kỹ thuật → `/account/tickets`; Liên hệ — **no** FAQ in Support mega |

---

## 5. Baseline对照 — six megas

| Mega | Baseline match (labels + URLs) | Evidence |
|------|--------------------------------|----------|
| Sản phẩm | PASS (7 shelves) | `phase-b-nav-exit` + desktop/mobile render |
| Giải pháp | PASS (5 topics; by-need demoted) | exit + CDP mega links |
| Doanh nghiệp | PASS (6) | exit + CDP |
| Dịch vụ | PASS (7) | exit + CDP |
| Kiến thức | PASS (4) | exit + CDP |
| Hỗ trợ | PASS (5) | exit + CDP |

`SOLUTION_TOPICS` still includes `by-need` for hub/card use — intentional; mega filter excludes it.

---

## 6. IA boundary enforcement

| Group | Role check | Mega descriptions / links |
|-------|------------|---------------------------|
| Sản phẩm | Catalog shelves only | Category URLs; no brands; no eSIM/EDR/XDR |
| Giải pháp | Need-orientation | Outcome topics; not a second category list |
| Doanh nghiệp | B2B commercial process | Volume / subscription / contracts / consulting / license handoff / quote — not technical deploy services |
| Dịch vụ | Technical delivery | Deploy/migrate/manage labels; VPS **deploy** ≠ VPS **product** |
| Kiến thức | Education / SEO | Guides / deep / news / FAQ |
| Hỗ trợ | Existing-customer help | Support hub, how-it-works, orders, tickets, contact — FAQ stays under Knowledge |

Cross-check: `/contact/quote` active under **Doanh nghiệp**, not Hỗ trợ. `/faq` active under **Kiến thức**, not Hỗ trợ.

---

## 7. Desktop QA

| Check | Result |
|-------|--------|
| Six top groups visible | PASS (screenshot + a11y tree) |
| Mega open (click) shows baseline children | PASS (CDP read of `[role=region]` for all 6) |
| by-need absent from Giải pháp mega | PASS |
| Duplicate children | PASS (none) |
| Hub footer CTAs | PASS |
| Layout overflow | PASS at 1440×900 (visual) |
| Keyboard / full hover matrix | **Limitation** — click+rAF verified; mouseleave closes panel so hover screenshots unreliable in automation |

---

## 8. Mobile QA

| Check | Result |
|-------|--------|
| Hamburger → 6 accordion groups | PASS (390×844) |
| Expand each group → baseline children + hub “Tổng quan …” | PASS (CDP) |
| by-need absent | PASS |
| Max depth ~2 levels | PASS (group → links; column overlines only) |
| Horizontal overflow / stacked overlay | PASS (visual open menu) |

---

## 9. Route / link validation

Local `next start` on port **3111** (rehearsal DB):

| Class | Result |
|-------|--------|
| All Phase B mega hubs + children | **200** |
| `/solutions/by-need` (kept, demoted) | **200** |
| `/products/cloud-server` | **404 local rehearsal** (empty catalog); **200 on https://keyon.vn** |
| Auth-gated `/account/orders`, `/account/tickets` | **200** (login wall / page renders) |

Broken-link check: every mega child href returned HTTP &lt; 400 on local rehearsal except noted PDP above (prod OK).

---

## 10. SEO / URL regression

| Constraint | Result |
|------------|--------|
| No URL/slug changes | PASS |
| No new redirects | PASS |
| No page deletes | PASS |
| No canonical / sitemap / robots edits | PASS |
| No Solutions/Business content rewrite | PASS |
| No catalog/category remaps | PASS |

---

## 11. Test results

| Test | Result |
|------|--------|
| `npx tsx scripts/phase-b-nav-exit.ts` (from `web/`) | **PASS** |
| ESLint `ia.ts` + `SiteHeader.tsx` | **PASS** (exit 0) |
| `tsc --noEmit` | **PASS** |
| Production build rehearsal (throwaway Postgres + migrate deploy + `npm run build`) | **PASS** (prior turn; port DB 55434) |
| Desktop mega render | **PASS** |
| Mobile accordion render | **PASS** |
| Active state `/categories/windows` → Sản phẩm | **PASS** |
| Active state `/contact/quote` → Doanh nghiệp only | **PASS** |

---

## 12. Screenshots

Captured via browser tooling during QA (local temp, not committed):

- Desktop home header — 6 megas visible.
- Mobile open menu — 6 accordion groups.
- Desktop `/categories/windows` — Sản phẩm underline active.
- Desktop `/contact/quote` — Doanh nghiệp underline active.

---

## 13. Known limitations

1. **No production deploy** — `keyon.vn` still serves `6be5a48` nav until Owner authorizes.
2. **Footer / homepage FAQ chrome** still show label “Dịch vụ triển khai” for `/business/implementation` (footer redesign + Phase D out of scope). Mega already uses “Hỗ trợ bàn giao license”.
3. **Rehearsal DB** has empty catalog → local PDP `/products/cloud-server` 404; prod verified 200.
4. **Hover screenshot automation** limited by `onMouseLeave` closing megas; verified via click + DOM read instead.
5. **Owner wording note (no code change):** Baseline label kept: **“Microsoft & Năng suất làm việc”**. Proposed alternatives for Owner decision (not applied): e.g. “Microsoft 365 & Năng suất” or “Năng suất Microsoft 365 & Office”.

---

## 14. Deferred (Phase C–F / backlog)

| Item | Phase |
|------|--------|
| Category merchandising / empty shelves / SKU mapping | C |
| Solutions & Business page content rewrite; homepage FAQ “Dịch vụ triển khai” CTA copy | D |
| Footer chrome label alignment with Business mega | Footer / chrome (not Phase B) |
| PDP improvements | E |
| Measurement | F |
| Brand page noindex / unpublish | later |
| `/solutions/by-need` content strategy (page retained) | D / Owner |

---

## 15. Rollback instructions

```bash
# On main, after Phase B commit lands:
git revert <PHASE_B_COMMIT_SHA>
# Or hard reset only if Owner explicitly requests and commit not shared widely:
# git reset --hard 6be5a48
```

Files to restore conceptually: `web/src/storefront/nav/ia.ts`, `web/src/storefront/components/SiteHeader.tsx`, remove `web/scripts/phase-b-nav-exit.ts` if reverting fully.

**Do not** run migrate or redeploy unless Owner authorizes a separate deploy step.

---

## Stop condition

**STOP — PHASE B IMPLEMENTED, AWAITING OWNER REVIEW.**

Do not start Phase C. Do not deploy production.

# KEYON — Phase E2 Implementation Report

**Verdict:** `E2_COMPLETE_WITH_LIMITATIONS`  
**Date (UTC):** 2026-12-18  
**Mode:** Local implementation only — **production deploy NOT authorized**  
**E1 code baseline:** `fa1d4136f5b83b1be0a29ff9bc7200b88c1b77ed`  
**Production baseline (unchanged):** `8338716ae0bd677dfc7ff69e685fe536a3d12d29`

---

## 1. Owner authorization and scope

Owner accepted E1 with limitations and authorized **E2 ONLY** — product information, pricing/licensing/specs presentation for Modes A/B/C on the existing single `PdpView`.

**Out of scope (not changed):** E3 sticky/quote CTA · E4 JSON-LD/SEO · E5 deploy · Phase F · Core checkout · schema/migrate/seed/SKU/URL/price · catalog backfill · Acronis `offeringProfile` rewrite.

---

## 2. Pre-implementation audit findings

Read-only prod SELECT on golden SKUs (HEAD `8338716`):

| Slug | Mode (E1) | gallery | features | specs | faqs | guide | platforms | planSpecs (primary) | Notes |
|------|-----------|---------|----------|-------|------|-------|-----------|---------------------|-------|
| windows-11-pro | A | 5 | 10 | 20 | 13 | no | 1 | 0 | INSTANT, rich CMS |
| kaspersky-standard | A | 6 | 8 | 15 | 14 | yes | 5 | 0 | compareAt present |
| office-2024-home | A | 5 | 18 | 26 | 22 | no | 1 | 0 | rich CMS |
| windows-server-2025-standard | A | 6 | 15 | 21 | 18 | no | 1 | 0 | SELF_SERVE → stays A |
| microsoft-365-personal | C | 4 | 11 | 12 | 17 | no | 6 | 0 | MANAGED; licenseModel PERPETUAL vs term 1_YEAR |
| cloud-server | C | 1 | 5 | 5 | 9 | yes | 0 | 11 | INFRASTRUCTURE plans |
| vps-windows | C | 1 | 6 | 4 | 9 | yes | 0 | 9 | INFRASTRUCTURE |
| dedicated-server | C | 1 | 6 | 4 | 10 | yes | 0 | 10 | INFRASTRUCTURE |
| acronis-cyber-protect-cloud | C | 1 | 3 | 8 | 5 | yes | 0 | 18 | profile INFRASTRUCTURE kept |

`QUOTE_REQUIRED` live count remains **0** (Mode B synthetic only).

---

## 3. Mode A/B/C information architecture

### Mode A — Consumer (`SoftwareProductStory`)

- Overview / features / license / specs / activation / FAQ — only when data exists.
- Feature bar uses **CMS features only** (removed invented “License chính hãng” chips).
- No invented description/feature fallbacks from loader.
- Reviews tab remains hidden without real review counts.

### Mode B — Business (`BusinessProductStory`)

Hierarchy markers: use-case → licensing → specs → features → **honest commercial process** (no discount/SLA/M365 Business invention) → FAQ. Links to `/business` and quote.

### Mode C — Subscription & Infrastructure

- **Plan-board INFRASTRUCTURE:** existing `InfraProductStory` (planSpecs only); empty guide placeholder removed.
- **Non-infra subscription (M365):** `SubscriptionInfraProductStory` — subscription facts via `subscriptionFactRows` (term/seats/channel/delivery; managed renewal honesty; **does not surface contradictory licenseModel**). Explicit “không tự động trừ tiền”.

---

## 4. Components and files changed

| File | Change |
|------|--------|
| `web/src/storefront/lib/pdp-info.ts` | **New** helpers + business steps + subscription facts |
| `web/src/storefront/components/pdp/PdpView.tsx` | Mode B/C stories; hide empty tabs/guides; CMS FeatureBar; infra guide gate |
| `web/src/app/(storefront)/products/[slug]/page.tsx` | Drop invented description/feature fallbacks |
| `web/scripts/phase-e2-exit.ts` | **New** exit script |
| `docs/website-audit/KEYON_PHASE_E2_IMPLEMENTATION_REPORT.md` | This report |

---

## 5. Before / after UI behavior (summary)

| Area | Before | After |
|------|--------|-------|
| Feature bar | Invented trust chips | CMS features or hidden |
| Empty guide tab | Placeholder copy | Tab hidden |
| Empty description | Fallback prose | Section omitted |
| Mode B | Thin Software wrap | Business hierarchy |
| Mode C M365 | Software retail story | Subscription facts + managed honesty |
| Infra empty guide | Placeholder | Section omitted; contact line kept |
| Sticky / JSON-LD / checkout | — | **Unchanged** |

---

## 6. Data gaps / omitted fields

| Gap | Handling |
|-----|----------|
| M365 `licenseModel=PERPETUAL` vs `term=1_YEAR` | Do not display licenseModel; show term + managed renewal |
| No live Mode B SKU | Synthetic hierarchy + exit markers only |
| Empty relatedProductIds on many SKUs | Related section already conditional |
| Acronis platforms `[]` | No invented platforms |
| Illustration gallery fallback | Remains `aria-hidden` decorative (not claimed as photo) |

---

## 7. Tests executed

```
npx tsx scripts/phase-e2-exit.ts  → PASS
npx tsx scripts/phase-e1-exit.ts  → PASS
npx eslint <changed> --max-warnings 0 → PASS
npx tsc --noEmit → PASS
npm run build → PASS
```

---

## 8. Regression evidence

| Check | Result |
|-------|--------|
| Checkout Core (`variant-checkout.ts`) | Unchanged; E1/E2 exit PASS |
| StickyBar `!canBuy → null` | Preserved |
| JSON-LD `InStock/OutOfStock` from canBuy | Preserved |
| Routes `/products/[slug]`, categories, sitemap | Unchanged |
| Acronis offeringProfile | Not rewritten |

---

## 9. Constraint confirmation

| Constraint | Result |
|------------|--------|
| Migration / seed / DB write | **NO** / **NO** / **NONE** (read-only audit SELECT only) |
| Production deploy | **NO** |
| Schema Audience / presentationMode | **NO** |

---

## 10. Remaining limitations

1. Mode B has no production SKU to visually verify.  
2. M365 catalog licenseModel inconsistency deferred (no backfill).  
3. Acronis INFRASTRUCTURE profile mismatch deferred.  
4. E3/E4 CTA and JSON-LD honesty still pending Owner auth.  
5. Prod remains on `8338716`.

---

## 11. Git

| Item | Value |
|------|--------|
| Branch | `main` |
| E2 implementation commit | `1e33b1047903c78846fbe25e1c237af6a1359a86` (`1e33b10`) |

---

## 12. STOP

- Do **not** start E3/E4/E5/Phase F.  
- Do **not** deploy.  
- Production baseline remains **`8338716`**.  

Await Owner review.

# KEYON — Phase E1 Implementation Report

**Verdict:** `E1_COMPLETE_WITH_LIMITATIONS`  
**Date (UTC):** 2026-12-18  
**Mode:** Local implementation only — **production deploy NOT authorized**  
**Production baseline (unchanged):** `8338716ae0bd677dfc7ff69e685fe536a3d12d29`

---

## 1. Owner authorization and scope

Owner approved **E0-OD1…OD11** via decision package:

`docs/website-audit/KEYON_PHASE_E0_OWNER_DECISION_PACKAGE.md`

**Authorized:** E1 ONLY — PDP Core + three presentation modes (additive Outer Layer).

**Excluded (not done):** E2 content redesign · E3 sticky/quote CTA · E4 JSON-LD/SEO · E5 deploy · Phase F · Core checkout/Payment/Pool · schema/migrate/seed/SKU/URL · delete `buy-button.tsx`.

---

## 2. Preflight catalog evidence (READ-ONLY)

Queried production Prisma (SELECT only) on VPS while HEAD = `8338716`.

| Slug | active | offeringProfile | Primary salesMotion | Primary fulfillment | canBuy | quoteRequired |
|------|--------|-----------------|---------------------|---------------------|--------|---------------|
| windows-11-pro | true | **null** | SELF_SERVE | INSTANT | true | false |
| kaspersky-standard | true | SOFTWARE | SELF_SERVE | MANUAL | true | false |
| office-2024-home | true | **null** | SELF_SERVE | INSTANT | true | false |
| windows-server-2025-standard | true | **null** | SELF_SERVE | MANUAL | true | false |
| microsoft-365-personal | true | **null** | SELF_SERVE | **MANAGED_SUBSCRIPTION** | **false** | false |
| cloud-server | true | INFRASTRUCTURE | SELF_SERVE | MANUAL | true | false |
| acronis-cyber-protect-cloud | true | **INFRASTRUCTURE** | SELF_SERVE | MANUAL | true | false |
| vps-windows | true | INFRASTRUCTURE | SELF_SERVE | MANUAL | true | false |

**QUOTE_REQUIRED_COUNT = 0** (no active variant with `salesMotion=QUOTE_REQUIRED`).

**Notes / inconsistencies:**

- Several products have `offeringProfile=null` (runtime SOFTWARE via `parseOfferingProfile`).
- Acronis remains stored as INFRASTRUCTURE (C0 REVIEW) — Mode C by rule 2; **no persisted rewrite**.
- M365 Personal `licenseModel=PERPETUAL` with `licenseTerm=1_YEAR` + MANAGED_SUBSCRIPTION (pre-existing data quirk; not fixed in E1).
- Windows Server is business-*context* SKU but **SELF_SERVE** → Mode **A** by OD1 (no name heuristic).

---

## 3. Golden SKU → Mode mapping (actual)

| Slug | Resolved mode | Rule that won |
|------|---------------|---------------|
| windows-11-pro | **CONSUMER (A)** | 4 default |
| kaspersky-standard | **CONSUMER (A)** | 4 |
| office-2024-home | **CONSUMER (A)** | 4 |
| windows-server-2025-standard | **CONSUMER (A)** | 4 (not QUOTE_REQUIRED) |
| microsoft-365-personal | **SUBSCRIPTION_INFRA (C)** | 1 MANAGED_SUBSCRIPTION |
| cloud-server | **SUBSCRIPTION_INFRA (C)** | 2 INFRASTRUCTURE |
| acronis-cyber-protect-cloud | **SUBSCRIPTION_INFRA (C)** | 2 INFRASTRUCTURE |
| vps-windows | **SUBSCRIPTION_INFRA (C)** | 2 INFRASTRUCTURE |
| *(synthetic QUOTE_REQUIRED)* | **BUSINESS (B)** | 3 — no live SKU |

---

## 4. Resolver implementation and precedence

**Module:** `web/src/storefront/lib/pdp-mode.ts` — `resolvePdpMode()`

Ordered rules (documented in source):

1. `fulfillmentStrategy === MANAGED_SUBSCRIPTION` → `SUBSCRIPTION_INFRA`
2. `offeringProfile === INFRASTRUCTURE` (after parse) → `SUBSCRIPTION_INFRA`
3. `salesMotion === QUOTE_REQUIRED` → `BUSINESS`
4. else → `CONSUMER`

Helpers: `pdpModeUsesPlanLayout`, `pdpModeUsesSoftwareLayout`.

**No** `presentationMode` column · **No** Audience schema.

---

## 5. Files changed and rationale

| File | Rationale |
|------|-----------|
| `web/src/storefront/lib/pdp-mode.ts` | **New** pure resolver + types |
| `web/src/storefront/components/pdp/types.ts` | `pdpMode`; variant `salesMotion` / `fulfillmentStrategy` |
| `web/src/app/(storefront)/products/[slug]/page.tsx` | Map motion/strategy; resolve initial `pdpMode` |
| `web/src/storefront/components/pdp/PdpView.tsx` | Re-resolve on variant change; Mode A/B/C branches; `data-pdp-mode`; Business/Subscription story scaffolds (reuse Software story body — no invented claims) |
| `web/scripts/phase-e1-exit.ts` | **New** exit assertions |
| `docs/website-audit/KEYON_PHASE_E1_IMPLEMENTATION_REPORT.md` | This report |

---

## 6. PdpView integration (E1 foundation)

- Single `PdpView`; `data-pdp-mode={pdpMode}`.
- **Mode A SOFTWARE:** existing FeatureBar + SoftwareProductStory.
- **Mode A SERVICE/OTHER:** existing TabsSection path preserved.
- **Mode B:** FeatureBar + `BusinessProductStory` scaffold (wraps SoftwareProductStory; no commercial invention).
- **Mode C + INFRASTRUCTURE:** existing plan board + InfraProductStory.
- **Mode C non-infra (M365):** FeatureBar + `SubscriptionInfraProductStory` scaffold (wraps SoftwareProductStory) — preserves prior consumer-like body until E2.
- Checkout POST / sticky `!canBuy` / JSON-LD OutOfStock-from-canBuy **unchanged** (E3/E4 deferred).

---

## 7. Tests executed

```
npx tsx scripts/phase-e1-exit.ts  → PASS (all assertions 1–10)
npx eslint <changed files> --max-warnings 0 → PASS
npx tsc --noEmit → PASS
npm run build → PASS
```

Exit coverage: ordered rules, precedence conflicts, NULL profile, golden SKUs, Acronis/M365 Mode C, synthetic Mode B, checkout gate smoke, no Audience schema, sticky/JSON-LD preserved, route preserved.

---

## 8. Checkout Core regression

| Check | Result |
|-------|--------|
| `variant-checkout.ts` logic | Unchanged; exit smoke PASS |
| MANAGED_SUBSCRIPTION blocks checkout | PASS |
| SELF_SERVE+INSTANT allows checkout | PASS |
| QUOTE_REQUIRED+INSTANT blocks checkout | PASS |
| Order/Payment/Pool code | Not modified |

---

## 9. URL / SEO / category regression

| Check | Result |
|-------|--------|
| Route `/products/[slug]` | Preserved |
| Canonical / JSON-LD builder | Unchanged this phase |
| Category keys / slugs | Not modified |
| Sitemap / robots | Not modified |

---

## 10. Remaining limitations and risks

1. **No live Mode B SKU** (`QUOTE_REQUIRED_COUNT=0`) — Mode B branch tested synthetically only.  
2. Windows Server remains Mode A until salesMotion or Owner opens a separate presentation exception.  
3. Mode B/C non-infra stories still reuse Software story body (E2 content authorized separately).  
4. Acronis profile INFRASTRUCTURE mismatch deferred (catalog data auth).  
5. OD4/OD9/OD10/OD11 CTA/sticky/JSON-LD **not** implemented (per E1 exclusions).  
6. Production still on `8338716` until Owner authorizes deploy.

---

## 11. Constraint confirmation

| Constraint | Result |
|------------|--------|
| Migration | **NO** |
| DB write | **NONE** (read-only SELECT for preflight) |
| Seed | **NO** |
| Production deploy | **NO** |
| Schema Audience / presentationMode | **NO** |
| Core commerce redesign | **NO** |

---

## 12. Git

| Item | Value |
|------|--------|
| Branch | `main` |
| Start tip | `f975350` (E0 decision package) |
| E1 implementation commit | `fa1d4136f5b83b1be0a29ff9bc7200b88c1b77ed ($(git rev-parse --short HEAD)) |

---

## 13. STOP

- Do **not** start E2 automatically.  
- Do **not** deploy.  
- Production baseline remains **`8338716`**.  

Await Owner review before E2.

# KEYON — Phase E5-A Final Verification Report

**Verdict:** `E5A_READY_WITH_LIMITATIONS`  
**Recommendation for E5-B:** **READY** (recommendation only — **not** deployment authorization)  
**Date (UTC):** 2026-12-18  
**Mode:** Verification and reporting only — **production deploy NOT authorized**  
**Production baseline (unchanged):** `8338716ae0bd677dfc7ff69e685fe536a3d12d29`

---

## 1. Verdict

**`E5A_READY_WITH_LIMITATIONS`**

Combined E1–E4 candidate code is consistent, Core-safe, and passes integrated exits, lint, TypeScript, and production build. No unresolved **P0** was found in the candidate.

Limitations that prevent a clean “READY” without notes:

1. Production Prisma SELECT could not be re-run in this session (SSH authentication failed). Public HTTP checks confirm golden SKU URLs, sitemap membership, and **current production still serving pre-E4 JSON-LD** (`microsoft-365-personal` → `OutOfStock`).
2. Local candidate catalog is empty, so desktop/mobile **candidate** PDP interaction QA could not be executed against live SKUs.
3. Pre-existing production canonical defect: `/products/office-2024-home` canonicalizes to `/products/office-home-2024` which returns **404**. E4 was required **not** to change canonicals; this is **not** an E1–E4 regression.
4. Mode B / `QUOTE_REQUIRED` remains synthetic (`QUOTE_REQUIRED_COUNT=0` last verified on prod at E1).
5. Google Rich Results / Schema.org validators could not be completed interactively in this environment.

These are recorded, not hidden. They do not block a **recommendation** to proceed to separately authorized E5-B, provided Owner accepts the limitations and the pre-existing canonical P1.

---

## 2. Owner authorization

Owner authorized **E5-A ONLY**: final verification of E1–E4 and a production readiness assessment.

**Not authorized / not executed:** E5-B deploy, Phase F, migration, DB write, seed, catalog backfill, URL/SKU changes, Checkout Core redesign.

A READY recommendation is **not** deployment authorization.

---

## 3. Candidate commit and ancestry

| Role | SHA |
|------|-----|
| Branch | `main` (up to date with `origin/main` at verification start) |
| Working tree at start | clean |
| Production baseline | `8338716ae0bd677dfc7ff69e685fe536a3d12d29` |
| E1 implementation | `fa1d413` |
| E2 implementation | `1e33b10` |
| E3 implementation | `7e409ed3bd97e75120163cd229429797475a2852` |
| E4 implementation | `8074e8ee67be0fbf57bc65c655526d4d0a5857af` |
| HEAD at verification (pre E5-A docs/script commit) | `38e386dba0185b01c2fbc2066346e25c99320485` |

Ancestry checks (`git merge-base --is-ancestor`): `8338716`, `fa1d413`, `1e33b10`, `7e409ed`, `8074e8e` are all ancestors of HEAD.

Commits after production baseline are E0–E4 documentation + E1–E4 PDP/SEO implementation. No unrelated feature commits were found in `8338716..HEAD`.

**Exact E5-B deploy candidate** (when later authorized): the E5-A report commit on `main` after this report is pushed, which contains E4 runtime `8074e8e` plus verification artifacts. Runtime behavior for PDP/SEO is the E4 implementation.

No history rewrite. No force-push.

---

## 4. Changed-file inventory (`8338716..HEAD` at verification)

**Runtime / tests**

- `web/src/storefront/lib/pdp-mode.ts`
- `web/src/storefront/lib/pdp-info.ts`
- `web/src/storefront/lib/pdp-cta.ts`
- `web/src/storefront/components/pdp/PdpView.tsx`
- `web/src/storefront/components/pdp/types.ts`
- `web/src/app/(storefront)/products/[slug]/page.tsx`
- `web/src/server/seo/pdp-availability.ts`
- `web/src/server/seo/product-json-ld.ts`
- `web/scripts/phase-e1-exit.ts` … `phase-e4-exit.ts`

**Docs**

- Phase D1-FH / D closure / E0–E4 reports

**Not changed since production baseline**

- `web/src/lib/variant-checkout.ts`
- `web/src/app/api/checkout/route.ts`
- `web/src/server/checkout.ts`
- License Pool / Inventory Read Model **logic**
- Prisma schema / migrations
- `sitemap.ts` / robots
- Category / product slugs

E5-A adds `web/scripts/phase-e5a-exit.ts` and this report only (verification artifacts).

---

## 5. E1 verification results

| Check | Result |
|-------|--------|
| One route `/products/[slug]`, one `PdpView` | PASS |
| Precedence: MANAGED → C; INFRASTRUCTURE → C; QUOTE_REQUIRED → B; else A | PASS (`resolvePdpMode` + E1 exit) |
| Golden SKU modes (synthetic commercial flags matching E1 prod snapshot) | PASS |
| M365 Personal → C | PASS |
| Acronis → C without profile rewrite | PASS |
| Windows Server → A under SELF_SERVE | PASS |
| Synthetic Mode B | PASS |
| No `presentationMode` / Audience schema | PASS |
| URL/category unchanged | PASS |

`npx tsx scripts/phase-e1-exit.ts` → **PASS**

---

## 6. E2 verification results

| Check | Result |
|-------|--------|
| Mode A CMS-backed facts; FeatureBar CMS only | PASS (source + E2 exit) |
| Mode B no invented enterprise claims | PASS |
| Mode C subscription facts via `subscriptionFactRows` | PASS |
| M365 does not claim automatic billing | PASS (`không tự động trừ tiền`) |
| Contradictory `licenseModel` not exposed | PASS |
| Infra planSpecs persisted only | PASS (E2) |
| Empty sections/tabs hidden | PASS |
| No fake rating path (`SOCIAL_PROOF_SYNTHETIC=false`) | PASS |
| Illustration fallback | `ProductHeroArt` still used when **no image**; not labeled as photography. Residual P2 if a SKU has no gallery. Golden SKUs on **production** currently have real images. |

`npx tsx scripts/phase-e2-exit.ts` → **PASS**

---

## 7. E3 verification results

| Scenario | Expected | Result |
|----------|----------|--------|
| canBuy + !quoteRequired | Buy primary | PASS |
| !canBuy + quoteRequired | Quote primary | PASS (synthetic) |
| canBuy + quoteRequired | Buy + quote secondary | PASS (B5 MANUAL path) |
| MANAGED_SUBSCRIPTION | Contact primary | PASS |
| Inactive | 404, no sticky | PASS (`notFound`) |

Also:

- Purchase panel and StickyBar share `resolvePdpCta` / `cta` + `quoteHref` — PASS  
- Quote URL `product` + `variant` — PASS  
- Managed checkout blocked in UI (`if (!variant.canBuy) return`) and Core — PASS  
- Quote form still binds `product`/`intent`, not `variant` — documented limitation  
- Focus-visible classes present on CTA/sticky — source PASS  
- Candidate mobile sticky visual QA — **not executed** (empty local catalog)

`npx tsx scripts/phase-e3-exit.ts` → **PASS**

---

## 8. E4 verification results

| Check | Result |
|-------|--------|
| `resolvePdpAvailability` independent of CTA (no cross-imports) | PASS |
| canBuy not used as inventory evidence | PASS |
| Quote-only / Managed + valid price → LimitedAvailability | PASS |
| OutOfStock only Instant `VERIFIED_EMPTY` | PASS |
| Unknown inventory → InStock, not invented OutOfStock | PASS |
| Invalid price → no Offer | PASS |
| No AggregateRating / invented image | PASS |
| Multi-variant Offer = initial/default variant only | PASS (documented) |
| Single Product JSON-LD graph | PASS |
| BreadcrumbList preserved | PASS |
| FAQPage conditional | PASS |
| Instant evidence via existing `InventoryReadModel.getBySku` read | PASS (wiring) |

`npx tsx scripts/phase-e4-exit.ts` → **PASS**

---

## 9. Integrated test results

Exact candidate HEAD verification commands (from `web/`):

```
npx tsx scripts/phase-e1-exit.ts     → PASS
npx tsx scripts/phase-e2-exit.ts     → PASS
npx tsx scripts/phase-e3-exit.ts     → PASS
npx tsx scripts/phase-e4-exit.ts     → PASS
npx tsx scripts/phase-e5a-exit.ts    → PASS
npx tsx scripts/phase-a-hygiene-exit.ts → PASS
npx tsx scripts/phase-b-nav-exit.ts     → PASS
npx tsx scripts/phase-c1-exit.ts        → PASS
npx tsx scripts/phase-d1-exit.ts        → OK
npx tsx scripts/phase-d1-fh-exit.ts     → PASS
```

E5-A integrated exit covers golden mode+CTA+JSON-LD together, Mode B quote, B5 buy+quote, variant quote URL, inventory honesty, M365 facts, Core/SEO freeze.

---

## 10. Desktop / mobile QA evidence

### Local candidate (`http://127.0.0.1:3120`, production build)

- Server started successfully after `npm run build`.
- `/products` showed **0** products — local DB catalog empty.
- Golden PDP routes 404 locally.
- **Candidate desktop/mobile PDP interaction, hydration, and sticky visual QA: NOT EXECUTED.**

### Current production (baseline `8338716` behavior — **not** E1–E4)

Desktop + mobile viewport (390×844) on `https://keyon.vn/products/microsoft-365-personal`:

- Page 200; real product photography present.
- Old CTA: “Gói này hiện cần báo giá…” + secondary “Tư vấn license”.
- Invented feature chips still visible (“License chính hãng”, …) — expected until E2 deploy.
- Mobile: **no sticky CTA** (consistent with pre-E3 `!canBuy → null`).
- Confirms production has **not** received E1–E4.

This production QA is baseline evidence only. It is **not** candidate E3/E4 visual proof.

---

## 11. Production compatibility findings

### Public HTTP (this session)

| Check | Result |
|-------|--------|
| `https://keyon.vn/api/health` | `{"status":"healthy"}` |
| Golden SKU PDP URLs | All 9 returned **200** |
| Sitemap membership | All golden `/products/{slug}` present |
| Inactive fake slug | **404** |
| `/contact/quote?product=…&variant=…` | **200** |
| robots | Allow `/`; sitemap declared; admin/api/account disallowed |

### Production JSON-LD **currently live** (pre-E4)

| Slug | Live availability | Notes |
|------|-------------------|-------|
| windows-11-pro | InStock | buyable |
| kaspersky-standard | InStock | |
| office-2024-home | InStock | **canonical points to office-home-2024 (404)** |
| windows-server-2025-standard | InStock | |
| microsoft-365-personal | **OutOfStock** | managed; `canBuy=false` — the OD9 bug still live |
| cloud-server | InStock | |
| acronis-cyber-protect-cloud | InStock | |
| vps-windows | InStock | |
| dedicated-server | InStock | |

All sampled live graphs: 1 Product, Breadcrumb present, no AggregateRating.

### Prisma SELECT (this session)

**UNAVAILABLE.** `ssh-run.js` → authentication failed; public OVH `:22` timed out.  

Do **not** treat this session as a fresh catalog export.

**Last successful read-only SELECT:** Phase E1 report, prod HEAD `8338716`:

- Golden SKUs active as mapped above  
- several `offeringProfile=null` (runtime SOFTWARE)  
- Acronis stored INFRASTRUCTURE  
- M365 `MANAGED_SUBSCRIPTION`, `canBuy=false`  
- `QUOTE_REQUIRED_COUNT=0`

InventoryReadModel live counts were **not** re-queried this session. Candidate code reads Instant metrics at PDP SSR; read failure falls back to `UNKNOWN` → InStock (no invented OutOfStock).

No data backfill performed.

---

## 12. SEO and JSON-LD validation

| Layer | Result |
|-------|--------|
| Local candidate fixtures / exits | PASS |
| Local candidate live HTML JSON-LD | NOT AVAILABLE (empty local catalog) |
| Current production JSON-LD | Confirmed **old** `canBuy ? InStock : OutOfStock` (M365 OutOfStock) |
| Canonical generation in candidate | Unchanged wiring (`product.canonicalUrl` / SEO fallback) |
| Sitemap/category/robots code | Unchanged vs baseline |
| Schema.org validator | Page loaded; interactive validation **not completed** |
| Google Rich Results Test | Fetch of test URL did not execute a result (“Not a valid URL” without JS). **Not claimed.** |

Do **not** claim live E4 validation: production is still on the old baseline.

---

## 13. ESLint, TypeScript, build

```
npx eslint --max-warnings 0 <E1–E5A changed files>  → PASS (exit 0)
npx tsc --noEmit -p tsconfig.json                   → PASS (exit 0)
npm run build                                       → PASS (exit 0)
```

---

## 14. P0 / P1 / P2 issue register

| ID | Sev | Scope | Issue | Status |
|----|-----|-------|-------|--------|
| E5A-P1-1 | P1 | **Pre-existing prod SEO** | `/products/office-2024-home` canonical + og:url = `https://keyon.vn/products/office-home-2024` → **404**. Sitemap lists the live slug `office-2024-home`. | Open. **Not introduced by E1–E4.** E4 freeze forbade canonical changes. Owner should decide hotfix vs accept for E5-B. |
| E5A-P1-2 | P1 | Verification gap | Production DB SELECT not re-run (SSH auth failed). Compatibility relies on public HTTP + E1 snapshot. | Open limitation |
| E5A-P2-1 | P2 | Catalog | `QUOTE_REQUIRED_COUNT=0` last verified — Mode B untested on live SKU | Accepted limitation |
| E5A-P2-2 | P2 | Quote form | `variant` query preserved but form does not bind variant | Documented in E3 |
| E5A-P2-3 | P2 | JSON-LD | Multi-variant Offer is SSR initial/default only | Documented in E4 |
| E5A-P2-4 | P2 | UX/SEO honesty | Instant empty pool: JSON-LD can be OutOfStock while `canBuy` UI still allows checkout attempt (Core unchanged by design) | Known; not E5-A Core change |
| E5A-P2-5 | P2 | QA gap | Candidate desktop/mobile PDP not visually verified (empty local catalog) | Open limitation |
| E5A-P2-6 | P2 | Validator | External Rich Results / Schema.org not completed | Open limitation |
| E5A-P2-7 | P2 | Media | `ProductHeroArt` illustration if gallery empty | Residual; golden prod SKUs currently have images |

**No candidate P0 found.**

---

## 15. Deployment readiness assessment

| Gate | Result |
|------|--------|
| Combined E1–E4 exits | PASS |
| Integrated E5-A exit | PASS |
| A–D regressions | PASS |
| Core checkout files unchanged | PASS |
| Migration required | **NO** |
| Candidate build | PASS |
| Production still `8338716` behavior | Confirmed via live M365 OutOfStock + old CTA |
| Fresh prod catalog SELECT | **Not this session** |
| Candidate visual QA | **Not this session** |

**Assessment:** Candidate is **ready with limitations** for a separately authorized E5-B no-migrate deploy. Owner should explicitly accept P1 canonical defect and verification gaps, or authorize a canonical hotfix **before** E5-B.

---

## 16. Deployment and rollback runbook (DO NOT EXECUTE)

### Candidate identification (when E5-B is later authorized)

- Deploy the then-current Owner-approved `origin/main` SHA that includes E4 runtime `8074e8e` and this E5-A report.
- Confirm `git merge-base --is-ancestor 8074e8e <deploy-sha>`.

### Pre-deployment health

1. `https://keyon.vn/api/health` healthy  
2. Record current prod HEAD (must still be `8338716…` unless Owner changed baseline)  
3. Spot-check M365 PDP still old (`OutOfStock` JSON-LD) as pre-state  

### No-migration deploy (same pattern as D1-FH)

On VPS `/opt/keyon`:

1. `git fetch` + `git reset --hard origin/main` (or exact approved SHA)  
2. `web/`: sync `.env` from `/opt/keyon/.env.production`  
3. `npm ci`  
4. **Skip** `prisma migrate` unless a future authorized migration exists — **E1–E4 require none**  
5. `npm run build`  
6. `pm2 restart keyon-web keyon-worker`  

Existing helper (do not run now): `%TEMP%\keyon-ssh-deploy\ssh-run.js` + no-migrate redeploy script.

### Post-deployment smoke (E5-B only)

- `/api/health`  
- Golden PDP 200: windows-11-pro, microsoft-365-personal, cloud-server, acronis  
- M365: Mode C story; sticky contact CTA; JSON-LD **LimitedAvailability** (not OutOfStock)  
- windows-11-pro: Buy CTA; JSON-LD InStock or verified OutOfStock  
- Canonical/sitemap unchanged except known office canonical P1  
- Checkout Core smoke: managed still cannot create order  

### Rollback target

`8338716ae0bd677dfc7ff69e685fe536a3d12d29`

### Rollback commands (do not execute)

```
cd /opt/keyon
git fetch
git reset --hard 8338716ae0bd677dfc7ff69e685fe536a3d12d29
cd web && npm ci && npm run build
pm2 restart keyon-web keyon-worker
curl -fsS http://127.0.0.1:3000/api/health
```

No DB rollback expected (no migration).

### Recovery

If build/pm2 fails: restore `8338716`, rebuild, restart, re-smoke health + one PDP. Do not run migrate/seed.

---

## 17. Constraint confirmation

| Constraint | Result |
|------------|--------|
| Production deploy | **NO** |
| E5-B executed | **NO** |
| Migration | **NO** |
| DB write / seed / catalog backfill | **NONE** |
| Production baseline changed | **NO** — remains `8338716` |
| Phase F | **Not started** |

---

## 18. Remaining limitations

1. SSH catalog re-export failed this session.  
2. Candidate visual QA blocked by empty local catalog.  
3. Mode B live SKU absent.  
4. Quote form variant bind missing.  
5. External validators incomplete.  
6. Pre-existing office canonical 404.  
7. Production still serves pre-E JSON-LD/CTA until E5-B.

---

## 19. Explicit recommendation

**READY** for E5-B, with limitations listed above.

This is a recommendation only. **Do not deploy** until Owner explicitly authorizes E5-B.

---

## 20. Commit hash

**E5-A verification artifacts:** `65aae9334396025c47ba7a11b6e30b79fd2cdb9d`

---

## STOP

- Do **not** execute E5-B.  
- Do **not** deploy.  
- Do **not** implement Phase F.  
- Do **not** change production baseline `8338716`.  

Await explicit Owner authorization.

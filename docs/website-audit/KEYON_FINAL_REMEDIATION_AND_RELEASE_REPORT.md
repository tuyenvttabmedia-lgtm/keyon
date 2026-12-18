# KEYON — Final Remediation and Release Report

**Verdict:** `FINAL_CANDIDATE_READY_NOT_DEPLOYED_BLOCKED`  
**Date (UTC):** 2026-12-18  
**Initial production SHA:** `e31729c1e8b7094f90e86e2bec31861b95fcbbbe`  
**Starting candidate SHA:** `8e78f4755aeeeaa56be91373150fdfea0d17ae1a`  
**Implementation commit:** `c1535f132a9d06149014bcd3aa1a6f9e5a532c89`  
**Final candidate SHA:** repository `HEAD` after this report is committed and pushed. The exact value is stated in the Owner reply.  
**Production deployment:** not executed.  
**Rollback SHA:** `e31729c1e8b7094f90e86e2bec31861b95fcbbbe`

This program had conditional production-deploy authorization. Mandatory release gates for GA4 actual receipt and complete purchase testing did not pass. Production was not reset, migrated, or written.

---

## A. Baseline verification

| Check | Result |
|-------|--------|
| Production HEAD | `e31729c1e8b7094f90e86e2bec31861b95fcbbbe` |
| Production health | healthy at `2026-12-18T16:54:39.345Z`, `2026-12-18T17:00:19.977Z`, and `2026-12-18T17:05:29.892Z` |
| Production services | `keyon-web` and `keyon-worker` online |
| Local / `origin/main` at program start and during QA | `8e78f4755aeeeaa56be91373150fdfea0d17ae1a` |
| `origin/main` unexpected move | none |
| Production payment mode | SePay production |
| Local payment mode | SePay sandbox |
| Production CMS analytics | GA4 set; GTM unset |
| Production GA4/GTM configuration | not changed |

Production SHA matched the immutable baseline. Work continued.

### Diff `e31729c..8e78f47`

Authorized Phase F measurement, final-completion SEO/quote/analytics fixes, and documentation. Checkout Core files were unchanged:

- `web/src/lib/variant-checkout.ts`
- `web/src/app/api/checkout/route.ts`
- `web/src/server/checkout.ts`

`CheckoutView.tsx` only gained `orderId` on `trackBeginCheckout` for session dedupe. No schema migration is in the candidate.

Commits after production `e31729c`:

| SHA | Summary |
|-----|---------|
| `0a59da4daa8f465edf9223a27cbc951bca5593d9` | docs: record Phase E5-B production deployment and smoke evidence |
| `f544e41fe6e7e6fe76479d84d8afc2b7607870e7` | feat(analytics): add Phase F session, organic, and 404 measurement helpers |
| `6b6bc61e7875c518a1a2fb2bb0be3561512bc12e` | feat(storefront): instrument PDP view, plan select, quote CTA, and time-to-product |
| `6f0d70db7ad926e435f7990ddee96dab2bb2801d` | feat(storefront): measure catalog search, category-to-PDP, and quote submit |
| `8ae9e2a7a6dd5190f4c08ba5f4ec74f021413c96` | docs: add Phase F measurement implementation report |
| `c1535f132a9d06149014bcd3aa1a6f9e5a532c89` | fix(storefront): correct Office canonical and bind quote variant context |
| `b268d3917b332bde1bcc221a7e42d8ea4ef51796` | docs: record final completion implementation commit SHA |
| `8e78f4755aeeeaa56be91373150fdfea0d17ae1a` | docs: record final completion candidate SHAs |

No unauthorized Core rewrite was found in that range.

---

## B. Outstanding issues

### B1. GA4 event delivery — BLOCKED

Inspected without recording measurement IDs.

| Check | Finding |
|-------|---------|
| Loader | `AnalyticsScripts` prefers GTM when a container ID is set; otherwise loads GA4 `gtag` |
| Production public HTML | GA4 `gtag` present; GTM absent |
| Initialization | tags are server-rendered; client helpers push to `window.dataLayer` and call `gtag` when present |
| Consent layer | none in storefront source |
| Production GA4/GTM admin | not opened for writes; not changed |

**Actual receipt: NOT VERIFIED.**

GA4 DebugView redirected to Google sign-in. No authorized DebugView session, Tag Assistant session, or dedicated non-production property/stream was available. `dataLayer` evidence is recorded below and is **not** treated as GA4 receipt.

Local isolated event QA blanked the local CMS GA4 ID so synthetic events were not sent to the production property. Local CMS analytics settings were restored after QA. Production GA4 configuration was left unchanged.

This item remains **BLOCKED**. It is not marked resolved.

### B2. Purchase event — BLOCKED

A safe sandbox path exists: local `SEPAY_ENVIRONMENT=sandbox` and SePay sandbox “Giả lập thanh toán”. Production SePay is live and was not used. No real customer charge was created.

Executed:

1. Created local sandbox order `KO000020`.
2. Completed SePay sandbox simulate payment. SePay showed success.
3. KEYON success page remained **unpaid**: “Đơn hàng #KO000020 chưa ghi nhận thanh toán.”
4. Local order stayed `PENDING_PAYMENT` / payment `AWAITING`.
5. Local server log contained no `/api/webhooks/sepay` request.
6. Unpaid success page `purchaseCount=0`. Refresh of that unpaid page did not create a paid order.

Root cause of the incomplete E2E: KEYON marks an order paid only from the SePay IPN/webhook. Payment-status polling reads the database and does not query SePay. `NEXT_PUBLIC_APP_URL` is `http://localhost:3000`, so SePay cannot deliver IPN to the local app. A public tunnel or a forged webhook was not used.

Negative paths that were completed:

| Path | Result |
|------|--------|
| Sandbox cancel (`KO000021`) | returned to confirm with cancel notice; order remained unpaid; `purchaseCount=0` |
| `confirm?payment=error` | error notice; order remained unpaid; `purchaseCount=0` |
| Unpaid success page | no `purchase` |
| Quote submit | `quote_form_submit` + `generate_lead`; `purchaseCount=0` |
| Managed M365 checkout POST | 400; no order |

Not completed, because a paid KEYON order was never created in a safe reachable webhook environment:

- successful payment produces exactly one `purchase`
- order ID / transaction attribution on a paid success page
- refresh / callback retry / remount after a real paid success
- paid-order PII check on a live `purchase` payload

Code inspection: `CheckoutSuccessView` fires `trackPurchase` only when `paid`; `trackPurchase` session-dedupes `keyon_purchase_${transactionId}`. That is implementation evidence, not paid-flow evidence.

This item remains **BLOCKED**. It is not marked resolved.

### B3. Real-catalog QA — completed for existing production types

Read-only production catalog: 16 active products. No production catalog write. No customer records, license keys, credentials, or secrets copied.

| Required type | Production evidence |
|---------------|---------------------|
| Mode A instant/self-service | `windows-11-pro`, `office-2024-home` (`INSTANT`) |
| Mode A manual fulfillment | `windows-11-pro-for-workstations`, `kaspersky-standard`, `windows-11-home` (`MANUAL`) |
| Mode C managed subscription | `microsoft-365-personal` (`MANAGED_SUBSCRIPTION`) |
| Mode C infrastructure | `cloud-server` (16 plans) |
| Products with variants | `windows-11-home`, `kaspersky-standard` |
| Products with plans | `cloud-server` |
| Quote-only (`QUOTE_REQUIRED`) | **absent** (`count=0`). No SKU was fabricated. |

Production browser evidence:

| Slug | HTTP | Primary CTA | Sticky | Canonical / `og:url` | JSON-LD URL | Availability |
|------|------|-------------|--------|----------------------|-------------|--------------|
| `windows-11-pro` | 200 | Thanh toán + Liên hệ tư vấn | Thanh toán | live slug | live slug | InStock |
| `office-2024-home` | 200 | Thanh toán + Liên hệ tư vấn | Thanh toán | **stale alias** on production | live slug | InStock |
| `windows-11-pro-for-workstations` | 200 | Thanh toán | Thanh toán | live slug | live slug | InStock |
| `kaspersky-standard` | 200 | Thanh toán; 4 device variants | Thanh toán | live slug | live slug | InStock |
| `windows-11-home` | 200 | Thanh toán; OEM/Retail variants | Thanh toán | live slug | live slug | InStock |
| `microsoft-365-personal` | 200 | Liên hệ tư vấn; no checkout link | Liên hệ tư vấn | live slug | live slug | LimitedAvailability |
| `cloud-server` | 200 | Đăng ký gói; selecting Basic updated `?variant=` and quote URL | Đăng ký gói | live slug | live slug | InStock |

Production quote URL `/contact/quote?product=microsoft-365-personal&variant=…` did **not** show “Sản phẩm đã chọn” / “Gói đã chọn”. Candidate quote binding is not deployed.

Production `dataLayer` on M365 included existing `view_item` without `pdp_mode`. Phase F helpers are not on production. That is current production behavior, not Phase F receipt.

Local candidate event QA used the local catalog, with GA4 blanked:

| Action | Observed `dataLayer` |
|--------|----------------------|
| Mode A PDP `windows-11-pro` | one `view_item`, `pdp_mode=CONSUMER`, `variant_id` present |
| Mode A Office PDP | one `view_item`, `pdp_mode=CONSUMER`, `variant_id` present |
| Windows 11 Home variant change | `view_item` then one `select_item`; quote URL updated to the Retail variant |
| Mode C M365 PDP | `view_item`, `pdp_mode=SUBSCRIPTION_INFRA`; no checkout link |
| Mode C VPS Basic URL | `view_item`, `pdp_mode=SUBSCRIPTION_INFRA`; quote URL used the Basic variant |
| Quote form submit | `quote_form_submit` + `generate_lead` (`lead_source=quote_form`); no `purchase` |
| PII | observed payloads did not contain email, phone, or personal name |

Local candidate catalog is a fixture plus exit-test rows. It is not a copy of production. Real-catalog rendering/CTA/SEO evidence is the production read-only pass above. Phase F payload evidence on real production products cannot be collected until a later authorized deploy, and even then GA4 receipt still needs authorized analytics access.

### B4. Office canonical P1 — candidate PASS; production still stale

Persisted production `office-2024-home.canonicalUrl` remains `https://keyon.vn/products/office-home-2024`.

**Candidate (local):**

| Check | Result |
|-------|--------|
| `/products/office-2024-home` | 200 |
| canonical | `http://localhost:3000/products/office-2024-home` |
| `og:url` | live product URL |
| JSON-LD URL | live product URL |
| `/products/office-home-2024` | 308 → `/products/office-2024-home` |
| Follow alias | final 200 on live slug; no loop |
| Sitemap | live slug only |

Application correction is sufficient for emitted tags: `resolveProductCanonicalUrl()` ignores a stored canonical whose path is a different product slug. JSON-LD already used the live slug.

**Production (current pin):**

| Check | Result |
|-------|--------|
| live PDP | 200 |
| canonical / `og:url` | still `https://keyon.vn/products/office-home-2024` |
| alias | 404 |
| sitemap | live slug only; alias absent |

No production SQL, admin write, migration, or backfill was executed.

If a later authorized data correction is approved, review this SQL separately. **Do not run it without explicit production-data authorization:**

```sql
-- DO NOT RUN without explicit production data authorization
UPDATE "Product"
SET "canonicalUrl" = 'https://keyon.vn/products/office-2024-home'
WHERE slug = 'office-2024-home'
  AND "canonicalUrl" = 'https://keyon.vn/products/office-home-2024';
```

The P1 is fixed in the candidate. It remains live on production until an authorized deploy. That remaining production symptom is expected while the pin stays at `e31729c`.

### B5. Quote variant binding — candidate PASS

Local API:

| Case | Result |
|------|--------|
| Valid product + valid variant | 200 `QT-FRTTC2ZX`; stored catalog names, not spoofed client names |
| Product without variant | 200 `QT-PYWHBKZK`; stored product only |
| Invalid variant | 400 “Gói đã chọn không hợp lệ.” |
| Variant belonging to another product | 400 “Gói đã chọn không thuộc sản phẩm này.” |
| Missing product | 400 “Sản phẩm đã chọn không còn khả dụng.” |
| Legacy payload without variant | 200 `QT-WVYU6LNY` |

Browser:

| URL | Result |
|-----|--------|
| `product=cloud-server&variant=<Basic>` | “Sản phẩm đã chọn: VPS Linux”; “Gói đã chọn: VPS Linux Basic · 1 tháng” |
| product without variant | product bound; no plan line |
| foreign M365 variant on VPS quote URL | VPS kept; mismatch notice; foreign plan not bound |
| unknown product + variant | no prefill |
| legacy `/contact/quote` | no prefill |

Persisted browser submit `QT-H53276TL` stored catalog product and variant names.

Admin list/detail rendering code maps `interestedProducts` to `name — variantName`. Local database had no staff users, so admin pages were not opened in the browser. Persisted JSON and serializer/output mapping were verified instead.

Quote variant context does not create checkout. M365 checkout POST remained 400. Checkout Core files were unchanged.

---

## C. Regression

Rerun from `web/` against candidate `8e78f47`:

| Gate | Result |
|------|--------|
| Phase A hygiene | PASS |
| Phase B navigation | PASS |
| Phase C1 catalog | PASS |
| Phase D1 solutions/business | PASS |
| Phase D1-FH footer | PASS |
| Phase E1 | PASS |
| Phase E2 | PASS |
| Phase E3 | PASS |
| Phase E4 | PASS |
| Phase E5-A | PASS |
| Phase F | PASS |
| Final completion exit | PASS |
| TypeScript | PASS |
| ESLint on changed files | PASS, zero output |
| Production build | PASS |
| License Pool E1–E9 | PASS |
| Inventory I1–I6 | PASS |
| Payment window | PASS |

Build still prints pre-existing warnings in untouched files.

Additional checks:

- Managed subscription checkout remains blocked.
- Checkout Core files unchanged versus production.
- PDP Mode A/B/C rules unchanged; quote-only remains a synthetic exit case because production count is 0.
- Sticky CTA matched the primary CTA on inspected Office, M365, VPS, and Windows PDPs.
- JSON-LD availability: Mode A InStock; M365 LimitedAvailability.
- Production robots allow `/` and point at the sitemap. Candidate sitemap lists the live Office slug only.
- Desktop 1440, tablet 768, and mobile 390 candidate flows rendered Office, M365, VPS, quote binding, and sticky CTA.
- No new P0/P1 was introduced in the candidate.

Local `/api/health` returned degraded. Production health remained healthy. This is a local environment limitation.

---

## D. Release gate

| # | Mandatory condition | Result |
|---|---------------------|--------|
| 1 | Production baseline `e31729c1e8b7094f90e86e2bec31861b95fcbbbe` | PASS |
| 2 | Candidate diff reviewed; authorized changes only | PASS |
| 3 | Mandatory P0/P1 issues resolved | **FAIL** — GA4 receipt and purchase E2E remain open; production Office canonical remains stale until deploy |
| 4 | GA4 actual receipt via authorized test access | **BLOCKED** |
| 5 | Purchase flow verified end-to-end in a safe test payment environment | **BLOCKED** |
| 6 | Real-catalog QA for representative existing products | PASS, with quote-only SKU absent |
| 7 | Office canonical and redirect checks | PASS on candidate; production still serves the stale canonical |
| 8 | Quote variant binding checks | PASS on candidate |
| 9 | Full regression, TypeScript, ESLint, build | PASS |
| 10 | No unauthorized migration, production DB write, GA4/GTM modification, or Checkout Core change required | PASS |
| 11 | Rollback procedure prepared | PASS as a documented procedure; not executed because nothing was deployed |

**Deploy decision: DO NOT DEPLOY.**

Gates 4 and 5 lack evidence. Gate 3 cannot be marked resolved. Production stability takes priority over completing the deployment.

---

## E. Production deployment

Not executed.

| Item | Value |
|------|-------|
| Deploy timestamp | none |
| Deployed SHA | production remains `e31729c1e8b7094f90e86e2bec31861b95fcbbbe` |
| Post-deploy smoke | not applicable |
| Rollback executed | no |

---

## F. Remaining limitations

1. GA4 DebugView / dedicated test property access is required before claiming event receipt.
2. Purchase E2E requires a sandbox whose IPN can reach the KEYON webhook, without using production payment.
3. Production quote-only SKU does not exist.
4. Admin quote UI was not browser-verified locally because the local database had no staff users.
5. Production Office canonical/alias remain stale until a later authorized deploy.
6. Persisted Office `canonicalUrl` remains the alias; application ignore-rule is sufficient for output after deploy. Data correction needs separate authorization.
7. Local health is degraded; production health is healthy.
8. Paid-success `purchase` dedupe on refresh/remount is implemented, not proven on a paid order.

---

## G. Rollback SHA and procedure

**Rollback SHA:** `e31729c1e8b7094f90e86e2bec31861b95fcbbbe`

If a later authorized deploy is performed and a critical regression appears:

1. Confirm the deployed SHA and failing smoke evidence.
2. Use the existing no-migration procedure: fetch, `reset --hard` to `e31729c1e8b7094f90e86e2bec31861b95fcbbbe`, sync production env, `npm ci`, **skip** Prisma migrate, **skip** seed/backfill/DB write, `npm run build`, restart `keyon-web` and `keyon-worker` only.
3. Confirm HEAD is `e31729c1e8b7094f90e86e2bec31861b95fcbbbe`.
4. Check `/api/health`.
5. Smoke golden PDPs, robots, and sitemap.
6. Do not change GA4/GTM, secrets, or unrelated services.

This procedure was reviewed against the E5-B no-migrate deploy script pattern. It was not executed in this program.

---

## H. Final verdict

`FINAL_CANDIDATE_READY_NOT_DEPLOYED_BLOCKED`

The candidate remains `8e78f47` plus this report commit after push. Production remains `e31729c`. GA4 receipt and complete purchase testing are blocked. Deployment was correctly withheld.

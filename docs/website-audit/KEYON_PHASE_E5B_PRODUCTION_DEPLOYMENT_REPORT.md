# KEYON — Phase E5-B Production Deployment Report

**Verdict:** `E5B_DEPLOYED_AND_VERIFIED`  
**Date (UTC):** 2026-12-18  
**Deploy start:** `2026-12-18T15:33:22Z`  
**Deploy end:** `2026-12-18T15:34:41Z`  
**Post-deploy reconfirm:** `2026-12-18T15:36Z` (health + HEAD + smoke)

---

## 1. Exact SHAs

| Role | SHA |
|------|-----|
| Previous production | `8338716ae0bd677dfc7ff69e685fe536a3d12d29` |
| Deployed production | `e31729c1e8b7094f90e86e2bec31861b95fcbbbe` |
| E1 implementation | `fa1d413` (ancestor) |
| E2 implementation | `1e33b10` (ancestor) |
| E3 implementation | `7e409ed3bd97e75120163cd229429797475a2852` (ancestor) |
| E4 implementation | `8074e8ee67be0fbf57bc65c655526d4d0a5857af` (ancestor) |
| E5-A artifacts | `65aae93` / `e31729c` (included) |

Pre-deploy: working tree clean; `origin/main` = `e31729c1e8b7094f90e86e2bec31861b95fcbbbe`. Commits `8338716..e31729c` are E0–E4 docs + E1–E4 PDP/SEO runtime only.

Post-deploy SSH reconfirm: `PROD_HEAD=e31729c1e8b7094f90e86e2bec31861b95fcbbbe`.

This report commit, if later pushed to `origin/main`, **must not** be redeployed. Production remains pinned to `e31729c`.

---

## 2. Owner authorization and limitation acceptance

Owner authorized E5-B deploy and accepted E5-A limitations. The following remain **unresolved** and are **not** claimed fixed:

- Office canonical: `/products/office-2024-home` canonical = `https://keyon.vn/products/office-home-2024` which still returns **404**. Separate follow-up. Not changed in E5-B.
- Mode B remains synthetic (`QUOTE_REQUIRED_COUNT=0` reconfirmed post-deploy).
- Quote form still does not bind `variant`. Quote page `searchParams` accepts `product` / `intent`, not `variant`. URL preserves `variant`.
- External Rich Results / Schema.org validators not completed.
- Multi-variant JSON-LD remains SSR initial/default variant.

E5-A gaps that **this E5-B session closed on production**:

- Prisma SELECT re-run (read-only Instant counts + quote count).
- Live production desktop/mobile PDP visual QA on real catalog.

---

## 3. Deployment procedure

No-migration script: `redeploy-phase-e5b-no-migrate.sh` via Tailscale SSH (`ssh-ovh-ts.js`). Deployed the exact candidate `e31729c`, not a later unverified HEAD.

| Step | Result |
|------|--------|
| Pre HEAD | `8338716…` MATCH baseline |
| Pre health | healthy `2026-12-18T15:33:22.567Z` |
| `git fetch` + `reset --hard e31729c…` | MATCH |
| `npm ci` | OK |
| `prisma migrate` | **SKIPPED** (`MIGRATE_SKIPPED=1`) |
| DB write / seed | **SKIPPED** |
| `npm run build` | PASS |
| `pm2 restart keyon-web keyon-worker` | online |
| Post health (loopback) | `{"status":"healthy","timestamp":"2026-12-18T15:34:41.016Z"}` |
| Marker | `REDEPLOY_PHASE_E5B_NO_MIGRATE_OK` |

---

## 4. Health

| Check | Result |
|-------|--------|
| `https://keyon.vn/api/health` | 200 `{"status":"healthy","timestamp":"2026-12-18T15:36:16.621Z"}` |
| Loopback after deploy | healthy `2026-12-18T15:34:41.016Z` |
| SSH HEAD reconfirm | `e31729c` at `2026-12-18T15:36:01Z` |

---

## 5. PDP / CTA smoke (production HTML + browser)

All nine golden PDP URLs returned HTTP **200**. Fake slug `/products/this-sku-does-not-exist-e5b` → **404**.

| Slug | HTTP | Primary CTA (live) | Sticky | JSON-LD availability |
|------|------|--------------------|--------|----------------------|
| windows-11-pro | 200 | **Thanh toán** + secondary Liên hệ tư vấn | Thanh toán | InStock |
| kaspersky-standard | 200 | Thanh toán | (same resolver) | InStock |
| office-2024-home | 200 | Thanh toán | (same resolver) | InStock |
| windows-server-2025-standard | 200 | Thanh toán | (same resolver) | InStock |
| microsoft-365-personal | 200 | **Liên hệ tư vấn** + Hướng dẫn gia hạn | Liên hệ tư vấn | **LimitedAvailability** |
| cloud-server | 200 | **Đăng ký gói** + Liên hệ tư vấn | Đăng ký gói | InStock |
| acronis-cyber-protect-cloud | 200 | Đăng ký gói | (same resolver) | InStock |
| vps-windows | 200 | Đăng ký gói | (same resolver) | InStock |
| dedicated-server | 200 | Đăng ký gói | (same resolver) | InStock |

Quote hrefs include `product` + `variant` (and M365 `intent=subscription-consult`).

Browser evidence (live production):

- M365 desktop: Mode C “Tổng quan subscription”; primary **Liên hệ tư vấn**; secondary **Hướng dẫn gia hạn**; copy “không tự động trừ tiền”. No buy button.
- M365 mobile 390×844: sticky **Liên hệ tư vấn** visible with price.
- Windows 11 Pro desktop: Mode A **Thanh toán** + **Liên hệ tư vấn**.
- Windows 11 Pro mobile 390×844: sticky **Thanh toán**.
- Cloud-server (Mode C infra, buyable): primary **Đăng ký gói**; sticky **Đăng ký gói**.
- Invented FeatureBar chips (“License chính hãng”) absent on sampled PDPs.

`QUOTE_REQUIRED_COUNT=0` — live quote-only Mode B SKU still absent. Quote-only behavior remains covered by E3/E5-A synthetic fixtures, not a live production SKU.

---

## 6. JSON-LD

All golden PDPs (HTML + M365 CDP):

- Exactly **1** Product graph
- BreadcrumbList present
- No AggregateRating
- M365 **LimitedAvailability** (pre-E5-B baseline was OutOfStock)
- Buyable Instant / infra SKUs **InStock**

Read-only Instant inventory (post-deploy SELECT):

| SKU | available | Live JSON-LD |
|-----|-----------|--------------|
| WIN11-PRO-RET | 25 | InStock |
| OFF2024-HOME | 24 | InStock |

No live Instant empty SKU was observed on these samples, so production OutOfStock-from-verified-empty was not exercised on a real empty pool.

M365 browser CDP JSON-LD: `productCount=1`, `breadcrumb=1`, `ratings=0`, availability `https://schema.org/LimitedAvailability`.

---

## 7. Checkout regression

`POST https://keyon.vn/api/checkout` with M365 managed variant `cmuecnx3y0003h2phtlxctboy`:

```
HTTP 400
{"error":"Sản phẩm này cần nhận báo giá — chưa hỗ trợ mua ngay","code":"APP_ERROR"}
```

Managed subscription cannot create a checkout order. Checkout Core files were not modified in E1–E4 (`variant-checkout.ts`, `/api/checkout`).

---

## 8. SEO / IA regression

| Check | Result |
|-------|--------|
| `/categories/windows` `/categories/office` | 200 |
| robots.txt | 200; Sitemap declared; `/admin` disallowed |
| sitemap.xml | 200; all golden `/products/{slug}` present |
| Product slugs | unchanged |
| Office canonical 404 alias | **still present** (accepted limitation) |
| `/contact/quote?product=…&variant=…` | 200; product slug present; variant **not** bound into form fields |

`QUOTE_REQUIRED_COUNT=0` (read-only).

---

## 9. Rollback status

**Not executed.** Deploy healthy; smoke passed. Rollback target remains `8338716ae0bd677dfc7ff69e685fe536a3d12d29` if later required.

---

## 10. Known limitations (unchanged)

1. Office canonical → 404 alias. Recorded for separate follow-up.  
2. Mode B no live SKU (`QUOTE_REQUIRED_COUNT=0`).  
3. Quote form does not bind variant.  
4. External validators not completed.  
5. Multi-variant JSON-LD remains SSR initial/default variant.

---

## 11. Constraint confirmation

| Constraint | Result |
|------------|--------|
| Migration | **NO** |
| DB write / seed / backfill | **NONE** (read-only SELECT only) |
| Checkout Core change | **NO** |
| Canonical/SKU/URL change | **NO** |
| Unrelated feature deploy | **NO** |

Phase F follows in the same Owner-authorized sequence and **must not** be deployed. Production stays on `e31729c1e8b7094f90e86e2bec31861b95fcbbbe`.

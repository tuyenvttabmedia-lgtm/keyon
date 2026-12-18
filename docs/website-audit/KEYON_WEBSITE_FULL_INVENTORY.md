# KEYON — Full Website Inventory

**Status:** AUDIT ONLY — no changes applied  
**Audit date:** 2026-12-18  
**Live site:** https://keyon.vn/  
**Evidence sources:** live `sitemap.xml` (94 entries / **93 unique**), live page fetches, `web/src/storefront/nav/ia.ts`, `ia-pages.ts`, `web/src/app/sitemap.ts`, `docs/adr/ADR-006-storefront-ia.md`, route tree under `web/src/app/(storefront)/`

**Catalog authority for this audit:** **production sitemap + live titles**. Local Prisma DB is a seed/test mix and must **not** be treated as the public catalog.

---

## 1. Count summary (discovered)

| Bucket | Count | Notes |
|--------|------:|-------|
| Sitemap entries (raw) | 94 | Includes duplicate `/categories` |
| Sitemap unique URLs | **93** | Deduped |
| Active PDPs in sitemap | **16** | `/products/{slug}` |
| Product category keys (code) | **8** | `windows/office/adobe/cloud/security/backup/autodesk/other` |
| Category pages in sitemap | **7** | `other` excluded from public sitemap |
| Brands (active, sitemap) | **11** | Several have **0** PDPs in sitemap |
| Solution detail pages | **6** | + hub `/solutions` |
| Service detail pages | **7** | + hub `/services` |
| Business detail pages | **5** | + hub `/business` |
| Knowledge articles (indexed) | **5** | Under `/kien-thuc/{section}/{slug}` |
| Knowledge topic archives | **5** | `/kien-thuc/chu-de/{topic}` |
| Policy pages | **11** | + hub `/policy` |
| Static CMS pages | **2** | `/pages/*` |
| Primary nav megas | **6** | Products / Solutions / Business / Services / Knowledge / Support |
| eSIM pages | **0** | `/esim` → 404 (NOT PRESENT) |
| EDR / XDR product pages | **0** | Not in live catalog |

---

## 2. Primary navigation (code = live header)

**Source of truth:** `web/src/storefront/nav/ia.ts` → `IA_PRIMARY_NAV`  
CMS `nav.json` does **not** drive parent/child mega structure (ADR-006).

| # | Label | Hub URL | Kind | Columns / children |
|---|-------|---------|------|--------------------|
| 1 | Sản phẩm | `/products` | mega | Bản quyền → 6 category links; Hạ tầng thuê → `/categories/cloud` |
| 2 | Giải pháp | `/solutions` | mega | 4 need links + License Management + By-need |
| 3 | Doanh nghiệp | `/business` | mega | Volume / Subscriptions / Contracts + Consulting / Implementation / Quote |
| 4 | Dịch vụ | `/services` | mega | 4 deploy + 3 manage service topics |
| 5 | Kiến thức | `/kien-thuc` | mega | Hướng dẫn / Chuyên sâu / Tin tức / FAQ |
| 6 | Hỗ trợ | `/support` | mega | Support hub / How-it-works / Orders / Tickets / Contact |

### Product mega children (collections → category URLs)

| Label | URL |
|-------|-----|
| Windows & OS | `/categories/windows` |
| Microsoft 365 & Office | `/categories/office` |
| Adobe Creative | `/categories/adobe` |
| Autodesk | `/categories/autodesk` |
| Bảo mật | `/categories/security` |
| Backup & Storage | `/categories/backup` |
| Cloud & Hạ tầng | `/categories/cloud` |

### Solution mega children

| Label | URL |
|-------|-----|
| Microsoft & Productivity | `/solutions/microsoft-365-office` |
| Cloud & Hạ tầng | `/solutions/cloud` |
| Bảo mật | `/solutions/security` |
| Sao lưu và khôi phục | `/solutions/backup` |
| License Management | `/solutions/license-management` |
| Giải pháp theo nhu cầu | `/solutions/by-need` |

### Business mega children

| Label | URL |
|-------|-----|
| Mua bản quyền số lượng lớn | `/business/volume-licensing` |
| Subscription & Gia hạn | `/business/subscriptions` |
| Hợp đồng & đơn hàng | `/business/contracts` |
| Tư vấn bản quyền | `/business/licensing-consulting` |
| Dịch vụ triển khai | `/business/implementation` |
| Liên hệ kinh doanh | `/contact/quote` |

### Services mega children

| Label | URL |
|-------|-----|
| Triển khai Microsoft 365 & Email | `/services/microsoft-365-email-deployment` |
| Di chuyển Email & Dữ liệu | `/services/email-data-migration` |
| Cloud & Server Deployment | `/services/cloud-server` |
| Backup & Disaster Recovery | `/services/backup-disaster-recovery` |
| Triển khai bảo mật | `/services/security-deployment` |
| Quản lý Microsoft 365 | `/services/microsoft-365-management` |
| Managed IT / MSP | `/services/managed-it` |

---

## 3. Footer navigation (live evidence)

Homepage HTML (2026-12-18) exposes footer/policy/company links. **Fixture default** in `home.fixture.ts` columns: Sản phẩm, Doanh nghiệp, Hỗ trợ, Công ty. Prod CMS `footer.json` can override (gitignored) — exact CMS JSON on VPS treated as **partially verified via rendered HTML**.

| Observed live link | Issue |
|--------------------|-------|
| `/knowledge/news` | **Stale** — not in sitemap; hub is `/kien-thuc`. Likely broken/legacy footer entry |
| `/pages/shopping-guide`, `/pages/payment-guide` | Present |
| Policy set under `/policy/*` | Present |
| Business + product category deep links | Present |
| **Dịch vụ `/services`** | Not observed in homepage unique footer link scrape (may be missing from prod footer columns) |

---

## 4. Complete URL inventory

Legend — **Action draft** is audit recommendation only (no migration executed).

### 4.1 Homepage & hubs

| URL | Title (live / code) | Type | Audience | Intent | Primary keyword (inferred) | CTA | Overlap | Action draft |
|-----|---------------------|------|----------|--------|----------------------------|-----|---------|--------------|
| `/` | Homepage | Homepage | Both | Brand + discovery | keyon bản quyền phần mềm | Shop / Business | — | KEEP |
| `/products` | Cửa hàng bản quyền phần mềm chính hãng \| KEYON | Product Listing | Both | Browse all SKUs | mua phần mềm bản quyền | Buy / PDP | Overlaps `/categories` hub | KEEP; clarify vs categories |
| `/categories` | (SEO main page) | Product Category hub | Both | Browse by taxonomy | danh mục phần mềm | Category cards | Duplicate entry in sitemap | KEEP; fix sitemap dup |
| `/solutions` | Hub | Solution Listing | Both | Problem → product | giải pháp bản quyền | Solution cards | Labels overlap categories | KEEP; sharpen role |
| `/business` | Hub | Business Service | B2B | How to buy at scale | bản quyền doanh nghiệp | Quote | Overlaps Services “implementation” wording | KEEP |
| `/services` | Hub | Business Service | B2B | Scoped deploy/manage | dịch vụ triển khai IT | Service cards | Overlaps Solutions + Business | KEEP; differentiate |
| `/brands` | Brands index | Product Listing | Both | Shop by vendor | thương hiệu phần mềm | Brand pages | Empty brands hurt trust | KEEP; hide empty |
| `/kien-thuc` | Knowledge hub | Blog / Resource | Both | Learn | kiến thức bản quyền | Articles | — | KEEP |
| `/support` | Support hub | Static Page | Both | Help | hỗ trợ keyon | FAQ / tickets | Overlaps `/faq` | KEEP |
| `/faq` | FAQ | Static Page | Both | Q&A | faq bản quyền | Contact | Partial overlap Support | KEEP |
| `/how-it-works` | How KEYON works | Static Page | Both | Trust / process | cách mua bản quyền | Products / Account | — | KEEP |
| `/about` | About | Static Page | Both | Company | về keyon | Contact | — | KEEP |
| `/contact` | Contact | Static Page | Both | Contact | liên hệ keyon | Form | — | KEEP |
| `/contact/quote` | Quote request | Landing / Conversion | B2B (also Both) | Lead | báo giá bản quyền | Submit quote | Linked from many hubs | KEEP |
| `/policy` | Policy hub | Static Page | Both | Legal | chính sách keyon | Policy list | — | KEEP |

### 4.2 Product categories

| URL | Title (live) | Type | Parent | Audience | Intent | Overlap | Action draft |
|-----|--------------|------|--------|----------|--------|---------|--------------|
| `/categories/windows` | (pattern) Windows & OS chính hãng \| KEYON; H1 live = **Cửa hàng** | Product Category | Products | Both | Buy OS licenses | Solution M365/Windows narrative | KEEP; fix H1 |
| `/categories/office` | Microsoft 365 & Office chính hãng \| KEYON | Product Category | Products | Both | Buy Office/M365 | `/solutions/microsoft-365-office` | KEEP |
| `/categories/adobe` | Adobe… | Product Category | Products | B2C / creative | Buy Adobe | Brand Adobe | KEEP |
| `/categories/autodesk` | Autodesk… | Product Category | Products | B2B creative/CAD | Buy Autodesk | Brand Autodesk | KEEP |
| `/categories/security` | Bảo mật chính hãng \| KEYON | Product Category | Products | Both | Buy antivirus/endpoint | `/solutions/security`, `/services/security-deployment` | KEEP; clarify B2C vs B2B |
| `/categories/backup` | Backup… | Product Category | Products | Both | Buy backup licenses | `/solutions/backup`, `/services/backup-disaster-recovery` | KEEP |
| `/categories/cloud` | Cloud & Hạ tầng chính hãng \| KEYON | Product Category | Products | Both | Buy VPS/Dedicated | `/solutions/cloud`, `/services/cloud-server`, PDP `cloud-server` | **REVIEW** naming |

Code also defines `other` (`PRODUCT_CATEGORY_KEYS`) — **not** in public sitemap.

### 4.3 Product detail pages (live sitemap — 16)

| URL | Title (live sample / inferred) | Category (inferred) | Brand | Audience | CTA | Overlap | Action draft |
|-----|--------------------------------|---------------------|-------|----------|-----|---------|--------------|
| `/products/windows-11-home` | Windows 11 Home | windows | microsoft | B2C | Buy | — | KEEP |
| `/products/windows-11-pro` | Windows 11 Pro | windows | microsoft | Both | Buy | — | KEEP |
| `/products/windows-11-pro-for-workstations` | Windows 11 Pro for Workstations | windows | microsoft | B2B | Buy | — | KEEP |
| `/products/windows-server-2025-standard` | Windows Server 2025 Standard Chính Hãng \| KEYON | windows | microsoft | B2B | Buy / quote | Business volume pages | KEEP |
| `/products/office-2024-home` | Office 2024 Home | office | microsoft | B2C | Buy | M365 Personal | KEEP |
| `/products/microsoft-365-personal` | Microsoft 365 Personal Chính Hãng \| 1TB OneDrive | office | microsoft | B2C | Buy | Solution M365; no Business SKU PDP in sitemap | KEEP; gap: M365 Business |
| `/products/adobe-illustrator` | Adobe Illustrator | adobe | adobe | Both | Buy | Brand adobe | KEEP |
| `/products/autodesk-autocad-lt-2027` | AutoCAD LT 2027 | autodesk | autodesk | Both | Buy | Brand autodesk | KEEP |
| `/products/kaspersky-standard` | Kaspersky Standard – License Bảo Mật 1 Năm | security | kaspersky | B2C | Buy | Security solution | KEEP |
| `/products/kaspersky-plus` | Kaspersky Plus | security | kaspersky | B2C | Buy | — | KEEP |
| `/products/kaspersky-premium` | Kaspersky Premium | security | kaspersky | B2C | Buy | — | KEEP |
| `/products/bitdefender-total-security` | Bitdefender Total Security | security | bitdefender | B2C | Buy | — | KEEP |
| `/products/acronis-cyber-protect-cloud` | Acronis Cyber Protect Cloud | backup | acronis | Both / B2B-leaning | Buy / quote | Backup solution + Backup DR service | KEEP |
| `/products/cloud-server` | **VPS Linux** | cloud | keyon | Both | Buy | **Name collision** with `/services/cloud-server` | **RESTRUCTURE** slug/label |
| `/products/vps-windows` | VPS Windows | cloud | keyon | Both | Buy | Cloud category/solution | KEEP |
| `/products/dedicated-server` | Dedicated Server | cloud | keyon | B2B | Buy / quote | Cloud solution | KEEP |

**Not present (verified 404 / absent):** eSIM, EDR/XDR SKUs, Microsoft 365 Business PDP, SQL Server, Kaspersky EDR enterprise line as separate PDP.

### 4.4 Brands

| URL | Products in live sitemap | Audience | Action draft |
|-----|--------------------------|----------|--------------|
| `/brands/microsoft` | 6 PDPs | Both | KEEP |
| `/brands/kaspersky` | 3 | B2C | KEEP |
| `/brands/keyon` | 3 (cloud infra) | Both | KEEP |
| `/brands/adobe` | 1 | Both | KEEP |
| `/brands/autodesk` | 1 | Both | KEEP |
| `/brands/bitdefender` | 1 | B2C | KEEP |
| `/brands/acronis` | 1 | Both | KEEP |
| `/brands/eset` | **0 PDPs** | — | REVIEW — empty brand page |
| `/brands/norton` | **0** | — | REVIEW — empty |
| `/brands/mcafee` | **0** | — | REVIEW — empty |
| `/brands/vmware` | **0** | — | REVIEW — empty |

### 4.5 Solutions

| URL | Title (live / code) | Type | Audience | Intent | CTA | Overlap | Action draft |
|-----|---------------------|------|----------|--------|-----|---------|--------------|
| `/solutions/microsoft-365-office` | Microsoft 365 & Office… | Solution Detail | Both | Outcome: productivity | `/categories/office` | Category office; Knowledge M365 articles | KEEP |
| `/solutions/cloud` | Cloud & Hạ tầng cho doanh nghiệp \| KEYON | Solution Detail | B2B | Outcome: infra | `/categories/cloud` | Category + Services cloud-server + PDPs | KEEP; clarify vs service |
| `/solutions/security` | Giải pháp bảo mật & phần mềm bảo mật \| KEYON | Solution Detail | Both | Outcome: security | `/categories/security` | Category security; consumer AV heavy | RESTRUCTURE messaging |
| `/solutions/backup` | Sao lưu và khôi phục | Solution Detail | Both | Outcome: backup | `/categories/backup` | Service backup-DR; Acronis PDP | KEEP |
| `/solutions/license-management` | Quản lý bản quyền | Solution Detail | Both | Account capability | `/account` | Business subscriptions | KEEP (NAV-02) |
| `/solutions/by-need` | Giải pháp theo nhu cầu | Solution Detail / soft landing | Both | Guided consult | Consulting / quote | Generic catch-all | REVIEW value |

### 4.6 Business pages

| URL | Title | Type | Audience | CTA | Overlap | Action draft |
|-----|-------|------|----------|-----|---------|--------------|
| `/business/volume-licensing` | Volume licensing | Business Service | B2B | Quote volume | Solutions + Products | KEEP |
| `/business/subscriptions` | Subscription & Gia hạn | Business Service | B2B | Consult | License-management solution | KEEP |
| `/business/contracts` | Hợp đồng & đơn hàng | Business Service | B2B | Account orders | Account UX | KEEP |
| `/business/licensing-consulting` | Tư vấn bản quyền | Business Service | B2B | In-page form | Solutions by-need | KEEP |
| `/business/implementation` | Dịch vụ triển khai bản quyền phần mềm \| KEYON | Business Service | B2B | Quote implementation | **Services mega** (deploy topics) | **REVIEW** boundary vs `/services/*` |

### 4.7 Services pages

| URL | Title | Type | Audience | Overlap | Action draft |
|-----|-------|------|----------|---------|--------------|
| `/services/microsoft-365-email-deployment` | M365 email deploy | Business Service | B2B | Solution M365; Business implementation | KEEP |
| `/services/email-data-migration` | Email/data migration | Business Service | B2B | Above | KEEP |
| `/services/cloud-server` | Cloud & Server Deployment \| KEYON | Business Service | B2B | **PDP** `/products/cloud-server` (VPS Linux); solution cloud; category cloud | **RESTRUCTURE** naming |
| `/services/backup-disaster-recovery` | Backup DR | Business Service | B2B | Solution backup; category backup; Acronis | KEEP |
| `/services/security-deployment` | Security deployment | Business Service | B2B | Solution/category security | KEEP |
| `/services/microsoft-365-management` | M365 management | Business Service | B2B | Solution M365; Managed IT | KEEP |
| `/services/managed-it` | Managed IT / MSP cho doanh nghiệp \| KEYON | Business Service | B2B | Business hub | KEEP |

### 4.8 Knowledge / resources

| URL | Type | Notes | Action draft |
|-----|------|-------|--------------|
| `/kien-thuc/huong-dan` | Blog listing | Guides section | KEEP |
| `/kien-thuc/chuyen-sau` | Blog listing | Insights | KEEP |
| `/kien-thuc/tin-tuc` | Blog listing | News | KEEP |
| `/kien-thuc/huong-dan/microsoft-365-cho-doanh-nghiep-chon-goi-nao-phu-hop` | Article | M365 guide | KEEP |
| `/kien-thuc/huong-dan/windows-11-pro-vs-home` | Article | Windows compare | KEEP |
| `/kien-thuc/huong-dan/cach-trien-khai-microsoft-365-cho-doanh-nghiep-tu-a-z` | Article | M365 deploy | KEEP |
| `/kien-thuc/chuyen-sau/subscription-software-la-gi-cach-hoat-dong-va-chi-phi` | Article | Subscription explainer | KEEP |
| `/kien-thuc/chuyen-sau/chi-phi-microsoft-365-cho-doanh-nghiep-duoc-tinh-nhu-the-nao` | Article | M365 cost | KEEP |
| `/kien-thuc/chu-de/ban-quyen` | Topic archive | | KEEP |
| `/kien-thuc/chu-de/windows` | Topic archive | | KEEP |
| `/kien-thuc/chu-de/m365` | Topic archive | | KEEP |
| `/kien-thuc/chu-de/doanh-nghiep` | Topic archive | | KEEP |
| `/kien-thuc/chu-de/bao-mat` | Topic archive | | KEEP |

Legacy: `/blog` → **308** `/kien-thuc/tin-tuc` (verified). `/knowledge` → **404** (ADR expected 301 — **gap**).

### 4.9 Policies & static pages

| URL | Type | Action draft |
|-----|------|--------------|
| `/policy/terms` | Static | KEEP |
| `/policy/delivery` | Static | KEEP |
| `/policy/refund` | Static | KEEP |
| `/policy/warranty` | Static | KEEP |
| `/policy/privacy` | Static | KEEP |
| `/policy/payment` | Static | KEEP |
| `/policy/support` | Static | KEEP |
| `/policy/complaint` | Static | KEEP |
| `/policy/pricing` | Static | KEEP |
| `/policy/service-provision` | Static | KEEP |
| `/policy/anti-bribery-anti-corruption` | Static | KEEP |
| `/pages/shopping-guide` | Static | KEEP |
| `/pages/payment-guide` | Static | KEEP |

### 4.10 Auth / account / checkout (not in public sitemap; robots Disallow)

| Pattern | Indexable | Notes |
|---------|-----------|-------|
| `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email` | No | Auth |
| `/account/**` | No | Session portal |
| `/checkout/**` | No | Checkout |
| `/admin/**`, `/api/**`, `/demo/**` | No | Disallow |

### 4.11 Search / discovery interfaces

| Interface | Location | Notes |
|-----------|----------|-------|
| Header search | Storefront header | Present (IA header shape) |
| Shop filters | `/products`, `/categories/{slug}` | `ShopView` + sidebar categories |
| Brand index | `/brands` | Vendor discovery |
| Quote form | `/contact/quote` | B2B conversion |

---

## 5. Taxonomy model (current)

**Classification in code:** product-type / shelf keys (`PRODUCT_CATEGORY_KEYS`), not personal-vs-business, not license-type as primary nav.

| Key | Label | Live PDPs (approx) |
|-----|-------|--------------------|
| windows | Windows & OS | 4 |
| office | Microsoft 365 & Office | 2 |
| adobe | Adobe | 1 |
| autodesk | Autodesk | 1 |
| security | Bảo mật | 4 |
| backup | Backup & Storage | 1 |
| cloud | Cloud & Hạ tầng | 3 |
| other | Khác | not public |

Mixed shelves: **consumer AV + potential enterprise security** share `security`; **Windows Home + Windows Server** share `windows`; **Office Home + M365 Personal** share `office` (no Business M365 PDP live).

---

## 6. Redirects & broken paths (spot-checked)

| URL | Result | Evidence |
|-----|--------|----------|
| `/blog` | 308 → `/kien-thuc/tin-tuc` | Live |
| `/dich-vu` | 308 → `/services` | Live |
| `/products?cat=security` | 308 → `/categories/security` | Live |
| `/knowledge` | **404** | Live — ADR-006 expected remap |
| `/knowledge/news` | Linked from homepage HTML; **not** in sitemap | Live footer/content debt |
| `/solutions/productivity` | **404** | ADR NAV-05 stale vs `microsoft-365-office` |
| `/esim` | **404** | No eSIM product |
| `/products/office-home-2024` | **404** | Canonical slug is `office-2024-home` |

---

## 7. Explicit UNKNOWN / NOT VERIFIED

| Item | Why |
|------|-----|
| Exact prod CMS `footer.json` / `categories.json` file contents | Gitignored; inferred from HTML only |
| Google Search Console clicks/impressions per URL | No GSC access in this audit |
| Backlink equity per URL | Not queried |
| Prod DB `categoryKey` per PDP | Live titles + IA mapping used; local DB ≠ prod |
| Whether empty brands are intentionally teaser pages | Not documented in ADR |
| Full JSON-LD field completeness per template | Spot-checked presence only (`categories/windows` HAS_JSONLD=yes) |

---

## 8. Evidence index

| Artifact | Path / URL |
|----------|------------|
| IA nav | `web/src/storefront/nav/ia.ts` |
| Solution/Business page copy | `web/src/storefront/nav/ia-pages.ts` |
| Sitemap generator | `web/src/app/sitemap.ts` |
| Category keys | `web/src/storefront/lib/product-cms.ts` |
| ADR | `docs/adr/ADR-006-storefront-ia.md` |
| Live sitemap | https://keyon.vn/sitemap.xml |
| Live robots | https://keyon.vn/robots.txt |
| Category H1 bug | `ShopView.tsx` hardcodes `Cửa hàng` |

---

**Inventory complete.** See companion reports for analysis, proposed IA, migration matrix, and executive summary.

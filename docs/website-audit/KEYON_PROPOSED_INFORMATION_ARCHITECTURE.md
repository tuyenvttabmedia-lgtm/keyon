# KEYON — Proposed Information Architecture

**Status:** SUPERSEDED as planning source by **`KEYON_IA_BASELINE_v1.md`** (Owner Direction Confirmed)  
**Note:** Keep this file for audit history. Implementation must follow the Baseline, not this proposal where they differ (notably: **keep** `/products/cloud-server` URL; display name VPS Linux only).  
**Principle:** Preserve ADR-006 layer meanings; reduce label collision; do not invent empty shelves

---

## 1. Design goals

1. One clear path to **buy a license/SKU**.  
2. One clear path to **solve a business problem** (guided).  
3. One clear path to **buy KEYON professional work** (deploy/manage).  
4. Keep existing URL equity unless a change is required for collision/trust.  
5. Scale by **filters and content**, not by adding top-level menus.  
6. Only expose categories/brands that have sellable catalog depth (or explicit “coming soon” policy approved by Owner).

---

## 2. Recommended main navigation

Keep **6 top items** (already familiar). Change **children copy and rules**, not the count.

| Top item | Purpose | Audience | Includes | Why this level |
|----------|---------|----------|----------|----------------|
| **Sản phẩm** | Buy now from catalog | Both | Category shelves with live SKUs; link to `/brands`; `/products` | Primary commerce |
| **Giải pháp** | Problem → shortlist of products/services | Both (B2B-weighted) | 4–5 outcome pages max | Educate without replacing shop |
| **Doanh nghiệp** | How enterprises purchase with KEYON | B2B | Volume, subscription, contracts, consulting, quote | Commercial motion ≠ SKU shelf |
| **Dịch vụ** | Scoped delivery / MSP | B2B | Deploy + manage offerings | Labor/service SKUs conceptually |
| **Kiến thức** | Education / SEO | Both | Guides, insights, news, topics | Content engine |
| **Hỗ trợ** | Help after/during purchase | Both | Support, how-it-works, account help, contact | Trust & ops |

### Rules for mega content

1. **Do not** repeat identical labels across Sản phẩm and Giải pháp without a qualifier.  
   - Products: `Bảo mật (phần mềm)` → `/categories/security`  
   - Solutions: `Bảo vệ endpoint & dữ liệu` → `/solutions/security`  
2. Brands stay **out** of primary mega (keep `/brands` secondary).  
3. Do **not** add eSIM / EDR / XDR menu items until SKUs exist.  
4. Hide or noindex empty brands until stocked.

### Proposed Products mega

```
Sản phẩm → /products
├── Bản quyền phần mềm
│   ├── Windows & hệ điều hành     → /categories/windows
│   ├── Microsoft 365 & Office     → /categories/office
│   ├── Bảo mật máy tính           → /categories/security
│   ├── Sao lưu & phục hồi         → /categories/backup
│   ├── Adobe Creative             → /categories/adobe
│   └── Autodesk                   → /categories/autodesk
├── Hạ tầng thuê
│   └── VPS & Máy chủ              → /categories/cloud
└── Footer CTA: Tất cả sản phẩm / Thương hiệu
```

Optional secondary chip on shop UI (not top nav): **Cá nhân | Doanh nghiệp** filter.

### Proposed Solutions mega (lean)

```
Giải pháp → /solutions
├── Năng suất Microsoft            → /solutions/microsoft-365-office
├── Hạ tầng & Cloud thuê           → /solutions/cloud
├── Bảo mật doanh nghiệp           → /solutions/security   (consult-first until EDR SKUs)
├── Sao lưu & liên tục hoạt động   → /solutions/backup
└── Quản lý license trên KEYON     → /solutions/license-management
```

**Recommend remove or demote** `/solutions/by-need` from mega (keep URL; CTA from consulting only) — Owner decision.

### Proposed Business mega (unchanged destinations)

Keep current five destinations + quote. Rename “Dịch vụ triển khai” → **“Hỗ trợ bàn giao license”** to reduce clash with Dịch vụ mega.

### Proposed Services mega

Keep seven topics. Rename **Cloud & Server Deployment** nav label to **“Triển khai VPS & máy chủ”** (URL can stay `/services/cloud-server` initially).

---

## 3. Recommended product taxonomy

Built from **actual live catalog**, not hypothetical stacks.

```
KEYON
├── Products (commerce)
│   ├── Software licenses
│   │   ├── Windows & OS
│   │   │   ├── Consumer OS (Home / Pro)
│   │   │   └── Server OS (Windows Server)          ← facet/tag, same category URL OK
│   │   ├── Microsoft 365 & Office
│   │   │   ├── Personal / Home
│   │   │   └── Business (when SKU exists)
│   │   ├── Security software
│   │   │   └── Consumer endpoint (Kaspersky, Bitdefender, …)
│   │   ├── Backup software
│   │   ├── Adobe
│   │   └── Autodesk
│   └── Digital infrastructure (rental)
│       ├── VPS Linux
│       ├── VPS Windows
│       └── Dedicated Server
│
├── Solutions (problem framing → links)
│   ├── Microsoft productivity
│   ├── Cloud infrastructure selection
│   ├── Security program (license + deploy)
│   ├── Backup & recovery program
│   └── License lifecycle on KEYON
│
├── Business (commercial engagement)
│   ├── Volume licensing
│   ├── Subscriptions & renewals
│   ├── Contracts & orders
│   ├── Licensing consulting
│   └── License handover support
│
├── Services (scoped professional work)
│   ├── Deploy: M365 email, migration, VPS/server, backup DR, security deploy
│   └── Manage: M365 management, Managed IT / MSP
│
└── Resources
    ├── Kiến thức (guides / insights / news / topics)
    ├── Support / FAQ / How-it-works
    └── Policy / About / Contact
```

### Merge / split recommendations

| Item | Action | Reason |
|------|--------|--------|
| Keep 7 public categories | **No merge** now | Each has distinct merchandising; catalog thin but labels OK |
| `windows` consumer vs server | **Facet/split in UI**, not new top nav | Improves B2B findability |
| `security` consumer vs enterprise | **Split only when EDR SKUs exist** | Avoid empty enterprise shelf |
| Cloud infra vs software licenses | Already separate column — **keep** | Different fulfillment model |
| Empty brands | **Unpublish / noindex** or stock | Trust + SEO |
| eSIM / EDR categories | **Do not create yet** | No products |

---

## 4. URL architecture

### Keep (default)

| Pattern | Example |
|---------|---------|
| `/products`, `/products/{slug}` | PDP |
| `/categories/{slug}` | Shelves |
| `/brands/{slug}` | Vendors |
| `/solutions`, `/solutions/{slug}` | Outcomes |
| `/business`, `/business/{slug}` | B2B motion |
| `/services`, `/services/{slug}` | Delivery |
| `/kien-thuc/...` | Content |
| `/policy/...`, `/pages/...` | Static |

### Changes only if Owner approves

| Old URL | New URL | Reason | Redirect | SEO risk | Priority |
|---------|---------|--------|----------|----------|----------|
| `/products/cloud-server` | `/products/vps-linux` (suggested) | Slug≠title; collides with service | 301 required | Medium (PDP equity) | **P0 decision** |
| `/services/cloud-server` | keep **or** `/services/vps-server-deployment` | Disambiguate | 301 if renamed | Medium | P1 |
| `/knowledge/*` | ensure 301 → `/kien-thuc/*` | ADR gap; footer debt | 301 | Low–Medium | P0/P1 |
| `/solutions/by-need` | keep URL; demote from nav | Low unique value | none | Low | P2 |

**Do not** rename `/categories/*` or `/kien-thuc/*` for cosmetics.

---

## 5. Page template strategy

Prefer **few reusable templates**:

| Template | Used for | Required fields | Optional fields |
|----------|----------|-----------------|-----------------|
| **PDP Consumer** | Home OS, Office Home, consumer AV | Name, editions, price, duration, activation, buy CTA, FAQ | Compare table |
| **PDP Business / Quote** | Server, volume-leaning, Acronis, Dedicated | Specs, licensing notes, quote+buy CTAs, compliance notes | BOM, seat calculator |
| **PDP Subscription / Infra** | M365, VPS | Term, renew, resource metrics | SLA, regions |
| **Category** | All shelves | H1=category, intro, product grid, filters | Audience tabs |
| **Solution** | 4–5 outcomes | Problem, who it’s for, recommended PDPs, related services, consult CTA | Architecture diagram |
| **Service** | 7 services | Scope, deliverables, out-of-scope, lead form | Case studies |
| **Business** | 5 pages | Commercial process, CTA quote | Pricing frameworks (non-misleading) |
| **Article** | Knowledge | Title, section, topic, body | Product deep links |

**Avoid:** unique landing codebase per SKU. Enrich PDP + Solution instead.

### Solution page rules

1. A solution is **not** a second category page.  
2. Must link to ≥1 category **and** relevant PDPs; may link to 1–2 services.  
3. Primary CTA: browse products **or** consult — choose based on catalog readiness.  
4. Do not create one solution per product brand.

---

## 6. Internal linking model

```
Homepage
  → Category shelves (buy)
  → 3–4 Solutions (problems)
  → Business quote (B2B)

Category → PDPs → Brand → related Knowledge articles
Solution → Categories + PDPs + matching Service + Consulting
Service → related Solution + Quote (+ Category if license needed)
Business → Quote + Account + selected Solutions
Article → PDP/Category/Solution (contextual)
Footer → Products, Business, Services, Knowledge, Policy (fix /knowledge)
```

---

## 7. Audience model (without new top nav)

| Signal | Mechanism |
|--------|-----------|
| Personal | PDP badge + shop filter + consumer-focused security/office merchandising |
| Business | Business mega + quote CTAs + server/volume tags + Services |
| Both | Microsoft brand page segmented sections |

---

## 8. What this proposal deliberately does **not** do

- Does not add eSIM / EDR / XDR / SQL Server menus.  
- Does not collapse Solutions into Categories (roles differ).  
- Does not remove Services mega (MSP journey needs it).  
- Does not require a full URL tree migration.  
- Does not redesign Core commerce (Order/Payment/Pool) — Outer Layer IA/content only.

---

## 9. Owner Decision checklist

See Executive Summary § Owner Decision. Implementation starts only after explicit approval.

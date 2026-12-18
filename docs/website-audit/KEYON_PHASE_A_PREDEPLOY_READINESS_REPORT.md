# KEYON — Phase A Pre-Deploy Readiness Report

**Final status:** `READY_WITH_LIMITATIONS`  
**Date:** 2026-12-18  
**Scope:** Pre-deploy verification only  
**Explicit:** **No deploy · No migration on local/prod · No Phase B**

---

## 1. Executive summary

Phase A code on `main` is coherent, re-tested, and **production-buildable** against a throwaway Postgres with full migrations. Local `keyon` DB is behind schema (explains the earlier build failure). Live `keyon.vn` still serves pre-Phase-A behavior (`/knowledge` → 404).

**Deployment candidate (runtime):** any tip ≥ `1505ac2` (identical `web/` tree).  
**Recommended tip at readiness close:** `6ee2b61` (this report on `main`; docs-only after `26674f9`).

**Limitation (why not full READY_FOR_OWNER_DEPLOY_APPROVAL):**

1. Prod Prisma migrate status / `offeringProfile` column: **NOT VERIFIED via SSH** (auth failed this session). Inferred only: live homepage 200 while code selects `offeringProfile` (strong signal prod already has the column).  
2. Next.js `permanent: true` redirects emit **308**, not classic **301** (same as existing `/dich-vu`). SEO-equivalent; status code differs from the literal “301” wording in Phase A brief.  
3. Prod footer CMS file may still store `/knowledge/news` until remap runs after deploy (runtime remap is in code).

---

## 2. Task 1 — Git integrity

| Check | Result |
|-------|--------|
| Branch | `main` |
| Working tree | Clean |
| Sync with `origin/main` | Up to date |
| HEAD when readiness body was written | `26674f9` |
| HEAD after publishing this report | **`6ee2b61`** (docs-only; preferred deploy tip) |

### Tip discrepancy: `604e483` vs `26674f9`

| Commit | Role |
|--------|------|
| `1505ac2` | **Implementation** — all Phase A code + initial report |
| `604e483` | Docs only — wrote `1505ac2` into the report (“Record Phase A commit hash…”) |
| `26674f9` | Docs only — clarified tip text (“Clarify Phase A commit tip…”) |

There is **no conflict**. Chronology:

```
207d37b (baseline)
  → 1505ac2 (Phase A impl)
    → 604e483 (report hash note)
      → 26674f9 (report tip clarification)  ← HEAD / deploy tip
```

Earlier report mentioned tip `604e483` because that was HEAD mid-session; a follow-up docs commit moved tip to `26674f9`. Both are **ancestors/descendants** of the same line; **no history rewrite**.

### Ancestor checks

| Commit | Ancestor of HEAD? |
|--------|-------------------|
| `207d37b` (baseline) | Yes |
| `1505ac2` (impl) | Yes |

### Diff `1505ac2` → `26674f9`

- **Web/runtime code:** **unchanged** (`git diff 1505ac2..26674f9 -- web/` empty).  
- **Docs only:** `KEYON_PHASE_A_IMPLEMENTATION_REPORT.md` (2 lines across the two tip commits).

### Unrelated changes

None in working tree. Phase A commits do not include Phase B–F nav/catalog/PDP work. `ia.ts` mega labels remain pre-Baseline wording (Phase B).

### Deployment candidate

**Deploy tip:** **`6ee2b61`** (current `origin/main` after this report).  
**Runtime-equivalent floor:** `1505ac2`.  
Commits `604e483`, `26674f9`, `6ee2b61` change **docs only** — no further `web/` delta.

---

## 3. Task 2 — Prisma `offeringProfile` build blocker

### Schema

- Field: `Product.offeringProfile String?` in `web/prisma/schema.prisma`  
- Migration: `web/prisma/migrations/20260929120000_product_offering_profile/migration.sql`  
  - `ALTER TABLE "Product" ADD COLUMN "offeringProfile" TEXT;`

### Local DB status (read-only)

`npx prisma migrate status` against localhost `keyon`:

**7 migrations pending**, including:

- `20260929120000_product_offering_profile`  
- plus quote/catalog/usage/plan migrations after `20260822163000_…`

**Conclusion:** Local DB is **behind** current schema. Prior `npm run build` failure was **environment drift**, not a Phase A code defect. **No local migrate applied** in this readiness check (forbidden).

### Production schema

| Probe | Result |
|-------|--------|
| SSH `prisma migrate status` / column query | **FAILED** — `SSH_ERR All configured authentication methods failed` |
| Live `https://keyon.vn/api/health` | 200 healthy |
| Live homepage | 200 (storefront selects `offeringProfile` in `get-home-content.ts`) |

**Inference:** Production almost certainly already has `offeringProfile` (site would error on homepage otherwise). **Treat as NOT DIRECTLY VERIFIED** until Owner/SSH confirms `migrate status` on VPS.

Redeploy script normally runs `npx prisma migrate deploy` — if prod is already current, deploy is a no-op for migrations; if somehow behind, deploy would apply pending migrations (standard KEYON redeploy behavior — **Owner should be aware**).

### Isolated build / rehearsal (executed safely)

**Procedure used (throwaway only):**

```text
docker run -d --name keyon-phase-a-rehearsal-pg \
  -e POSTGRES_USER=keyon -e POSTGRES_PASSWORD=keyon \
  -e POSTGRES_DB=keyon_rehearsal -p 55432:5432 postgres:16-alpine

# wait pg_isready
cd web
set DATABASE_URL=postgresql://keyon:keyon@127.0.0.1:55432/keyon_rehearsal?schema=public
npx prisma migrate deploy    # only on throwaway DB
npm run build
npx next start -p 3109       # smoke
# then: stop server; docker rm -f keyon-phase-a-rehearsal-pg
```

| Step | Result |
|------|--------|
| Migrate deploy (27 migrations) | **PASS** |
| `npm run build` | **PASS** (`BUILD_EXIT=0`) |
| Local/prod DB touched | **No** |
| Throwaway container removed after smoke | **Yes** |

---

## 4. Task 3 — Phase A code verification (re-run)

| Check | Result |
|-------|--------|
| `npx tsx scripts/phase-a-hygiene-exit.ts` | **PASS** |
| ESLint (Phase A touched files) | **PASS** (exit 0) |
| `npx tsc --noEmit` | **PASS** |
| Rehearsal `npm run build` | **PASS** |
| Local `next start` smoke (port 3109) | **PASS** with notes below |

### A1 — Category labels & H1

| Key | Label | Local H1 (decoded) | BreadcrumbList JSON-LD |
|-----|-------|--------------------|------------------------|
| windows | Windows & Hệ điều hành | OK (`Windows &amp; Hệ điều hành` in HTML) | yes |
| office | Microsoft 365 & Office | OK | yes |
| security | Bảo mật máy tính | OK | yes |
| backup | Backup & Storage | OK | yes |
| adobe | Adobe Creative | OK | yes |
| autodesk | Autodesk | OK | yes |
| cloud | VPS & Máy chủ | OK | yes |

Wiring: `CATEGORY_LABELS` → category page → `ShopView` `heading` / `crumbCurrent`.

### A2 — Footer remap

Code in `get-home-content.ts` maps:

- `/knowledge` → `/kien-thuc`  
- `/knowledge/news` → `/kien-thuc/tin-tuc`  

Live pre-deploy homepage still contains `/knowledge` link(s) — expected until deploy.

### A3 — Redirects (local next start)

Using `AllowAutoRedirect=false`:

| URL | Status | Location |
|-----|--------|----------|
| `/knowledge` | **308** | `/kien-thuc` |
| `/knowledge/` | **308** | `/kien-thuc` (via config) |
| `/knowledge/news` | **308** | `/kien-thuc/tin-tuc` |
| `/knowledge/news/` | **308** | `/kien-thuc/tin-tuc` |
| `/dich-vu` (control) | **308** | `/services` |

Next.js `permanent: true` → **308 Permanent Redirect** (not 301). Matches existing site behavior.

### A4 — Sitemap

Local `/sitemap.xml` on rehearsal (empty catalog → fewer product URLs):

- Count 66, unique 66, **no duplicates**  
- No `/knowledge` URLs  
- `/categories` hub present once  
- `/products` present  

### A5 — Canonical

Category pages emit canonical path `/categories/{slug}` (local absolute host from site settings / localhost:3000 in rehearsal env — expected for local `.env`; prod uses `keyon.vn`).

### A6 — Breadcrumb

Category pages include BreadcrumbList JSON-LD; UI crumb Home → Sản phẩm → category.

### Phase B–F not introduced

Confirmed: no `ia.ts` mega renames in Phase A commits; no brand noindex; no SKU URL changes; no Solutions/Business content phase work.

---

## 5. Task 4 — Post-deploy smoke commands (for Owner / after approval)

Run **after** production deploy of `26674f9`. Do not run as a deploy themselves.

### PowerShell — redirects

```powershell
function Assert-Redir($url, $expectPath) {
  $req = [System.Net.HttpWebRequest]::Create($url)
  $req.AllowAutoRedirect = $false
  try {
    $resp = $req.GetResponse()
    $code = [int]$resp.StatusCode
    $loc = $resp.Headers['Location']
    $resp.Close()
  } catch [System.Net.WebException] {
    $resp = $_.Exception.Response
    $code = [int]$resp.StatusCode
    $loc = $resp.Headers['Location']
  }
  "{0} -> {1} Location={2} (expect path {3})" -f $url, $code, $loc, $expectPath
}

Assert-Redir "https://keyon.vn/knowledge" "/kien-thuc"
Assert-Redir "https://keyon.vn/knowledge/" "/kien-thuc"
Assert-Redir "https://keyon.vn/knowledge/news" "/kien-thuc/tin-tuc"
Assert-Redir "https://keyon.vn/knowledge/news/" "/kien-thuc/tin-tuc"
```

**Expect:** HTTP **308** (or 301 if edge rewrites), `Location` path as above; destination URLs return **200**.

### Categories — H1 + canonical

```powershell
$expected = @{
  windows = "Windows & Hệ điều hành"
  office = "Microsoft 365 & Office"
  security = "Bảo mật máy tính"
  backup = "Backup & Storage"
  adobe = "Adobe Creative"
  autodesk = "Autodesk"
  cloud = "VPS & Máy chủ"
}
foreach ($k in $expected.Keys) {
  $html = (Invoke-WebRequest "https://keyon.vn/categories/$k" -UseBasicParsing).Content
  $h1 = if ($html -match '<h1[^>]*>([\s\S]*?)</h1>') {
    [System.Net.WebUtility]::HtmlDecode(($Matches[1] -replace '<[^>]+>','').Trim())
  } else { "MISSING" }
  $canon = if ($html -match 'rel="canonical"[^>]*href="([^"]+)"' -or $html -match 'href="([^"]+)"[^>]*rel="canonical"') { $Matches[1] } else { "MISSING" }
  $bc = $html -match 'BreadcrumbList'
  "categories/$k H1=$h1 OK=$($h1 -eq $expected[$k]) CANON=$canon BCLD=$bc"
}
```

**Expect:** H1 matches table; canonical `https://keyon.vn/categories/{key}`; BreadcrumbList present; status 200.

### Sitemap

```powershell
$xml = (Invoke-WebRequest "https://keyon.vn/sitemap.xml" -UseBasicParsing).Content
$locs = [regex]::Matches($xml, '<loc>([^<]+)</loc>') | ForEach-Object { $_.Groups[1].Value }
$dupes = $locs | Group-Object | Where-Object Count -gt 1
"total=$($locs.Count) unique=$(($locs | Sort-Object -Unique).Count) dupes=$($dupes.Count)"
"knowledge_legacy=$(($locs | Where-Object { $_ -match '/knowledge' }).Count)"
"categories_hub=$(($locs | Where-Object { $_ -match 'https://keyon\.vn/categories$' }).Count)"
```

**Expect:** `dupes=0`; `knowledge_legacy=0`; `categories_hub=1`; `/products` still present.

### Health

```powershell
Invoke-WebRequest "https://keyon.vn/api/health" -UseBasicParsing | Select-Object StatusCode, Content
```

**Expect:** 200 + `"healthy"`.

### Footer / Knowledge link

```powershell
$home = (Invoke-WebRequest "https://keyon.vn/" -UseBasicParsing).Content
"legacy_knowledge_href=$(([regex]::Matches($home,'href=\"(/knowledge[^\"]*)\"')).Count)"
"kien_thuc_href=$(([regex]::Matches($home,'href=\"(/kien-thuc[^\"]*)\"')).Count)"
```

**Expect:** legacy count **0** (after runtime remap); `/kien-thuc` links present.

---

## 6. Remaining risks

1. **SSH unverified prod migrate status** — confirm on VPS before/during deploy if possible.  
2. **308 vs 301** — document for SEO ops; consistent with current KEYON redirects.  
3. **CMS footer JSON on VPS** may still contain stored legacy href; code remap should neutralize after deploy.  
4. Redeploy runs `prisma migrate deploy` — safe if prod current; if somehow behind, applies pending migrations (standard).  
5. Local developer DB remains behind — separate from prod; do not confuse with deploy readiness.

---

## 7. Confirmation of stop conditions

| Action | Done? |
|--------|-------|
| Production deploy | **No** |
| Migrate local/prod DB | **No** (throwaway only) |
| Schema change | **No** |
| Phase B+ | **No** |
| History rewrite | **No** |

---

## 8. Owner decision

Approve production deploy of commit **`6ee2b61`** (or any ≥ `1505ac2`) using the standard KEYON redeploy helper, then run §5 smoke commands.

**Status: `READY_WITH_LIMITATIONS` — awaiting Owner deploy approval.**

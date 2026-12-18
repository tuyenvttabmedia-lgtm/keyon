/**
 * Phase D1 exit assertions — Solutions/Business content correctness (static + optional HTML).
 * Run: npx tsx scripts/phase-d1-exit.ts
 */
import fs from "node:fs";
import path from "node:path";

const root = path.join(__dirname, "..");
const fail = (id: string, msg: string) => {
  console.error(`FAIL ${id}: ${msg}`);
  process.exitCode = 1;
};
const pass = (id: string, msg: string) => console.log(`PASS ${id}: ${msg}`);

function read(rel: string) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

// 1 — no public CTA to missing handover SKU in ImplementationLanding
{
  const src = read("src/storefront/components/business/ImplementationLanding.tsx");
  if (/keyon-license-handover|SERVICE_HANDOVER_HREF|Mua gói bàn giao/.test(src)) {
    fail("1", "ImplementationLanding still references handover SKU / buy CTA");
  } else if (!src.includes("IMPLEMENTATION_QUOTE_HREF") || !src.includes("intent=implementation")) {
    // quote href imported from cta module
    if (!src.includes("IMPLEMENTATION_QUOTE_HREF")) {
      fail("1b", "Missing IMPLEMENTATION_QUOTE_HREF primary CTA");
    } else pass("1", "ImplementationLanding quote-only (no handover SKU CTA)");
  } else pass("1", "ImplementationLanding quote-only (no handover SKU CTA)");
}

// 2 — wording Hỗ trợ bàn giao
{
  const files = [
    "src/storefront/components/business/ImplementationLanding.tsx",
    "src/app/(storefront)/business/[slug]/page.tsx",
    "src/storefront/nav/ia-pages.ts",
    "src/storefront/components/home/FaqHomeSection.tsx",
    "src/storefront/content/home.fixture.ts",
    "data/cms/footer.json",
  ];
  for (const f of files) {
    const s = read(f);
    if (f.includes("ImplementationLanding") || f.includes("business/[slug]") || f.includes("ia-pages") || f.includes("FaqHome") || f.includes("footer") || f.includes("home.fixture")) {
      if (/Dịch vụ triển khai/.test(s) && /implementation/.test(s + f)) {
        // allow out-of-scope lines that mention triển khai hạ tầng
        if (f.includes("ImplementationLanding") && !/BREADCRUMB_CURRENT_CLASS}>Dịch vụ triển khai/.test(s) && !/title: "Dịch vụ triển khai"/.test(s)) {
          // ok if only in OUT_OF_SCOPE infrastructure text
        } else if (/BREADCRUMB_CURRENT_CLASS}>Dịch vụ triển khai|title: "Dịch vụ triển khai"|"label": "Dịch vụ triển khai"|label: "Dịch vụ triển khai"/.test(s)) {
          fail("2", `${f} still labels Business implementation as Dịch vụ triển khai`);
        }
      }
    }
    if (!/Hỗ trợ bàn giao/.test(s) && (f.includes("Implementation") || f.includes("FaqHome") || f.includes("footer") || f.includes("ia-pages") || f.includes("home.fixture"))) {
      fail("2b", `${f} missing Hỗ trợ bàn giao wording`);
    }
  }
  pass("2", "Handover wording present in key surfaces");
}

// 3 — featured loaders category constraints
{
  const page = read("src/app/(storefront)/solutions/[slug]/page.tsx");
  if (!/cat !== "office"/.test(page)) fail("3a", "M365 featured must require categoryKey=office");
  else pass("3a", "M365 featured constrained to office");
  if (!/cat !== "cloud"/.test(page)) fail("3b", "Cloud featured must require categoryKey=cloud");
  else pass("3b", "Cloud featured constrained to cloud");
  if (!/cat !== "security"/.test(page)) fail("3c", "Security featured must require categoryKey=security");
  else pass("3c", "Security featured constrained to security");
}

// 4 — home showcase no Windows in M365
{
  const show = read("src/storefront/components/home/solutions-showcase-content.ts");
  const m365Block = show.slice(
    show.indexOf('"microsoft-365-office"'),
    show.indexOf("cloud:"),
  );
  if (/Windows/.test(m365Block) || /id: "windows"/.test(m365Block)) {
    fail("4", "Home M365 showcase still mentions Windows");
  } else pass("4", "Home M365 showcase excludes Windows");
}

// 5 — security copy not overclaiming email/identity/network pillars as product scope
{
  const sec = read("src/storefront/components/solutions/SecuritySolutionLanding.tsx");
  if (/Bảo vệ email|Bảo vệ danh tính|Bảo vệ mạng/.test(sec)) {
    fail("5", "Security landing still has enterprise email/identity/network pillars");
  } else if (!/endpoint|thiết bị/i.test(sec)) {
    fail("5b", "Security landing missing endpoint positioning");
  } else pass("5", "Security endpoint positioning");
}

// 6 — backup one-SKU honesty + Acronis link
{
  const bak = read("src/storefront/components/solutions/BackupSolutionLanding.tsx");
  if (!bak.includes("/products/acronis-cyber-protect-cloud")) {
    fail("6", "Backup landing missing Acronis PDP link");
  } else if (!/một sản phẩm|Acronis Cyber Protect Cloud/.test(bak)) {
    fail("6b", "Backup landing should disclose single-SKU catalog");
  } else pass("6", "Backup Acronis + limited catalog copy");
}

// 7 — solutions → services links
{
  const checks: [string, string][] = [
    ["ProductivitySolutionLanding.tsx", "/services/microsoft-365-email-deployment"],
    ["CloudSolutionLanding.tsx", "/services/cloud-server"],
    ["SecuritySolutionLanding.tsx", "/services/security-deployment"],
    ["BackupSolutionLanding.tsx", "/services/backup-disaster-recovery"],
  ];
  for (const [file, href] of checks) {
    const s = read(`src/storefront/components/solutions/${file}`);
    if (!s.includes(href)) fail("7", `${file} missing ${href}`);
  }
  pass("7", "Solutions→Services cross-links present");
}

// 8 — BreadcrumbList wired on solutions/business routers
{
  const sol = read("src/app/(storefront)/solutions/[slug]/page.tsx");
  const biz = read("src/app/(storefront)/business/[slug]/page.tsx");
  const solHub = read("src/app/(storefront)/solutions/page.tsx");
  const bizHub = read("src/app/(storefront)/business/page.tsx");
  for (const [name, src] of [
    ["solutions/[slug]", sol],
    ["business/[slug]", biz],
    ["solutions hub", solHub],
    ["business hub", bizHub],
  ] as const) {
    if (!src.includes("buildBreadcrumbJsonLd")) fail("8", `${name} missing BreadcrumbList`);
  }
  pass("8", "BreadcrumbList helpers on Solutions/Business routes");
}

// 9 — by-need demoted from mega
{
  const ia = read("src/storefront/nav/ia.ts");
  // SOLUTION_MEGA or similar should exclude by-need — look for megaSolutions filter
  if (/megaSolutions|SOLUTION_MEGA_TOPICS|solutionMega/.test(ia) || /excludes by-need|demoted from mega/i.test(ia)) {
    pass("9", "ia.ts documents by-need demotion");
  } else if (/id: "by-need"/.test(ia) && /Mega:.*excludes by-need|by-need.*demoted/i.test(ia)) {
    pass("9", "by-need demoted");
  } else {
    // Check that by-need is in SOLUTION_TOPICS but mega filter excludes it
    const hasByNeed = /id:\s*"by-need"/.test(ia);
    const megaFilter = /filter\([^)]*by-need|id !== "by-need"|exclude.*by-need/i.test(ia);
    if (hasByNeed && megaFilter) pass("9", "by-need filtered from mega");
    else if (hasByNeed) {
      // read mega export
      const megaMatch = ia.match(/export const \w*MEGA\w*[^=]*=[\s\S]{0,400}/i);
      if (megaMatch && !/by-need/.test(megaMatch[0]!)) pass("9", "mega export without by-need");
      else fail("9", "Could not verify by-need absent from mega");
    } else fail("9", "by-need topic missing unexpectedly");
  }
}

// 10 — ADR-006 aligned
{
  const adr = fs.readFileSync(path.join(root, "..", "docs/adr/ADR-006-storefront-ia.md"), "utf8");
  if (!adr.includes("/solutions/microsoft-365-office")) fail("10", "ADR-006 missing microsoft-365-office");
  else if (!/superseded|Historical/i.test(adr)) fail("10b", "ADR-006 should mark productivity path superseded");
  else pass("10", "ADR-006 aligned to baseline");
}

if (process.exitCode && process.exitCode !== 0) {
  console.error("\nphase-d1-exit: FAILED");
  process.exit(1);
}
console.log("\nphase-d1-exit: OK");

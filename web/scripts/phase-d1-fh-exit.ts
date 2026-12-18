/**
 * Phase D1-FH exit assertions — footer label consistency (shared normalizer).
 * Run: npx tsx scripts/phase-d1-fh-exit.ts
 */
import fs from "node:fs";
import path from "node:path";
import {
  BUSINESS_IMPLEMENTATION_HREF,
  BUSINESS_IMPLEMENTATION_LABEL,
  LEGACY_BUSINESS_IMPLEMENTATION_LABEL,
  normalizeBusinessImplementationFooterLabel,
  normalizeFooterLink,
} from "../src/storefront/lib/footer-link-normalize";

const root = path.join(__dirname, "..");
const fail = (id: string, msg: string) => {
  console.error(`FAIL ${id}: ${msg}`);
  process.exitCode = 1;
};
const pass = (id: string, msg: string) => console.log(`PASS ${id}: ${msg}`);

function read(rel: string) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

// 1 — pure normalizer: legacy → correct
{
  const out = normalizeBusinessImplementationFooterLabel(
    BUSINESS_IMPLEMENTATION_HREF,
    LEGACY_BUSINESS_IMPLEMENTATION_LABEL,
  );
  if (out !== BUSINESS_IMPLEMENTATION_LABEL) {
    fail("1", `expected "${BUSINESS_IMPLEMENTATION_LABEL}", got "${out}"`);
  } else pass("1", "Legacy CMS label normalized");
}

// 2 — already-correct unchanged
{
  const out = normalizeBusinessImplementationFooterLabel(
    BUSINESS_IMPLEMENTATION_HREF,
    BUSINESS_IMPLEMENTATION_LABEL,
  );
  if (out !== BUSINESS_IMPLEMENTATION_LABEL) fail("2", `mutated correct label: ${out}`);
  else pass("2", "Already-correct label unchanged");
}

// 3 — unrelated labels preserved (same href + other hrefs)
{
  const keep = normalizeBusinessImplementationFooterLabel(
    BUSINESS_IMPLEMENTATION_HREF,
    "Bàn giao tùy chỉnh",
  );
  const otherHref = normalizeBusinessImplementationFooterLabel(
    "/services/cloud-server",
    LEGACY_BUSINESS_IMPLEMENTATION_LABEL,
  );
  const faqish = normalizeBusinessImplementationFooterLabel(
    "/faq",
    "KEYON có hỗ trợ triển khai license cho nhiều nhân viên không?",
  );
  if (keep !== "Bàn giao tùy chỉnh") fail("3a", `unrelated same-href label changed: ${keep}`);
  else if (otherHref !== LEGACY_BUSINESS_IMPLEMENTATION_LABEL) {
    fail("3b", `legacy phrase remapped on wrong href: ${otherHref}`);
  } else if (!faqish.includes("triển khai")) {
    fail("3c", "FAQ-like string altered");
  } else pass("3", "Unrelated labels preserved");
}

// 4 — href preserved via normalizeFooterLink
{
  const link = normalizeFooterLink({
    href: BUSINESS_IMPLEMENTATION_HREF,
    label: LEGACY_BUSINESS_IMPLEMENTATION_LABEL,
  });
  if (link.href !== BUSINESS_IMPLEMENTATION_HREF) fail("4", `href changed: ${link.href}`);
  else if (link.label !== BUSINESS_IMPLEMENTATION_LABEL) fail("4b", `label wrong: ${link.label}`);
  else pass("4", "Href preserved; label normalized");
}

// 5 — ordering / visibility helpers: column map identity for non-matching links
{
  const cols = [
    {
      title: "Doanh nghiệp",
      links: [
        { href: "/business", label: "Tổng quan" },
        { href: BUSINESS_IMPLEMENTATION_HREF, label: LEGACY_BUSINESS_IMPLEMENTATION_LABEL },
        { href: "/contact/quote", label: "Báo giá" },
      ],
    },
  ];
  const next = cols.map((col) => ({
    ...col,
    links: col.links.map((l) => normalizeFooterLink(l)),
  }));
  if (next[0]!.links.length !== 3) fail("5", "link count changed");
  else if (next[0]!.links[0]!.label !== "Tổng quan") fail("5b", "first link mutated");
  else if (next[0]!.links[2]!.label !== "Báo giá") fail("5c", "last link mutated");
  else if (next[0]!.links[1]!.label !== BUSINESS_IMPLEMENTATION_LABEL) {
    fail("5d", "middle link not normalized");
  } else pass("5", "Ordering and unrelated visibility preserved");
}

// 6 — both loaders import shared normalizer (no duplicate inline remap)
{
  const chrome = read("src/storefront/content/get-storefront-chrome.ts");
  const home = read("src/storefront/content/get-home-content.ts");
  const lib = read("src/storefront/lib/footer-link-normalize.ts");
  if (!chrome.includes("footer-link-normalize")) {
    fail("6a", "get-storefront-chrome missing shared normalizer import");
  } else if (!home.includes("footer-link-normalize")) {
    fail("6b", "get-home-content missing shared normalizer import");
  } else if (
    /label === "Dịch vụ triển khai"\s*\|\|\s*\/triển/.test(home) ||
    /\/triển\\s\*khai\/i/.test(home)
  ) {
    fail("6c", "get-home-content still has duplicate inline triển khai remap");
  } else if (!lib.includes("normalizeBusinessImplementationFooterLabel")) {
    fail("6d", "shared module missing export");
  } else if (!chrome.includes("storefront-chrome-v3")) {
    fail("6e", "chrome cache key not bumped to v3");
  } else pass("6", "Both loaders share footer-link-normalize");
}

// 7 — no accidental global text replacement in FAQ / Business hub / Implementation page
{
  const faq = read("src/storefront/components/home/FaqHomeSection.tsx");
  const hub = read("src/storefront/components/business/BusinessHubLanding.tsx");
  const impl = read("src/storefront/components/business/ImplementationLanding.tsx");
  if (!faq.includes('label: "Hỗ trợ bàn giao license"')) {
    fail("7a", "FAQ handover label missing");
  }
  if (!hub.includes('title: "Hỗ trợ bàn giao license"')) {
    fail("7b", "Business hub handover card title missing");
  }
  if (!impl.includes("Hỗ trợ bàn giao license")) {
    fail("7c", "Implementation landing title missing");
  }
  // Ensure FAQ question that mentions triển khai was not globally rewritten
  if (!/hỗ trợ triển khai license/i.test(faq)) {
    fail("7d", "FAQ question mentioning triển khai unexpectedly removed");
  }
  // Services hub may still say “Dịch vụ triển khai” as its own product surface
  const services = read("src/storefront/components/services/ServicesHub.tsx");
  if (!/Dịch vụ triển khai và quản lý/.test(services)) {
    fail("7e", "Services hub phrase unexpectedly removed (false global replace)");
  }
  pass("7", "No accidental global text replacement");
}

// 8 — spacing variant of legacy label
{
  const out = normalizeBusinessImplementationFooterLabel(
    BUSINESS_IMPLEMENTATION_HREF,
    "Dịch  vụ  triển  khai",
  );
  if (out !== BUSINESS_IMPLEMENTATION_LABEL) fail("8", `spacing variant not normalized: ${out}`);
  else pass("8", "Legacy spacing variant normalized");
}

if (process.exitCode) {
  console.error("\nPhase D1-FH exit: FAILED");
  process.exit(1);
}
console.log("\nPhase D1-FH exit: PASS");

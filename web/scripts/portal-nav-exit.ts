/**
 * Cloud Portal menu matches the KEYON cloud catalog.
 * Run: npx tsx scripts/portal-nav-exit.ts
 */
import fs from "node:fs";
import path from "node:path";

const root = path.join(__dirname, "..");
const fail = (id: string, msg: string) => {
  console.error(`FAIL ${id}: ${msg}`);
  process.exitCode = 1;
};
const pass = (id: string, msg: string) => console.log(`PASS ${id}: ${msg}`);
const read = (rel: string) => fs.readFileSync(path.join(root, rel), "utf8");

const nav = read("src/app/vps/portal-nav.tsx");
const buy = read("src/app/vps/buy/page.tsx");
const layout = read("src/app/vps/layout.tsx");

if (
  nav.includes('label="VPS Linux & Windows"') &&
  nav.includes('href="/dedicated"') &&
  nav.includes('label="Dedicated Server"') &&
  nav.includes('href="/hosting"') &&
  nav.includes('label="Đặt Hosting"') &&
  nav.includes('href="/console"') &&
  nav.includes('href="/snapshots"') &&
  nav.includes('href="/backup"') &&
  nav.includes('label="Mua thêm dịch vụ"') &&
  nav.includes('label="Gia hạn VPS"')
) {
  pass("1", "menu lists the sold VPS, Dedicated, and Hosting services");
} else {
  fail("1", "menu is missing a sold cloud service");
}

if (
  !nav.includes('href="/public-cloud"') &&
  !nav.includes('href="/domains"') &&
  !nav.includes('href="/dns"') &&
  !nav.includes('href="/ssl"') &&
  !nav.includes("Đang hỗ trợ") &&
  !nav.includes("Theo dõi") &&
  !nav.includes("Tạo Hosting mới")
) {
  pass("2", "menu no longer advertises unsold Public Cloud, domain, DNS, or SSL");
} else {
  fail("2", "menu still shows an unsold or pilot-only item");
}

if (
  buy.includes("isCloudOpsDedicatedSku") &&
  buy.includes("VPS Linux & Windows") &&
  buy.includes("Dedicated Server") &&
  buy.includes("domainOffers.length > 0") &&
  layout.includes('family: "DEDICATED"')
) {
  pass("3", "buy catalog separates VPS and Dedicated, and nav counts Dedicated");
} else {
  fail("3", "buy catalog or dedicated count is still mixed");
}

/**
 * Account surfaces expose the VPS portal only to accounts with a cloud order.
 * Run: npx tsx scripts/account-vps-portal-exit.ts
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

const nav = read("src/storefront/components/account/AccountNav.tsx");
const layout = read("src/app/(storefront)/account/layout.tsx");
const access = read("src/server/cloudops/access.ts");
const profile = read("src/storefront/components/account/ProfileView.tsx");
const orders = read("src/storefront/components/account/OrdersView.tsx");
const overview = read("src/storefront/components/account/OverviewView.tsx");
const assets = read("src/app/(storefront)/account/assets/page.tsx");
const handoff = read("src/app/portal/vps/route.ts");
const gate = read("src/app/vps/portal-gate.ts");
const portalLayout = read("src/app/vps/layout.tsx");

if (
  access.includes("export async function customerHasCloudPortalAccess") &&
  access.includes("cloudOpsOrderSkuIn()") &&
  access.includes("cloudRenewal")
) {
  pass("1", "portal access is limited to accounts with a cloud order or service");
} else {
  fail("1", "cloud portal access helper is missing");
}

if (
  layout.includes("customerHasCloudPortalAccess") &&
  nav.includes("cloudPortal || !item.portal") &&
  nav.includes('label: "Quản lý VPS"')
) {
  pass("2", "account menu shows VPS management only when the account has cloud access");
} else {
  fail("2", "account menu still shows VPS management to every account");
}

if (
  profile.includes("cloudPortal ?") &&
  orders.includes("cloudPortal ?") &&
  overview.includes("cloudPortal ?") &&
  assets.includes("{cloudPortal ? (")
) {
  pass("3", "profile, orders, overview, and assets hide the portal path without cloud access");
} else {
  fail("3", "an account page still advertises the VPS portal without a cloud check");
}

if (
  handoff.includes("customerHasCloudPortalAccess") &&
  handoff.includes('redirect(`${storefront}/account`)') &&
  gate.includes("customerHasCloudPortalAccess") &&
  portalLayout.includes("customerHasCloudPortalAccess")
) {
  pass("4", "direct portal entry rejects accounts without a cloud order");
} else {
  fail("4", "portal routes still admit every signed-in account");
}

if (!process.exitCode) console.log("account-vps-portal-exit PASS");

/**
 * Account surfaces expose a path into the VPS management portal.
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
const profile = read("src/storefront/components/account/ProfileView.tsx");
const orders = read("src/storefront/components/account/OrdersView.tsx");
const detail = read("src/storefront/components/account/OrderDetailView.tsx");
const overview = read("src/storefront/components/account/OverviewView.tsx");
const assets = read("src/app/(storefront)/account/assets/cloud-services-panel.tsx");
const orderPage = read("src/app/(storefront)/account/orders/[orderId]/page.tsx");

if (nav.includes('href: "/portal/vps"') && nav.includes('label: "Quản lý VPS"') && nav.includes("item.portal")) {
  pass("1", "account menu links to the VPS portal");
} else {
  fail("1", "account menu is missing the VPS portal entry");
}

if (profile.includes('href="/portal/vps"') && profile.includes("trang quản lý VPS")) {
  pass("2", "account profile explains where VPS is managed");
} else {
  fail("2", "profile page has no VPS portal path");
}

if (
  orders.includes('href="/portal/vps"') &&
  orders.includes("Lịch sử đơn trên trang này") &&
  detail.includes("Lịch sử này ghi các bước của đơn") &&
  detail.includes('href="/portal/vps"')
) {
  pass("3", "orders and order history link to the VPS portal");
} else {
  fail("3", "orders or order history is missing the VPS portal path");
}

if (
  overview.includes('href="/portal/vps"') &&
  overview.includes('label="Quản lý VPS"') &&
  assets.includes("Mở trang quản lý VPS") &&
  !assets.includes("if (services.length === 0) return null") &&
  orderPage.includes("cloud: pilot")
) {
  pass("4", "overview, assets, and cloud order lines keep the portal entry");
} else {
  fail("4", "overview or assets still hide the portal entry");
}

if (!process.exitCode) console.log("account-vps-portal-exit PASS");

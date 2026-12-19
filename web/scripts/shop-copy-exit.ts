/**
 * Shop and category copy exit — delivery wording, cloud filters, receive labels.
 * Run: npx tsx scripts/shop-copy-exit.ts
 */
import fs from "node:fs";
import path from "node:path";
import { customerReceiveForProduct, receiveEmailLabel } from "../src/storefront/lib/customer-labels";
import { CATEGORY_INDEX_LEAD, shopCategoryCopy } from "../src/storefront/lib/shop-copy";

const root = path.join(__dirname, "..");
const fail = (id: string, msg: string) => {
  console.error(`FAIL ${id}: ${msg}`);
  process.exitCode = 1;
};
const pass = (id: string, msg: string) => console.log(`PASS ${id}: ${msg}`);

function read(rel: string) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

const cloud = shopCategoryCopy("cloud");
if (
  cloud.lead.includes("VPS") &&
  !/license|\bkey\b/i.test(cloud.lead) &&
  cloud.trust.every((item) => !/license|\bkey\b/i.test(`${item.title} ${item.desc}`)) &&
  cloud.stats.every((item) => !/license|\bkey\b/i.test(`${item.value} ${item.label}`)) &&
  !/license/i.test(cloud.seoDescription)
) {
  pass("1", "cloud category copy talks about VPS handoff, not license delivery");
} else {
  fail("1", "cloud category copy still uses software license wording");
}

if (!/license/i.test(CATEGORY_INDEX_LEAD) && !/license/i.test(shopCategoryCopy("all").lead)) {
  pass("2", "category index and shop lead do not promise a license for every group");
} else {
  fail("2", "shop lead still says every product receives a license");
}

const catalog = read("src/storefront/components/shop/ShopCatalog.tsx");
const sidebar = read("src/storefront/components/shop/ShopSidebar.tsx");
if (
  catalog.includes("p.categoryId === category") &&
  catalog.includes('showLicenseFilter={category !== "cloud"}') &&
  catalog.includes("boundMax={boundMax}") &&
  sidebar.includes("step={1_000}") &&
  !sidebar.includes("step={50_000}") &&
  !catalog.includes("10_000_000") &&
  sidebar.includes("showLicenseFilter")
) {
  pass("3", "category price bounds stay inside the visible group and cloud hides the license filter");
} else {
  fail("3", "shop price bounds or license filter");
}

const m365 = customerReceiveForProduct("KEY", "Microsoft 365 Personal");
const office = customerReceiveForProduct("KEY", "Office 2024 Home");
if (
  m365.label === "Key · tài khoản Microsoft" &&
  office.label === "Key" &&
  receiveEmailLabel("activation") === "Email nhận kích hoạt" &&
  receiveEmailLabel("account") === "Email nhận tài khoản"
) {
  pass("4", "Microsoft 365 key stays a key and names the Microsoft account; creative email follows receive kind");
} else {
  fail("4", "receive presentation");
}

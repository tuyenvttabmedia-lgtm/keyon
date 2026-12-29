/**
 * npx tsx scripts/hosting-features-exit.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cloudOpsOrderPlanCode } from "../src/lib/cloudops-order";
import { HOSTING_PLANS, hostingPlanSpecs } from "../src/lib/hosting-plans";
import {
  attachIncludedHostingOptions,
  hostingOptionConfig,
  includedHostingOptions,
  pickIncludedHostingOptions,
} from "../src/server/cloudops/hosting-options";
import { assertOvhProvisionCall, setOvhTransportForTest } from "../src/server/cloudops/ovh-client";
import { hostingFeatureSpecs } from "../src/storefront/lib/cloud-pdp";

const spec = (key: string, label: string) =>
  hostingPlanSpecs(HOSTING_PLANS.find((plan) => plan.key === key)!).find((row) => row.label === label)?.value;

assert.equal(spec("Performance 1", "Email"), "100 hộp thư");
assert.equal(spec("Perso", "CMS"), "WordPress, Joomla");
assert.equal(spec("Pro", "Web Cloud Databases"), "Không gồm");
assert.equal(spec("Performance 1", "CDN"), "CDN Basic");
for (const plan of HOSTING_PLANS) {
  const code = cloudOpsOrderPlanCode(plan.sku)!;
  const options = includedHostingOptions(code);
  assert.equal(options.includes("cdn-basic-free"), plan.cdn !== "Không gồm", `${plan.key} CDN`);
  assert.equal(options.includes("private-sql-512"), plan.cloudDb !== "Không gồm", `${plan.key} Web Cloud Databases`);
  assert.equal(options.includes("wordpress"), plan.cms.includes("cài sẵn"), `${plan.key} WordPress`);
  const features = hostingFeatureSpecs(hostingPlanSpecs(plan));
  assert.ok(!features.some((row) => row.label === "Gia hạn"));
  assert.ok(!/OVH|CloudNest/i.test(JSON.stringify(features)));
}
console.log("PASS 1: hosting specs match the included provider options");

const price = (duration: string, value = 0) => ({ duration, pricingMode: "default", price: { value } });
const offer = { planCode: "hosting-performance-1", duration: "P1Y", pricingMode: "default" };
const options = [
  { planCode: "cdn-basic-free", prices: [price("P0D"), price("P1Y")] },
  { planCode: "private-sql-512", prices: [price("P0D"), price("P1Y")] },
];
assert.deepEqual(
  pickIncludedHostingOptions(options, offer).map((row) => `${row.planCode}/${row.duration}`),
  ["cdn-basic-free/P1Y", "private-sql-512/P1Y"],
);
assert.equal(
  pickIncludedHostingOptions([{ planCode: "wordpress", prices: [price("P0D")] }], { ...offer, planCode: "hosting-starter" })[0]!.duration,
  "P0D",
);
assert.deepEqual(pickIncludedHostingOptions([], { ...offer, planCode: "hosting-pro" }), []);
assert.throws(() => pickIncludedHostingOptions(options.slice(1), offer));
assert.throws(() => pickIncludedHostingOptions([{ planCode: "cdn-basic-free", prices: [price("P1Y", 33.48)] }, options[1]], offer));
assert.throws(() => hostingOptionConfig([{ label: "unknown", required: true }], "example.com"));
console.log("PASS 2: included options are attached only when free");

async function main() {
  assertOvhProvisionCall("GET", "/order/cart/abc/webHosting/options?planCode=hosting-performance-1");
  assertOvhProvisionCall("POST", "/order/cart/abc/webHosting/options");
  const calls: string[] = [];
  let next = 10;
  setOvhTransportForTest(async (url, init) => {
    const path = new URL(url).pathname.replace(/^\/1\.0/, "");
    const body = init?.body ? JSON.parse(String(init.body)) : {};
    const json = (value: unknown) => new Response(JSON.stringify(value), { status: 200 });
    if (path === "/auth/time") return json(Math.floor(Date.now() / 1000));
    calls.push(`${init?.method} ${path} ${body.planCode ?? body.label ?? ""}${body.value ? `=${body.value}` : ""}`.trim());
    if (path.endsWith("/webHosting/options")) return json(init?.method === "GET" ? options : { itemId: ++next });
    if (path.endsWith("/item/11/requiredConfiguration")) return json([{ label: "webhosting_domain", required: false }]);
    if (path.endsWith("/item/12/requiredConfiguration")) {
      return json([
        { label: "dc", required: true, allowedValues: ["bhs1", "gra1"] },
        { label: "engine", required: true, allowedValues: ["mysql_8.4"] },
      ]);
    }
    return json({});
  });
  await attachIncludedHostingOptions(
    { applicationKey: "a", applicationSecret: "b", consumerKey: "c", endpoint: "https://ca.api.ovh.com/1.0" },
    { cartId: "abc", itemId: "1", offer, domain: "example.com" },
  );
  setOvhTransportForTest(null);
  for (const expected of [
    "POST /order/cart/abc/item/1/configuration district=bhs1",
    "POST /order/cart/abc/webHosting/options cdn-basic-free",
    "POST /order/cart/abc/item/11/configuration webhosting_domain=example.com",
    "POST /order/cart/abc/webHosting/options private-sql-512",
    "POST /order/cart/abc/item/12/configuration dc=bhs1",
    "POST /order/cart/abc/item/12/configuration engine=mysql_8.4",
  ]) {
    assert.ok(calls.includes(expected), expected);
  }
  const family = readFileSync("src/server/cloudops/provision-family.ts", "utf8");
  assert.ok(family.indexOf("attachIncludedHostingOptions(input.credentials") < family.indexOf("/checkout`"));
  console.log("PASS 3: hosting checkout attaches included options before ordering");
}

main().then(
  () => process.exit(0),
  (error) => {
    console.error(error);
    process.exit(1);
  },
);

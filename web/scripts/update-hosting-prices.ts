/**
 * Update sellable international hosting prices only.
 * Year 1 uses the 30% markup. Renewal uses the 50% markup on OVH renewal USD.
 * Does not rewrite Windows or dedicated catalog copy.
 *
 * npx tsx --env-file=.env scripts/update-hosting-prices.ts
 */
import { prisma } from "../src/lib/db";
import {
  HOSTING_RENEW_SPEC,
  hostingCostVnd,
  hostingRenewSellVnd,
  hostingYear1SellVnd,
} from "../src/lib/hosting-price";

const PLANS = [
  { sku: "KYN-HOST-STARTER-1Y", usd: 22.68, renewUsd: 37.08 },
  { sku: "KYN-HOST-PERSO-1Y", usd: 43.08, renewUsd: 85.08 },
  { sku: "KYN-HOST-STARTUP-1Y", usd: 43.08, renewUsd: 85.08 },
  { sku: "KYN-HOST-PRO-1Y", usd: 28.68, renewUsd: 141.48 },
  { sku: "KYN-HOST-PERF1-1Y", usd: 99.48, renewUsd: 283.08 },
] as const;

function withRenewal(specs: unknown, renewPriceVnd: number) {
  const rows = Array.isArray(specs)
    ? specs.flatMap((item) => {
        if (!item || typeof item !== "object") return [];
        const row = item as { label?: unknown; value?: unknown };
        if (typeof row.label !== "string" || typeof row.value !== "string") return [];
        if (row.label.trim() === HOSTING_RENEW_SPEC) return [];
        return [{ label: row.label, value: row.value }];
      })
    : [];
  rows.push({ label: HOSTING_RENEW_SPEC, value: String(renewPriceVnd) });
  return rows;
}

async function main() {
  const product = await prisma.product.findUnique({ where: { slug: "web-hosting" } });
  if (!product) throw new Error("Missing product web-hosting");

  await prisma.product.update({
    where: { id: product.id },
    data: {
      shortDescription:
        "Hosting website theo gói Starter, Perso, Startup, Pro và Performance 1. Mỗi gói ghi website, email, dung lượng và cơ sở dữ liệu. Giá cho 12 tháng đầu.",
      description:
        "<p>Web Hosting dùng để chạy website và hộp thư theo gói đã chọn. Khách nhập tên miền khi đặt hàng. Giá là 12 tháng đầu của dịch vụ mới, đã gồm VAT. Từ năm thứ 2, gia hạn theo giá gia hạn ghi trên từng gói. Mỗi đơn một gói.</p>",
      seoDescription: "Web Hosting Starter, Perso, Startup, Pro và Performance 1. Giá 12 tháng đầu, gia hạn theo giá từng gói.",
      specs: [
        { label: "Loại dịch vụ", value: "Web Hosting" },
        { label: "Thời hạn", value: "12 tháng đầu" },
      ],
    },
  });

  const updated = [];
  for (const plan of PLANS) {
    const variant = await prisma.productVariant.findUnique({ where: { sku: plan.sku } });
    if (!variant) throw new Error(`Missing ${plan.sku}`);
    const priceVnd = hostingYear1SellVnd(plan.usd);
    const costVnd = hostingCostVnd(plan.usd);
    const renewPriceVnd = hostingRenewSellVnd(plan.renewUsd);
    await prisma.productVariant.update({
      where: { sku: plan.sku },
      data: {
        priceVnd,
        costVnd,
        compareAtPriceVnd: null,
        planSpecs: withRenewal(variant.planSpecs, renewPriceVnd),
        planSummary: variant.planSummary?.includes("Gia hạn")
          ? variant.planSummary
          : `${variant.planSummary?.trim() || variant.name} Gia hạn 12 tháng tiếp theo theo giá gia hạn của gói.`,
      },
    });
    updated.push({ sku: plan.sku, priceVnd, costVnd, renewPriceVnd });
  }

  console.log(JSON.stringify({ updated }, null, 2));
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

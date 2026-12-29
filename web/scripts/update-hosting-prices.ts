/**
 * Update sellable international hosting prices and plan specs only.
 * Year 1 uses the 30% markup. Renewal uses the 50% markup on OVH renewal USD.
 * Does not rewrite Windows or dedicated catalog copy.
 *
 * npx tsx --env-file=.env scripts/update-hosting-prices.ts
 */
import { prisma } from "../src/lib/db";
import { HOSTING_PLANS, hostingPlanSpecs, hostingPlanSummary } from "../src/lib/hosting-plans";
import { hostingCostVnd, hostingRenewSellVnd, hostingYear1SellVnd } from "../src/lib/hosting-price";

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
  for (const plan of HOSTING_PLANS) {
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
        planSpecs: hostingPlanSpecs(plan),
        planSummary: hostingPlanSummary(plan),
        planFit: plan.fit,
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

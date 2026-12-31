import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { isCloudOpsVnSku, parseCloudOpsVnSku } from "@/lib/cloudops-vn";
import { cloudVnAddonSummary, cloudVnEffectiveResources, normalizeCloudVnAddons } from "@/lib/cloudops-vn-addons";
import { toErrorResponse } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";
import { cloudVnAddonPrices, cloudVnOsChoices, cloudVnRegionFull, priceCloudVnAddons, readCloudVnAddonCatalog } from "@/server/cloudops/cloudnest/addons";
import { readMappedVnPlan } from "@/server/cloudops/providers";

const schema = z.object({
  sku: z.string().min(1).max(40),
  addons: z.unknown().optional(),
});

export async function POST(req: Request) {
  try {
    const ip = req.headers.get("x-forwarded-for") ?? "local";
    const rl = await rateLimit(`vn-price:${ip}`, 180);
    if (!rl.ok) return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    const body = schema.parse(await req.json());
    if (!isCloudOpsVnSku(body.sku)) return NextResponse.json({ error: "SKU không hợp lệ" }, { status: 400 });
    const addons = normalizeCloudVnAddons(body.addons);
    const parsed = parseCloudOpsVnSku(body.sku);
    const variant = await prisma.productVariant.findUnique({ where: { sku: body.sku }, select: { priceVnd: true, active: true } });
    const mapping = await readMappedVnPlan(body.sku);
    if (!addons || !parsed || !variant?.active || !mapping) return NextResponse.json({ error: "Cấu hình không hợp lệ" }, { status: 400 });
    const priced = await priceCloudVnAddons(body.sku, addons);
    if (!priced && (await cloudVnRegionFull(addons.region))) return NextResponse.json({ error: 'Khu vực này tạm hết chỗ. Vui lòng chọn "Tự động" hoặc khu vực khác.' }, { status: 409 });
    if (!priced) return NextResponse.json({ error: "Chưa tính được giá cấu hình thêm." }, { status: 503 });
    const catalog = await readCloudVnAddonCatalog();
    return NextResponse.json({
      priceVnd: variant.priceVnd + priced.saleVnd,
      extraVnd: priced.saleVnd,
      summary: cloudVnAddonSummary(addons),
      regionLabel: priced.regionLabel,
      resources: cloudVnEffectiveResources(parsed.plan, addons),
      osImages: cloudVnOsChoices(body.sku, mapping.osImages, addons),
      addonsOpen: Boolean(catalog),
      prices: catalog ? await cloudVnAddonPrices(body.sku, addons) : null,
    });
  } catch (error) {
    return toErrorResponse(error, "vn-price");
  }
}

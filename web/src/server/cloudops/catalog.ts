import { prisma } from "@/lib/db";
import { CLOUDOPS_PILOT_DATACENTER, CLOUDOPS_PILOT_PLAN_CODE } from "@/lib/cloudops-pilot";
import { resolveOvhCredentials } from "@/server/cloudops/credentials";
import { ovhCatalogGet } from "@/server/cloudops/ovh-client";
import { openCloudOpsAlert } from "@/server/cloudops/alerts";

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

export async function syncCloudOpsCatalog() {
  const credentials = await resolveOvhCredentials();
  if (!credentials) {
    return { ok: false, note: "Chưa cấu hình kết nối OVHcloud", plans: 0 };
  }
  try {
    const catalog = asRecord(
      await ovhCatalogGet(credentials, "/order/catalog/public/vps?ovhSubsidiary=WE"),
    );
    const plans = Array.isArray(catalog?.plans) ? catalog.plans : [];
    const now = new Date();
    let saved = 0;
    for (const plan of plans) {
      const row = asRecord(plan);
      const planCode = asString(row?.planCode);
      if (planCode !== CLOUDOPS_PILOT_PLAN_CODE) continue;
      const pricings = Array.isArray(row?.pricings) ? row.pricings : [];
      for (const pricing of pricings) {
        const price = asRecord(pricing);
        const duration = asString(price?.duration);
        if (!["P1M", "P6M", "P1Y", "P12M"].includes(duration)) continue;
        const capacities = Array.isArray(price?.capacities) ? price.capacities.map(asString) : [];
        if (!capacities.includes("renew")) continue;
        const units = typeof price?.price === "number" ? price.price : null;
        const currency = "USD";
        const text = asString(price?.formattedPrice);
        const normalizedDuration = duration === "P12M" ? "P1Y" : duration;
        const amountCents = units == null ? null : Math.round(units / 1_000_000);
        await prisma.cloudCatalogPlan.upsert({
          where: {
            planCode_datacenter_duration: {
              planCode,
              datacenter: CLOUDOPS_PILOT_DATACENTER,
              duration: normalizedDuration,
            },
          },
          create: {
            planCode,
            datacenter: CLOUDOPS_PILOT_DATACENTER,
            duration: normalizedDuration,
            currency,
            amountCents,
            priceText: text || (amountCents == null ? "Giá catalog chưa đọc được" : `${amountCents} cents`),
            syncedAt: now,
          },
          update: {
            currency,
            amountCents,
            priceText: text || (amountCents == null ? "Giá catalog chưa đọc được" : `${amountCents} cents`),
            syncedAt: now,
          },
        });
        saved += 1;
      }
    }
    await prisma.cloudProviderAccount.updateMany({
      where: { id: "cloudops-ovh-we" },
      data: {
        lastCatalogSyncAt: now,
        lastCatalogSyncNote: saved > 0 ? `Đã ghi ${saved} dòng catalog` : "Catalog không có plan pilot",
      },
    });
    return { ok: saved > 0, note: saved > 0 ? "Đã đồng bộ catalog" : "Catalog không có plan pilot", plans: saved };
  } catch {
    await prisma.cloudProviderAccount.updateMany({
      where: { id: "cloudops-ovh-we" },
      data: { lastCatalogSyncNote: "Chưa đọc được catalog OVHcloud" },
    });
    await openCloudOpsAlert({
      level: "warn",
      code: "CATALOG_SYNC_FAILED",
      message: "Chưa đọc được catalog OVHcloud.",
      correlationId: "cloudops-catalog",
    });
    return { ok: false, note: "Chưa đọc được catalog OVHcloud", plans: 0 };
  }
}

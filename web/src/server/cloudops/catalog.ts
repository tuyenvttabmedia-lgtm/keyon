import { prisma } from "@/lib/db";
import { CLOUDOPS_LINUX_PLAN_CODES, CLOUDOPS_PILOT_DATACENTER } from "@/lib/cloudops-pilot";
import { resolveOvhCredentials } from "@/server/cloudops/credentials";
import { CLOUDOPS_PROVIDER_ACCOUNT_ID, ovhCatalogGet } from "@/server/cloudops/ovh-client";
import { openCloudOpsAlert } from "@/server/cloudops/alerts";
import { refreshCloudCostSnapshotsFromCatalog } from "@/server/cloudops/pricing";

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function catalogChoices(plan: Record<string, unknown> | null, kind: "os" | "datacenter") {
  const configurations = Array.isArray(plan?.configurations) ? plan.configurations : [];
  const values: string[] = [];
  for (const item of configurations) {
    const row = asRecord(item);
    const name = asString(row?.name).toLowerCase();
    const matched = kind === "os" ? name.includes("os") : name.includes("datacenter") || name.includes("region");
    if (!matched || !Array.isArray(row?.values)) continue;
    for (const value of row.values) {
      const text = asString(value);
      if (text) values.push(text);
    }
  }
  return [...new Set(values)];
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
      if (!(CLOUDOPS_LINUX_PLAN_CODES as readonly string[]).includes(planCode)) continue;
      const osImages = catalogChoices(row, "os");
      const datacenter = CLOUDOPS_PILOT_DATACENTER;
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
            providerAccountId_family_planCode_datacenter_duration: {
              providerAccountId: CLOUDOPS_PROVIDER_ACCOUNT_ID,
              family: "VPS",
              planCode,
              datacenter,
              duration: normalizedDuration,
            },
          },
          create: {
            family: "VPS",
            planCode,
            datacenter,
            duration: normalizedDuration,
            currency,
            amountCents,
            priceText: text || (amountCents == null ? "Giá catalog chưa đọc được" : `${amountCents} cents`),
            osImages: osImages.length > 0 ? osImages : undefined,
            syncedAt: now,
          },
          update: {
            currency,
            amountCents,
            priceText: text || (amountCents == null ? "Giá catalog chưa đọc được" : `${amountCents} cents`),
            osImages: osImages.length > 0 ? osImages : undefined,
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
        lastCatalogSyncNote: saved > 0 ? `Đã ghi ${saved} dòng catalog` : "Catalog không có plan VPS đang bán",
      },
    });
    if (saved > 0) await refreshCloudCostSnapshotsFromCatalog();
    return { ok: saved > 0, note: saved > 0 ? "Đã đồng bộ catalog" : "Catalog không có plan VPS đang bán", plans: saved };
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

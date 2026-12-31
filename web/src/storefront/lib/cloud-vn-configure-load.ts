import "server-only";

import { notFound } from "next/navigation";
import { readSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { CLOUDOPS_CLOUDNEST_ACCOUNT_ID } from "@/lib/cloudops-providers";
import { CLOUDOPS_VN_OS, CLOUDOPS_VN_PRODUCT_SLUGS, cloudOpsVnOsAllowed, parseCloudOpsVnSku } from "@/lib/cloudops-vn";
import { readCloudVnAddonCatalog } from "@/server/cloudops/cloudnest/addons";
import { variantAllowsCheckout } from "@/lib/variant-checkout";
import { cloudNestGateOpen, cloudNestProvider } from "@/server/cloudops/cloudnest/common";

export type CloudVnConfigurePlan = {
  key: string;
  vcpu: number;
  ramGb: number;
  diskGb: number;
  cpu: string;
  ram: string;
  storage: string;
  fit: string;
  os: Array<{ group: string; items: string[] }>;
  terms: Array<{ variantId: string; sku: string; months: number; priceVnd: number; canBuy: boolean }>;
};

export type CloudVnConfigureData = {
  slug: string;
  name: string;
  family: "linux" | "windows";
  plans: CloudVnConfigurePlan[];
  initialPlan: string;
  initialVariantId: string | null;
  defaultEmail: string;
  loggedIn: boolean;
  regions: Array<{ code: "auto" | "hcm" | "hn"; label: string; note: string }>;
  addonsOpen: boolean;
};

export function isCloudVnProductSlug(slug: string) {
  return slug === CLOUDOPS_VN_PRODUCT_SLUGS.linux || slug === CLOUDOPS_VN_PRODUCT_SLUGS.windows;
}

export async function loadCloudVnConfigureData(slug: string, planRaw?: string, variantRaw?: string): Promise<CloudVnConfigureData> {
  const product = await prisma.product.findUnique({
    where: { slug },
    include: { variants: { where: { active: true } } },
  });
  if (!product?.active) notFound();
  const variants = product.variants.flatMap((variant) => {
    const parsed = parseCloudOpsVnSku(variant.sku);
    return parsed ? [{ variant, parsed }] : [];
  });
  if (variants.length === 0) notFound();
  const [mappings, provider, session, catalog] = await Promise.all([
    prisma.cloudPlanMapping.findMany({
      where: { sku: { in: variants.map((row) => row.variant.sku) }, providerAccountId: CLOUDOPS_CLOUDNEST_ACCOUNT_ID, enabled: true },
    }),
    cloudNestProvider(),
    readSession(),
    readCloudVnAddonCatalog(),
  ]);
  const open = Boolean(provider && cloudNestGateOpen(provider, "provision") && cloudNestGateOpen(provider, "auto_provision"));
  const bySku = new Map(mappings.map((row) => [row.sku, row]));
  const plans = new Map<string, CloudVnConfigurePlan & { index: number; allowed: Set<string> }>();
  for (const { variant, parsed } of variants) {
    const { plan, term } = parsed;
    let entry = plans.get(plan.key);
    if (!entry) {
      entry = {
        key: plan.key,
        vcpu: plan.vcpu,
        ramGb: plan.ramGb,
        diskGb: plan.diskGb,
        index: plan.index,
        cpu: `${plan.vcpu} vCPU`,
        ram: `${plan.ramGb} GB`,
        storage: `${plan.diskGb} GB`,
        fit: variant.planFit ?? "",
        os: [],
        terms: [],
        allowed: new Set(),
      };
      plans.set(plan.key, entry);
    }
    const mapping = bySku.get(variant.sku);
    const canBuy = open && Boolean(mapping) && variantAllowsCheckout(variant);
    entry.terms.push({ variantId: variant.id, sku: variant.sku, months: term, priceVnd: variant.priceVnd, canBuy });
    const images = Array.isArray(mapping?.osImages) ? mapping.osImages : [];
    for (const image of images) {
      if (typeof image === "string" && cloudOpsVnOsAllowed(variant.sku, image)) entry.allowed.add(image);
    }
  }
  const list: CloudVnConfigurePlan[] = [...plans.values()]
    .sort((a, b) => a.index - b.index)
    .map((entry) => {
      const groups = new Map<string, string[]>();
      for (const os of CLOUDOPS_VN_OS) {
        if (!entry.allowed.has(os.label)) continue;
        groups.set(os.group, [...(groups.get(os.group) ?? []), os.label]);
      }
      return {
        key: entry.key,
        vcpu: entry.vcpu,
        ramGb: entry.ramGb,
        diskGb: entry.diskGb,
        cpu: entry.cpu,
        ram: entry.ram,
        storage: entry.storage,
        fit: entry.fit,
        os: [...groups].map(([group, items]) => ({ group, items })),
        terms: entry.terms.sort((a, b) => a.months - b.months),
      };
    });
  const requested = list.find((plan) => plan.key.toLowerCase() === (planRaw ?? "").trim().toLowerCase());
  const initial = requested ?? list.find((plan) => plan.terms.some((term) => term.canBuy)) ?? list[0]!;
  return {
    slug: product.slug,
    name: product.name,
    family: variants[0]!.parsed.family,
    plans: list,
    initialPlan: initial.key,
    initialVariantId: initial.terms.find((term) => term.variantId === variantRaw)?.variantId ?? null,
    defaultEmail: session?.email ?? "",
    loggedIn: Boolean(session),
    regions: catalog?.regions.map((row) => ({ code: row.code, label: row.label, note: row.note })) ?? [{ code: "auto", label: "Tự động", note: "Đặt máy ở nơi còn chỗ" }],
    addonsOpen: Boolean(catalog),
  };
}

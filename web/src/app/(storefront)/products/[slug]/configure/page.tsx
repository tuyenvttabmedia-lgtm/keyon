import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CloudConfigureView } from "@/storefront/components/pdp/cloud/CloudConfigureView";
import { loadCloudConfigureData } from "@/storefront/lib/cloud-configure-load";
import { CloudVnConfigureView } from "@/storefront/components/pdp/cloud/CloudVnConfigureView";
import { isCloudVnProductSlug, loadCloudVnConfigureData } from "@/storefront/lib/cloud-vn-configure-load";
import { HOSTING_PRODUCT_SLUGS, isRetiredCloudProductSlug } from "@/lib/cloud-product-pages";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const hosting = slug === HOSTING_PRODUCT_SLUGS.intl || slug === HOSTING_PRODUCT_SLUGS.vn;
  const canonical = hosting ? "/categories/hosting" : isRetiredCloudProductSlug(slug) ? "/categories/cloud" : `/products/${slug}`;
  return {
    title: hosting ? `Cấu hình Hosting | KEYON` : `Cấu hình máy chủ | KEYON`,
    robots: { index: false, follow: true },
    alternates: { canonical },
  };
}

export default async function CloudConfigurePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ plan?: string; variant?: string; domain?: string; region?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  if (isCloudVnProductSlug(slug)) {
    return <CloudVnConfigureView data={await loadCloudVnConfigureData(slug, sp.plan, sp.variant)} />;
  }
  if (!sp.plan && (slug === "cloud-server" || slug === "vps-windows" || slug === "dedicated-server")) {
    const service = slug === "vps-windows" ? "windows" : slug === "dedicated-server" ? "dedicated" : "linux";
    const location = (sp.region ?? "").trim().toLowerCase();
    redirect(`/categories/cloud?dich-vu=${service}${location ? `&vi-tri=${location === "sgp" ? "sgp" : location === "syd" ? "syd" : "ynm"}` : ""}#cau-hinh`);
  }
  const data = await loadCloudConfigureData(slug, sp.plan, sp.variant, sp.domain, sp.region);
  return <CloudConfigureView data={data} />;
}

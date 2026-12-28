import type { Metadata } from "next";
import { CloudConfigureView } from "@/storefront/components/pdp/cloud/CloudConfigureView";
import { loadCloudConfigureData } from "@/storefront/lib/cloud-configure-load";
import { CloudVnConfigureView } from "@/storefront/components/pdp/cloud/CloudVnConfigureView";
import { isCloudVnProductSlug, loadCloudVnConfigureData } from "@/storefront/lib/cloud-vn-configure-load";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  return {
    title: slug === "web-hosting" ? `Cấu hình Hosting | KEYON` : `Cấu hình máy chủ | KEYON`,
    robots: { index: false, follow: true },
    alternates: { canonical: `/products/${slug}` },
  };
}

export default async function CloudConfigurePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ plan?: string; variant?: string; domain?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  if (isCloudVnProductSlug(slug)) {
    return <CloudVnConfigureView data={await loadCloudVnConfigureData(slug, sp.plan, sp.variant)} />;
  }
  const data = await loadCloudConfigureData(slug, sp.plan, sp.variant, sp.domain);
  return <CloudConfigureView data={data} />;
}

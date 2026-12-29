import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { Suspense } from "react";
import { ShopView } from "@/storefront/components/shop/ShopView";
import { CloudCategoryView } from "@/storefront/components/shop/CloudCategoryView";
import { HostingCategoryView } from "@/storefront/components/shop/HostingCategoryView";
import { loadCloudBuyCatalog, type CloudBuyServiceId } from "@/storefront/lib/cloud-buy-catalog";
import { loadHostingCatalog } from "@/server/cloudops/hosting-catalog";
import { CATEGORY_LABELS } from "@/storefront/components/shop/shop-utils";
import type { ShopCategoryId } from "@/storefront/components/shop/types";
import {
  loadShopCatalog,
  resolveCategorySlug,
} from "@/storefront/lib/shop-catalog";
import { PRODUCT_CATEGORY_KEYS } from "@/storefront/lib/product-cms";
import { shopCategoryCopy } from "@/storefront/lib/shop-copy";
import {
  resolveWithGlobalFallback,
  toNextMetadata,
} from "@/server/seo/metadata";
import { loadSiteSettings } from "@/server/seo/settings";
import {
  buildBreadcrumbJsonLd,
  buildItemListJsonLd,
} from "@/server/seo/structured-data";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ q?: string; "dich-vu"?: string; "vi-tri"?: string }>;
};

export async function generateStaticParams() {
  return PRODUCT_CATEGORY_KEYS.filter((k) => k !== "other").map((slug) => ({
    slug,
  }));
}

export async function generateMetadata({
  params,
  searchParams,
}: Props): Promise<Metadata> {
  const { slug } = await params;
  const sp = await searchParams;
  const cat = resolveCategorySlug(slug);
  const settings = await loadSiteSettings();
  const q = (sp.q ?? "").trim();

  if (cat === "all") {
    return { title: "Danh mục sản phẩm" };
  }

  const label = CATEGORY_LABELS[cat];
  const path = `/categories/${cat}`;

  if (q) {
    const seo = resolveWithGlobalFallback(settings, {
      path,
      title: `Tìm “${q}” trong ${label} | KEYON`,
      description: `Kết quả tìm kiếm ${label} trên KEYON.`,
    });
    return toNextMetadata(seo, {
      robotsIndex: false,
      faviconUrl: settings.faviconUrl,
      appleTouchIconUrl: settings.appleTouchIconUrl,
    });
  }

  const seo = resolveWithGlobalFallback(settings, {
    path,
    title: `${label} chính hãng | KEYON`,
    description: shopCategoryCopy(cat).seoDescription,
  });
  return toNextMetadata(seo, {
    faviconUrl: settings.faviconUrl,
    appleTouchIconUrl: settings.appleTouchIconUrl,
  });
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const sp = await searchParams;
  const cat = resolveCategorySlug(slug);

  if (cat === "all") notFound();

  // Canonicalize legacy aliases (e.g. /categories/design → /categories/adobe)
  if (slug.toLowerCase() !== cat) {
    const q = (sp.q ?? "").trim();
    permanentRedirect(
      q ? `/categories/${cat}?q=${encodeURIComponent(q)}` : `/categories/${cat}`,
    );
  }

  const { products, categories } = await loadShopCatalog();
  const initialQuery = (sp.q ?? "").trim();
  const label = CATEGORY_LABELS[cat];
  const listed = products.filter((p) => p.categoryId === cat);
  const cloudServices = cat === "cloud" && !initialQuery ? await loadCloudBuyCatalog() : [];
  const requestedService = (sp["dich-vu"] ?? "").trim();
  const initialService: CloudBuyServiceId =
    requestedService === "windows" || requestedService === "dedicated" ? requestedService : "linux";
  const initialLocation = (sp["vi-tri"] ?? "").trim() || (initialService === "dedicated" ? "ynm" : "vn");
  const hostingCatalog = cat === "hosting" && !initialQuery ? await loadHostingCatalog() : [];
  const itemListLd =
    !initialQuery && listed.length
      ? buildItemListJsonLd({
          name: label,
          path: `/categories/${cat}`,
          items: listed.map((p) => ({
            name: p.productName,
            path: p.href,
          })),
        })
      : null;
  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: "Trang chủ", path: "/" },
    { name: "Sản phẩm", path: "/products" },
    { name: label, path: `/categories/${cat}` },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
      />
      {itemListLd ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListLd) }}
        />
      ) : null}
      {cat === "cloud" && !initialQuery ? (
        <CloudCategoryView services={cloudServices} initialService={initialService} initialLocation={initialLocation} />
      ) : cat === "hosting" && !initialQuery ? (
        <HostingCategoryView products={hostingCatalog} initialLocation={sp["vi-tri"]} />
      ) : (
        <Suspense fallback={null}>
          <ShopView
            products={products}
            categories={categories}
            initialCategory={cat as ShopCategoryId}
            initialQuery={initialQuery}
            heading={label}
            crumbCurrent={label}
          />
        </Suspense>
      )}
    </>
  );
}

import { CLOUDOPS_VN_PRODUCT_SLUGS } from "@/lib/cloudops-vn-public";

export const HOSTING_PRODUCT_SLUGS = { intl: "web-hosting", vn: "web-hosting-viet-nam" } as const;

/** Public product pages replaced by /categories/cloud and /categories/hosting. Configure URLs stay for checkout. */
export const RETIRED_CLOUD_PRODUCT_SLUGS = [
  "cloud-server",
  "vps-windows",
  "dedicated-server",
  CLOUDOPS_VN_PRODUCT_SLUGS.linux,
  CLOUDOPS_VN_PRODUCT_SLUGS.windows,
  HOSTING_PRODUCT_SLUGS.intl,
  HOSTING_PRODUCT_SLUGS.vn,
] as const;

export function isRetiredCloudProductSlug(slug: string) {
  return (RETIRED_CLOUD_PRODUCT_SLUGS as readonly string[]).includes(slug);
}

/** Vietnam-only duplicates stay out of catalog listings; the main product card opens the shared category page. */
export function isHiddenVietnamCloudSlug(slug: string) {
  return slug === CLOUDOPS_VN_PRODUCT_SLUGS.linux || slug === CLOUDOPS_VN_PRODUCT_SLUGS.windows || slug === HOSTING_PRODUCT_SLUGS.vn;
}

export function hostingLocationForSlug(slug: string): "vn" | "intl" {
  return slug === HOSTING_PRODUCT_SLUGS.vn ? "vn" : "intl";
}

export function hostingCategoryHref(location: "vn" | "intl" = "intl") {
  return `/categories/hosting?vi-tri=${location}#goi-hosting`;
}

export function cloudCategoryHrefForSlug(slug: string) {
  if (slug === HOSTING_PRODUCT_SLUGS.intl || slug === HOSTING_PRODUCT_SLUGS.vn) {
    return hostingCategoryHref(hostingLocationForSlug(slug));
  }
  if (slug === CLOUDOPS_VN_PRODUCT_SLUGS.linux) return "/categories/cloud?dich-vu=linux&vi-tri=vn#cau-hinh";
  if (slug === CLOUDOPS_VN_PRODUCT_SLUGS.windows) return "/categories/cloud?dich-vu=windows&vi-tri=vn#cau-hinh";
  if (slug === "vps-windows") return "/categories/cloud?dich-vu=windows#cau-hinh";
  if (slug === "dedicated-server") return "/categories/cloud?dich-vu=dedicated#cau-hinh";
  return "/categories/cloud?dich-vu=linux#cau-hinh";
}

export function storefrontProductHref(slug: string) {
  return isRetiredCloudProductSlug(slug) ? cloudCategoryHrefForSlug(slug) : `/products/${slug}`;
}

import { CLOUDOPS_VN_PRODUCT_SLUGS } from "@/lib/cloudops-vn-public";

/** Public product pages replaced by /categories/cloud. Configure URLs stay for checkout. */
export const RETIRED_CLOUD_PRODUCT_SLUGS = [
  "cloud-server",
  "vps-windows",
  "dedicated-server",
  CLOUDOPS_VN_PRODUCT_SLUGS.linux,
  CLOUDOPS_VN_PRODUCT_SLUGS.windows,
] as const;

export function isRetiredCloudProductSlug(slug: string) {
  return (RETIRED_CLOUD_PRODUCT_SLUGS as readonly string[]).includes(slug);
}

export function cloudCategoryHrefForSlug(slug: string) {
  if (slug === "vps-windows" || slug === CLOUDOPS_VN_PRODUCT_SLUGS.windows) {
    return "/categories/cloud?dich-vu=windows#cau-hinh";
  }
  if (slug === "dedicated-server") return "/categories/cloud?dich-vu=dedicated#cau-hinh";
  return "/categories/cloud?dich-vu=linux#cau-hinh";
}

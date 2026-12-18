import type { Metadata } from "next";
import { BusinessHubLanding } from "@/storefront/components/business/BusinessHubLanding";
import { buildMainPageMetadata } from "@/server/seo/metadata";
import { buildBreadcrumbJsonLd } from "@/server/seo/structured-data";
import { absoluteTitle } from "@/server/seo/title";

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  return {
    ...(await buildMainPageMetadata("/business")),
    title: absoluteTitle("Giải pháp bản quyền phần mềm cho doanh nghiệp | KEYON"),
    description:
      "Mua, quản lý và gia hạn bản quyền phần mềm cho doanh nghiệp. KEYON hỗ trợ báo giá, bàn giao license và tư vấn theo quy mô sử dụng.",
  };
}

export default function BusinessHubPage() {
  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: "Trang chủ", path: "/" },
    { name: "Doanh nghiệp", path: "/business" },
  ]);
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
      />
      <BusinessHubLanding />
    </>
  );
}

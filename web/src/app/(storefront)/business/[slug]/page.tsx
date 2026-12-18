import type { Metadata } from "next";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { IaLandingPage } from "@/storefront/components/marketing/IaLanding";
import { VolumeLicensingLanding } from "@/storefront/components/business/VolumeLicensingLanding";
import { SubscriptionsLanding } from "@/storefront/components/business/subscriptions/SubscriptionsLanding";
import { LicensingConsultingLanding } from "@/storefront/components/business/consulting/LicensingConsultingLanding";
import { ImplementationLanding } from "@/storefront/components/business/ImplementationLanding";
import { ContractsLanding } from "@/storefront/components/business/ContractsLanding";
import { BUSINESS_PAGES } from "@/storefront/nav/ia-pages";
import { buildMainPageMetadata } from "@/server/seo/metadata";
import { buildBreadcrumbJsonLd } from "@/server/seo/structured-data";
import { absoluteTitle } from "@/server/seo/title";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  return Object.keys(BUSINESS_PAGES).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const page = BUSINESS_PAGES[slug];
  if (!page) return buildMainPageMetadata("/business");
  if (slug === "volume-licensing") {
    return {
      ...(await buildMainPageMetadata(`/business/${slug}`)),
      title: absoluteTitle("Mua bản quyền phần mềm số lượng lớn | KEYON"),
      description:
        "Mua bản quyền phần mềm số lượng lớn cho doanh nghiệp. KEYON tư vấn license, báo giá theo quy mô, bàn giao và hỗ trợ kích hoạt.",
    };
  }
  if (slug === "subscriptions") {
    return {
      ...(await buildMainPageMetadata(`/business/${slug}`)),
      title: absoluteTitle("Subscription & Gia hạn bản quyền phần mềm | KEYON"),
      description:
        "Mua subscription phần mềm, theo dõi thời hạn và gia hạn bản quyền tại KEYON. Tư vấn sản phẩm, số lượng và thời hạn theo nhu cầu.",
    };
  }
  if (slug === "licensing-consulting") {
    return {
      ...(await buildMainPageMetadata(`/business/${slug}`)),
      title: absoluteTitle("Tư vấn bản quyền phần mềm cho doanh nghiệp | KEYON"),
      description:
        "KEYON tư vấn lựa chọn bản quyền phần mềm, Microsoft 365, Office, Windows và giải pháp bảo mật phù hợp với nhu cầu sử dụng.",
    };
  }
  if (slug === "implementation") {
    return {
      ...(await buildMainPageMetadata(`/business/${slug}`)),
      title: absoluteTitle("Hỗ trợ bàn giao license | KEYON"),
      description:
        "KEYON hỗ trợ bàn giao, kích hoạt và hướng dẫn sử dụng bản quyền sau khi mua — theo số lượng người dùng và loại license.",
    };
  }
  if (slug === "contracts") {
    return {
      ...(await buildMainPageMetadata(`/business/${slug}`)),
      title: absoluteTitle("Hợp đồng & Đơn hàng doanh nghiệp | KEYON"),
      description:
        "Theo dõi đơn hàng, license và yêu cầu báo giá doanh nghiệp trên KEYON. Hỗ trợ volume licensing, subscription, PO và gia hạn.",
    };
  }
  return {
    ...(await buildMainPageMetadata(`/business/${slug}`)),
    title: absoluteTitle(`${page.title} | KEYON`),
    description: page.subtitle,
  };
}

const BUSINESS_CRUMB_NAME: Record<string, string> = {
  "volume-licensing": "Mua bản quyền số lượng lớn",
  subscriptions: "Subscription & Gia hạn",
  contracts: "Hợp đồng & đơn hàng",
  "licensing-consulting": "Tư vấn bản quyền",
  implementation: "Hỗ trợ bàn giao license",
};

function withBusinessBreadcrumb(slug: string, crumbName: string, children: ReactNode) {
  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: "Trang chủ", path: "/" },
    { name: "Doanh nghiệp", path: "/business" },
    { name: crumbName, path: `/business/${slug}` },
  ]);
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
      />
      {children}
    </>
  );
}

export default async function BusinessPage({ params }: Props) {
  const { slug } = await params;
  const page = BUSINESS_PAGES[slug];
  if (!page) notFound();
  const crumbName = BUSINESS_CRUMB_NAME[slug] ?? page.title;

  if (slug === "volume-licensing") {
    return withBusinessBreadcrumb(slug, crumbName, <VolumeLicensingLanding />);
  }
  if (slug === "subscriptions") {
    return withBusinessBreadcrumb(slug, crumbName, <SubscriptionsLanding />);
  }
  if (slug === "licensing-consulting") {
    return withBusinessBreadcrumb(slug, crumbName, <LicensingConsultingLanding />);
  }
  if (slug === "implementation") {
    return withBusinessBreadcrumb(slug, crumbName, <ImplementationLanding />);
  }
  if (slug === "contracts") {
    return withBusinessBreadcrumb(slug, crumbName, <ContractsLanding />);
  }
  return withBusinessBreadcrumb(
    slug,
    crumbName,
    <IaLandingPage page={page} hubLabel="Doanh nghiệp" hubHref="/business" />,
  );
}

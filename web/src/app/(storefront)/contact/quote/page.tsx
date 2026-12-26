import type { Metadata } from "next";
import { bindQuoteSearchParams } from "@/lib/quote-variant";
import { defaultCmsContact, readJsonFile } from "@/server/cms/store";
import { loadQuoteCatalog } from "@/server/quote/interests";
import { buildMainPageMetadata } from "@/server/seo/metadata";
import { absoluteTitle } from "@/server/seo/title";
import { isQuotePublicTrackingEnabled } from "@/server/quote/tracking";
import { cloudOpsKnownRegionLabel } from "@/lib/cloudops-regions";
import {
  QuoteRequestLanding,
  type QuoteContactInfo,
} from "@/storefront/components/quote/QuoteRequestLanding";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return {
    ...(await buildMainPageMetadata("/contact/quote")),
    title: absoluteTitle("Yêu cầu báo giá bản quyền phần mềm | KEYON"),
    description:
      "Gửi yêu cầu để KEYON tư vấn và báo giá bản quyền phần mềm phù hợp với sản phẩm, số lượng người dùng và nhu cầu doanh nghiệp.",
  };
}

type Props = {
  searchParams: Promise<{
    estimatedUsers?: string;
    product?: string;
    variant?: string;
    intent?: string;
    requestType?: string;
    region?: string;
  }>;
};

function resolveRequestType(intent?: string, requestType?: string) {
  if (requestType?.trim()) return requestType.trim().toUpperCase();
  if (intent === "volume-quote") return "VOLUME_LICENSING";
  if (intent === "subscription-consult" || intent === "business") return "SUBSCRIPTION";
  if (intent === "licensing-consult") return "LICENSING_CONSULTING";
  if (intent === "implementation") return "IMPLEMENTATION";
  return "GENERAL";
}

function resolveSourcePath(intent?: string) {
  if (intent === "implementation") return "/business/implementation";
  return "/contact/quote";
}

export default async function ContactQuotePage({ searchParams }: Props) {
  const sp = await searchParams;
  const [catalog, cmsRaw, publicTrackingEnabled] = await Promise.all([
    loadQuoteCatalog(),
    readJsonFile("contact-page.json", defaultCmsContact),
    isQuotePublicTrackingEnabled(),
  ]);
  const products = catalog.map((p) => ({ slug: p.slug, name: p.name }));
  const bound = bindQuoteSearchParams({
    productSlug: sp.product,
    variantId: sp.variant,
    catalog,
  });
  const cms = { ...defaultCmsContact, ...cmsRaw };

  const contact: QuoteContactInfo = {
    hotlineValue: cms.hotlineValue?.trim() || undefined,
    hotlineHint: cms.hotlineHint?.trim() || undefined,
    emailValue: cms.emailValue?.trim() || undefined,
    hoursValue: cms.hoursValue?.trim() || undefined,
    mapAddress: cms.mapAddress?.trim() || undefined,
    privacyHref: cms.formPrivacyHref?.trim() || "/policy/privacy",
  };

  return (
    <QuoteRequestLanding
      products={products}
      contact={contact}
      initial={{
        estimatedUsers: sp.estimatedUsers,
        productSlug: bound.product?.slug,
        variantId: bound.variant?.id,
        boundProductName: bound.product?.name,
        boundVariantName: bound.variant?.name,
        boundVariantSku: bound.variant?.sku,
        variantIssue:
          bound.status === "invalid_variant" || bound.status === "variant_mismatch"
            ? bound.status
            : undefined,
        requestType: resolveRequestType(sp.intent, sp.requestType),
        sourcePath: resolveSourcePath(sp.intent),
        region: cloudOpsKnownRegionLabel(sp.region) ? sp.region?.trim() : undefined,
      }}
      publicTrackingEnabled={publicTrackingEnabled}
    />
  );
}

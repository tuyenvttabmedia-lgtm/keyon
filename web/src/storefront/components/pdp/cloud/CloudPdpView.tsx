"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo } from "react";
import {
  Check,
  Cloud,
  CreditCard,
  HardDrive,
  Headphones,
  Monitor,
  Server,
} from "lucide-react";
import { formatVnd } from "@/storefront/components/shop/shop-utils";
import { FaqAccordion } from "@/storefront/components/FaqAccordion";
import { StaticPageHtml } from "@/storefront/components/StaticPageHtml";
import { trackViewItem } from "@/storefront/lib/analytics";
import { hasHtmlContent } from "@/storefront/lib/pdp-info";
import {
  demoteSecurityCmsHeadings,
  extractSecurityHeadingSection,
  limitSecurityOverview,
  splitSecurityDescription,
} from "@/storefront/lib/security-pdp";
import {
  CLOUD_SERVICE_HREF,
  CLOUD_SERVICE_LABEL,
  buildCloudPlanCompare,
  cloudBandwidth,
  cloudCpu,
  cloudDetailWithoutPulledSections,
  cloudFallbackGuideHtml,
  cloudFeatureParts,
  cloudOs,
  cloudPlanName,
  cloudPlanScope,
  cloudPriceCycle,
  cloudRam,
  cloudStorage,
  cloudTermLabel,
  localizeCloudSpecRow,
  hostingCardSpecs,
  hostingPlanRank,
  isCloudNegative,
  isCloudSystemSpecLabel,
  parseCloudGuideSteps,
} from "@/storefront/lib/cloud-pdp";
import {
  BUSINESS_SUBSCRIPTIONS_HREF,
  BUSINESS_SUBSCRIPTIONS_LABEL,
  buildPdpQuoteHref,
  resolvePdpCta,
} from "@/storefront/lib/pdp-cta";
import type { PdpProductData, PdpVariantOption } from "@/storefront/components/pdp/types";
import {
  BADGE_CLASS,
  BODY_CLASS,
  BODY_MUTED_CLASS,
  BREADCRUMB_CLASS,
  CARD_META_CLASS,
  CARD_PRICE_CLASS,
  CARD_TITLE_CLASS,
  CTA_COMPACT_CLASS,
  CTA_LABEL_CLASS,
  FIELD_VALUE_CLASS,
  FORM_LABEL_CLASS,
  HERO_TITLE_CLASS,
  LINK_ACCENT_CLASS,
  PAGE_LEAD_CLASS,
  SECTION_LEAD_CLASS,
  SECTION_TITLE_CLASS,
  SUBSECTION_TITLE_CLASS,
  TAB_ACTIVE_CLASS,
  TAB_CLASS,
  TABLE_CELL_CLASS,
} from "@/storefront/typography";
import {
  ELEVATION_HAIRLINE,
  ELEVATION_STICKY_UP,
  HOVER_LIFT_CARD,
  TRANSITION_PANEL,
  TRANSITION_UI,
  Z_BANNER,
} from "@/storefront/effects";

function selectedPlanRows(data: PdpProductData, variant: PdpVariantOption) {
  const rows = variant.planSpecs
    .filter((row) => row.label.trim() && row.value.trim())
    .map((row) => localizeCloudSpecRow(row));
  const has = (test: RegExp) => rows.some((row) => test.test(row.label));
  if (variant.planFit?.trim() && !has(/phù hợp/i)) {
    rows.push({ label: "Phù hợp với", value: variant.planFit.trim() });
  }
  if (variant.slaPromise?.trim() && !has(/hỗ trợ|sla/i)) {
    rows.push({ label: "Hỗ trợ", value: variant.slaPromise.trim() });
  }
  if (!has(/hình thức nhận/i)) rows.push({ label: "Hình thức nhận", value: variant.receiveLabel });
  if (!has(/xử lý|provisioning|khởi tạo|giao/i)) rows.push({ label: "Xử lý đơn", value: variant.deliveryLabel });
  for (const row of data.specs) {
    const localized = localizeCloudSpecRow(row);
    const label = localized.label.toLowerCase();
    if (
      label === "thương hiệu" ||
      label === "hãng" ||
      label === "sản phẩm" ||
      label === "danh mục" ||
      label === "gói" ||
      isCloudSystemSpecLabel(row.label)
    ) {
      continue;
    }
    if (rows.some((item) => item.label.toLowerCase() === label)) continue;
    rows.push(localized);
  }
  return rows;
}

function planGroups(variants: PdpVariantOption[]) {
  const order: string[] = [];
  const map = new Map<string, PdpVariantOption[]>();
  for (const variant of variants) {
    const key = cloudPlanName(variant.name);
    const list = map.get(key);
    if (list) list.push(variant);
    else {
      map.set(key, [variant]);
      order.push(key);
    }
  }
  return order
    .slice()
    .sort((left, right) => hostingPlanRank(left) - hostingPlanRank(right))
    .map((key) => {
    const items = map.get(key)!;
    const monthly =
      items.find((item) => item.licenseTerm === "1_MONTH") ??
      items.slice().sort((a, b) => a.priceVnd - b.priceVnd)[0]!;
    return { key, monthly, items };
  });
}

function compareFact(
  compare: NonNullable<PdpProductData["cloudCompare"]>,
  slug: string,
  label: string,
) {
  const index = compare.columns.findIndex((column) => column.slug === slug);
  const row = compare.rows.find((item) => item.label === label);
  const value = index >= 0 ? row?.values[index] : null;
  return typeof value === "string" ? value : "";
}

function localizeCloudFeatureText(text: string) {
  return text
    .replace(/\bstorage\b/gi, "ổ cứng")
    .replace(/\bVirtual Machine\b/g, "Máy ảo")
    .replace(/\bvirtual machine\b/gi, "máy ảo")
    .replace(/\bSelf-managed\b/g, "Khách tự quản trị")
    .replace(/\bself-managed\b/gi, "khách tự quản trị");
}

function splitLead(text: string) {
  const trimmed = text.trim();
  const match = trimmed.match(/^(.+?[.!?])(?:\s+|$)([\s\S]*)$/);
  if (!match) return { tagline: trimmed, rest: "" };
  return { tagline: match[1]!.replace(/[.!?]+$/, ""), rest: match[2]!.trim() };
}

function specValue(variant: PdpVariantOption, test: RegExp) {
  return variant.planSpecs.find((row) => test.test(row.label.trim()))?.value.trim() || "";
}

function productIcon(slug: string) {
  if (slug.includes("windows")) return Monitor;
  if (slug.includes("dedicated")) return Server;
  return Cloud;
}

function SpecPair({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-2 border-b border-border/70 py-1.5">
      <dt className={FORM_LABEL_CLASS}>{label}</dt>
      <dd className={`text-right ${FIELD_VALUE_CLASS}`}>{value}</dd>
    </div>
  );
}

export function CloudPdpView({ data }: { data: PdpProductData }) {
  const variant = useMemo(
    () => data.variants.find((item) => item.id === data.initialVariantId) ?? data.variants[0]!,
    [data.variants, data.initialVariantId],
  );
  const cta = useMemo(
    () =>
      resolvePdpCta({
        canBuy: variant.canBuy,
        quoteRequired: variant.quoteRequired,
        fulfillmentStrategy: variant.fulfillmentStrategy,
        planLayout: true,
      }),
    [variant.canBuy, variant.quoteRequired, variant.fulfillmentStrategy],
  );
  const quoteHref = useMemo(
    () =>
      buildPdpQuoteHref({
        productSlug: data.slug,
        variantId: variant.id,
        intent: cta.primaryKind === "MANAGED_CONTACT" ? "subscription-consult" : null,
      }),
    [cta.primaryKind, data.slug, variant.id],
  );

  const planName = cloudPlanName(variant.name);
  const termLabel = cloudTermLabel(variant.licenseTerm);
  const os = cloudOs(variant.planSpecs);
  const cpuLabel =
    variant.planSpecs.find((row) => /^(vcpu|cpu)\b/i.test(row.label.trim()))?.label.trim() || "CPU";
  const planCompare = useMemo(
    () => buildCloudPlanCompare(data.variants, variant.id),
    [data.variants, variant.id],
  );
  const groups = useMemo(() => planGroups(data.variants), [data.variants]);

  const descriptionParts = useMemo(() => {
    const split = splitSecurityDescription(data.description);
    const overview = limitSecurityOverview(split.leadHtml);
    return {
      leadHtml: overview.previewHtml,
      detailHtml: `${overview.restHtml}${split.detailHtml}`,
    };
  }, [data.description]);
  const faqItems = data.faqs;
  const systemFromCms = useMemo(
    () => extractSecurityHeadingSection(data.description, /yêu cầu hệ thống/i),
    [data.description],
  );
  const systemRows = (() => {
    const filled = (rows: Array<{ label: string; value: string }>) =>
      rows.filter((row) => row.label.trim() && row.value.trim());
    const merged = filled(data.systemSpecs);
    for (const row of filled(data.specs.filter((item) => isCloudSystemSpecLabel(item.label)))) {
      if (!merged.some((item) => item.label.toLowerCase() === row.label.toLowerCase())) merged.push(row);
    }
    return merged;
  })();
  const specRows = selectedPlanRows(data, variant);
  const managed = cta.primaryKind === "MANAGED_CONTACT";
  const hosting = data.categoryId === "hosting";
  const guideFromDescription = hasHtmlContent(data.usageGuideHtml)
    ? ""
    : extractSecurityHeadingSection(data.description, /hướng dẫn|quy trình đăng ký|quy trình triển khai/i);
  const guideSource = hasHtmlContent(data.usageGuideHtml)
    ? data.usageGuideHtml
    : guideFromDescription ||
      (hosting
        ? `<h3>Chọn gói</h3><p>Chọn gói ${data.name} theo website, email và dung lượng.</p><h3>Cấu hình</h3><p>Nhập tên miền của website trước khi thanh toán.</p><h3>Thanh toán</h3><p>Thanh toán đơn trên KEYON. Giá hiển thị là giá bán của gói đã chọn.</p><h3>KEYON xử lý đơn</h3><p>KEYON tiếp nhận và khởi tạo dịch vụ sau khi thanh toán được xác nhận.</p>`
        : cloudFallbackGuideHtml(data.name, managed));
  const guideSteps = useMemo(() => parseCloudGuideSteps(guideSource), [guideSource]);
  const detailHtml = cloudDetailWithoutPulledSections(descriptionParts.detailHtml);
  const buyBlurb =
    data.shortDescription?.trim() ||
    variant.planSummary?.trim() ||
    (hosting
      ? `${data.name}. Chọn gói theo website, email và thời hạn trước khi đăng ký.`
      : `${data.name}. Chọn gói theo CPU, RAM, ổ cứng và thời hạn trước khi đăng ký.`);
  const lead = splitLead(buyBlurb);
  const related = data.related.filter((item) => item.categoryId === data.categoryId).slice(0, 3);
  const categoryHref = `/categories/${data.categoryId}`;
  const visibleFeatures = data.features
    .map(cloudFeatureParts)
    .filter((item) => item.title)
    .map((item) => ({
      title: localizeCloudFeatureText(item.title),
      desc: localizeCloudFeatureText(item.desc),
    }));
  const heroPoints = visibleFeatures.slice(0, 4);
  const fromPrice = groups.reduce((min, group) => Math.min(min, group.monthly.priceVnd), groups[0]?.monthly.priceVnd ?? variant.priceVnd);
  const productTabs = data.cloudCompare?.columns ?? [
    { slug: data.slug, name: data.name, featured: true, href: `/products/${data.slug}`, features: [] },
  ];
  const adminFact = specValue(variant, /quản trị/i);
  const infraFact = specValue(variant, /hạ tầng/i) || specValue(variant, /loại dịch vụ/i);
  const supportFact = variant.slaPromise?.trim() || "Trong phạm vi gói";
  const provisioningFact =
    specValue(variant, /provisioning|khởi tạo/i) || variant.deliveryLabel;
  const stepCards = (
    guideSteps.length
      ? guideSteps.map((step, index) => ({
          n: String(index + 1).padStart(2, "0"),
          title: step.title,
          body: step.bodyHtml.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(),
        }))
      : [
          { n: "01", title: "Chọn gói", body: hosting ? "Chọn gói theo website, email và dung lượng." : "Chọn gói theo CPU, RAM và ổ cứng." },
          { n: "02", title: "Cấu hình", body: hosting ? "Nhập tên miền của website." : "Chọn thời hạn, khu vực đặt máy và hệ điều hành." },
          { n: "03", title: "Thanh toán", body: managed ? "Gửi yêu cầu tư vấn theo gói đã chọn." : "Thanh toán đơn trên KEYON." },
          { n: "04", title: hosting ? "Bàn giao" : "Nhận máy", body: hosting ? "Thông tin dịch vụ gửi sau khi đơn được xử lý." : "Thông tin truy cập hiện sau khi máy đã sẵn sàng. Khách tự quản trị máy." },
        ]
  );

  useEffect(() => {
    trackViewItem({
      value: variant.priceVnd,
      items: [
        {
          item_id: variant.id,
          item_name: data.name,
          item_brand: data.brandName,
          item_category: data.categoryLabel,
          item_variant: variant.name,
          price: variant.priceVnd,
          quantity: 1,
        },
      ],
    });
  }, [data.brandName, data.categoryLabel, data.name, variant.id, variant.name, variant.priceVnd]);

  return (
    <div
      className="bg-white pb-28 lg:pb-0"
      data-pdp-template="cloud"
      data-pdp-mode={data.pdpMode}
      data-pdp-cta={cta.primaryKind}
    >
      <section className="bg-navy text-white">
        <div className="home-container">
          <nav aria-label="Breadcrumb" className={`flex flex-wrap items-center gap-2 py-3 ${BREADCRUMB_CLASS} !text-white/70`}>
            <Link href="/" className="hover:text-white">Trang chủ</Link>
            <span aria-hidden>/</span>
            <Link href="/products" className="hover:text-white">Sản phẩm</Link>
            <span aria-hidden>/</span>
            <Link href={categoryHref} className="hover:text-white">{data.categoryLabel}</Link>
            <span aria-hidden>/</span>
            <span className="font-semibold text-white">{data.name}</span>
          </nav>

          {productTabs.length > 1 ? (
            <div className="mb-4 flex flex-wrap gap-2">
              {productTabs.map((tab) => {
                const Icon = productIcon(tab.slug);
                return (
                  <Link
                    key={tab.slug}
                    href={tab.href}
                    aria-current={tab.featured ? "page" : undefined}
                    className={`inline-flex h-10 items-center gap-1.5 rounded-xl px-3 ${
                      tab.featured ? `${TAB_ACTIVE_CLASS} bg-accent !text-white` : `${TAB_CLASS} border border-white/20 text-white hover:bg-white/10`
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden />
                    {tab.name}
                  </Link>
                );
              })}
            </div>
          ) : null}

          <div className="max-w-3xl pb-8">
            <p className={`inline-flex w-fit rounded-full bg-accent/20 px-3 py-1 ${BADGE_CLASS} text-accent`}>
              {data.categoryLabel}
            </p>
            <h1 className={`mt-3 ${HERO_TITLE_CLASS} !text-white`}>{data.name}</h1>
            {lead.tagline ? (
              <p className={`mt-2 ${PAGE_LEAD_CLASS} !text-accent`}>{lead.tagline}</p>
            ) : null}
            {lead.rest ? (
              <p className={`mt-2 ${SECTION_LEAD_CLASS} !text-white/75`}>{lead.rest}</p>
            ) : null}
            {heroPoints.length ? (
              <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                {heroPoints.map((item) => (
                  <li key={item.title} className="flex items-center gap-2.5">
                    <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent text-white">
                      <Check className="h-3 w-3" aria-hidden />
                    </span>
                    <span className={`${BODY_CLASS} !text-white/90`}>{item.title}</span>
                  </li>
                ))}
              </ul>
            ) : null}
            <p className={`mt-4 ${CARD_PRICE_CLASS} !text-white`}>
              Từ {formatVnd(fromPrice)}
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <a
                href="#goi"
                className={`inline-flex h-11 items-center justify-center rounded-xl bg-accent px-5 ${CTA_LABEL_CLASS} text-white ${TRANSITION_UI}`}
              >
                Chọn gói
              </a>
              <a
                href="#ha-tang"
                className={`inline-flex h-11 items-center justify-center rounded-xl border border-white/30 px-5 ${CTA_LABEL_CLASS} text-white ${TRANSITION_UI} hover:bg-white/10`}
              >
                Xem hạ tầng
              </a>
            </div>
          </div>
        </div>
      </section>

      <section className="border-b border-border bg-surface" aria-label="Thông tin dịch vụ">
        <div className="home-container grid sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: Cloud,
              title: "Cấu hình theo gói",
              body: hosting ? "Website, email và dung lượng ghi trên từng gói." : "CPU, RAM và ổ cứng ghi trên từng gói.",
            },
            {
              icon: HardDrive,
              title: hosting ? "Tên miền" : os || "Hệ điều hành",
              body: hosting ? "Nhập tên miền khi cấu hình gói." : adminFact ? `Quản trị: ${adminFact}` : "Khách tự quản trị máy.",
            },
            {
              icon: CreditCard,
              title: managed ? "Tư vấn trước khi nhận" : "Thanh toán từng đơn",
              body: managed ? "Trang này không tự động trừ tiền." : "Mỗi lần đăng ký là một giao dịch riêng.",
            },
            { icon: Headphones, title: hosting ? "Bàn giao" : "Nhận máy", body: provisioningFact },
          ].map((item, index) => (
            <div
              key={item.title}
              className={`flex items-center gap-3 py-4 lg:px-4 ${index < 3 ? "lg:border-r lg:border-border" : ""}`}
            >
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-accent">
                <item.icon className="h-5 w-5" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className={CARD_TITLE_CLASS}>{item.title}</p>
                <p className={`mt-0.5 ${CARD_META_CLASS}`}>{item.body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="home-container py-8 md:py-10">
        {groups.length ? (
          <section id="goi" className="scroll-mt-28">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className={SECTION_TITLE_CLASS}>Các gói {data.name}</h2>
                <p className={`mt-2 max-w-3xl ${SECTION_LEAD_CLASS}`}>
                  {hosting
                    ? "Chọn gói theo website, email và dung lượng. Tên miền nhập ở bước tiếp theo."
                    : "Chọn gói theo CPU, RAM và ổ cứng. Thời hạn, khu vực và hệ điều hành chọn ở bước tiếp theo."}
                </p>
              </div>
              {planCompare ? (
                <a href="#so-sanh" className={LINK_ACCENT_CLASS}>
                  Xem bảng so sánh →
                </a>
              ) : null}
            </div>
            <div className={`mt-5 grid gap-3 ${groups.length === 1 ? "max-w-xl" : hosting ? "sm:grid-cols-2 xl:grid-cols-3" : "sm:grid-cols-2 xl:grid-cols-4"}`}>
              {groups.map((group) => {
                const shown = group.monthly;
                const rows = (
                  hosting
                    ? hostingCardSpecs(shown.planSpecs)
                    : [
                        { label: cpuLabel, value: cloudCpu(shown.planSpecs) },
                        { label: "RAM", value: cloudRam(shown.planSpecs) },
                        { label: "Ổ cứng", value: cloudStorage(shown.planSpecs) },
                        { label: "Băng thông", value: cloudBandwidth(shown.planSpecs) },
                      ]
                ).filter((row) => row.value);
                return (
                  <Link
                    key={group.key}
                    id={`goi-${shown.id}`}
                    href={`/products/${data.slug}/configure?plan=${encodeURIComponent(group.key)}`}
                    className={`flex flex-col rounded-2xl border border-border bg-white p-4 text-left ${ELEVATION_HAIRLINE} ${TRANSITION_PANEL} ${HOVER_LIFT_CARD}`}
                  >
                    <span className={SUBSECTION_TITLE_CLASS}>{group.key}</span>
                    {shown.planFit ? (
                      <span className={`mt-1 ${BODY_MUTED_CLASS}`}>{shown.planFit}</span>
                    ) : null}
                    <span className="mt-3 block">
                      {rows.map((row) => (
                        <span key={row.label} className="flex items-start justify-between gap-2 border-b border-border/70 py-1.5">
                          <span className={`shrink-0 ${FORM_LABEL_CLASS}`}>{row.label}</span>
                          <span className={`min-w-0 text-right ${FIELD_VALUE_CLASS}`}>{row.value}</span>
                        </span>
                      ))}
                    </span>
                    <span className={`mt-auto pt-3 ${CARD_PRICE_CLASS}`}>
                      {formatVnd(shown.priceVnd)}
                      <span className={`ml-1 ${CARD_META_CLASS}`}>
                        {cloudPriceCycle(shown.licenseTerm) || cloudTermLabel(shown.licenseTerm)}
                      </span>
                    </span>
                    <span className={`mt-3 inline-flex h-10 items-center justify-center rounded-xl bg-accent text-white ${CTA_COMPACT_CLASS}`}>
                      Cấu hình {group.key}
                    </span>
                  </Link>
                );
              })}
            </div>
            {cta.showSubscriptionsLink ? (
              <p className={`mt-4 ${BODY_MUTED_CLASS}`}>
                {data.name} được tiếp nhận theo hình thức tư vấn. Trang này không tạo đơn thanh toán tự phục vụ.{" "}
                <Link href={BUSINESS_SUBSCRIPTIONS_HREF} className={LINK_ACCENT_CLASS}>
                  {BUSINESS_SUBSCRIPTIONS_LABEL}
                </Link>
              </p>
            ) : null}
          </section>
        ) : null}

        {planCompare ? (
          <section id="so-sanh" className="mt-10 scroll-mt-28">
            <h2 className={SECTION_TITLE_CLASS}>So sánh gói {data.name}</h2>
            <p className={`mt-2 ${SECTION_LEAD_CLASS}`}>
              {hosting
                ? "Giá, website, email và thông tin dịch vụ theo đúng gói đã chọn."
                : "Giá, CPU, RAM, ổ cứng, băng thông và thông tin dịch vụ theo đúng cấu hình của từng gói."}
            </p>
            <CompareTable compare={planCompare} priceLabels={["Giá"]} />
          </section>
        ) : (
          <div id="so-sanh" />
        )}

        {specRows.length ? (
          <section id="pham-vi" className="mt-10 scroll-mt-28">
            <h2 className={SECTION_TITLE_CLASS}>
              Phạm vi {planName}
              {termLabel ? ` · ${termLabel}` : ""}
            </h2>
            <div className="mt-5 overflow-hidden rounded-2xl border border-border">
              <table className="w-full border-collapse">
                <tbody>
                  {specRows.map((row, index) => (
                    <tr key={row.label} className={index % 2 === 0 ? "bg-white" : "bg-surface"}>
                      <th className={`w-[38%] px-4 py-3 text-left ${TABLE_CELL_CLASS} font-semibold`}>{row.label}</th>
                      <td className={`px-4 py-3 ${TABLE_CELL_CLASS}`}>{row.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}

        {data.cloudCompare ? (
          <section id="dong-san-pham" className="mt-10 scroll-mt-28">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className={SECTION_TITLE_CLASS}>So sánh các dòng {data.categoryLabel}</h2>
                <p className={`mt-2 max-w-3xl ${SECTION_LEAD_CLASS}`}>
                  Cấu hình và giá lấy từ gói thấp nhất đang bán của từng sản phẩm.
                </p>
              </div>
              <Link href={categoryHref} className={LINK_ACCENT_CLASS}>
                Xem tất cả {data.categoryLabel} →
              </Link>
            </div>
            <div className="mt-5 grid gap-3 md:grid-cols-3">
              {data.cloudCompare.columns.map((column) => (
                <article
                  key={column.slug}
                  className={`flex flex-col rounded-2xl border p-4 ${
                    column.featured ? "border-accent bg-accent-soft" : `border-border bg-white ${ELEVATION_HAIRLINE}`
                  }`}
                >
                  <h3 className={SUBSECTION_TITLE_CLASS}>{column.name}</h3>
                  {column.featured ? <p className={`mt-1 ${BADGE_CLASS} text-accent`}>Đang xem</p> : null}
                  <dl className="mt-3">
                    {["CPU", "RAM", "Ổ cứng", "Băng thông"].map((label) => {
                      const value = compareFact(data.cloudCompare!, column.slug, label);
                      if (!value) return null;
                      return <SpecPair key={label} label={label} value={value} />;
                    })}
                  </dl>
                  <p className={`mt-4 ${CARD_PRICE_CLASS}`}>{compareFact(data.cloudCompare!, column.slug, "Giá từ")}</p>
                  <Link
                    href={column.href}
                    className={`mt-3 inline-flex h-10 items-center justify-center rounded-xl ${
                      column.featured ? "bg-accent text-white" : "bg-accent-soft text-accent"
                    } ${CTA_COMPACT_CLASS}`}
                  >
                    {column.featured ? "Đang xem sản phẩm này" : `Xem ${column.name}`}
                  </Link>
                </article>
              ))}
            </div>
          </section>
        ) : null}

        <section id="ha-tang" className="mt-10 grid scroll-mt-28 gap-8 border-t border-border pt-8 lg:grid-cols-2">
          <div>
            <h2 className={SECTION_TITLE_CLASS}>Những gì gói này cung cấp</h2>
            <ul className="mt-5 grid gap-4">
              {(visibleFeatures.length ? visibleFeatures.slice(0, 4) : heroPoints).map((feature) => (
                <li key={feature.title} className="flex items-start gap-3">
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                    <Check className="h-4 w-4" aria-hidden />
                  </span>
                  <span>
                    <p className={CARD_TITLE_CLASS}>{feature.title}</p>
                    {feature.desc ? <p className={`mt-1 ${BODY_MUTED_CLASS}`}>{feature.desc}</p> : null}
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className={SECTION_TITLE_CLASS}>{hosting ? "Mô hình nhận dịch vụ" : "Mô hình nhận máy"}</h2>
            <p className={`mt-2 ${SECTION_LEAD_CLASS}`}>
              {hosting
                ? "Đơn đi từ thanh toán trên KEYON đến lúc KEYON xử lý và bàn giao dịch vụ."
                : "Đơn đi từ thanh toán trên KEYON đến lúc KEYON xử lý và gửi thông tin truy cập."}
            </p>
            <ol className="mt-5 grid gap-2 sm:grid-cols-3">
              {[
                { title: "Đặt hàng", body: "Chọn gói và thời hạn" },
                { title: "Thanh toán", body: managed ? "Theo tư vấn" : "Thanh toán trên KEYON" },
                { title: "KEYON xử lý", body: "Sau khi đơn được xác nhận" },
              ].map((step) => (
                <li key={step.title} className={`rounded-xl border border-border bg-surface px-3 py-3 text-center ${ELEVATION_HAIRLINE}`}>
                  <p className={CARD_TITLE_CLASS}>{step.title}</p>
                  <p className={`mt-1 ${CARD_META_CLASS}`}>{step.body}</p>
                </li>
              ))}
            </ol>
            <ul className="mt-3 grid gap-2 sm:grid-cols-3">
              {[
                { title: data.name, body: hosting ? variant.planSpecs.slice(0, 2).map((row) => row.value).filter(Boolean).join(" · ") || planName : cloudPlanScope(variant.planSpecs) || planName },
                { title: hosting ? "Bàn giao" : "Thông tin truy cập", body: variant.receiveLabel },
                { title: hosting ? "Tên miền" : "Quản trị", body: hosting ? "Nhập khi đặt hàng" : adminFact || "Khách tự quản trị" },
              ].map((item) => (
                <li key={item.title} className="rounded-xl border border-accent/30 bg-accent-soft px-3 py-3 text-center">
                  <p className={CARD_TITLE_CLASS}>{item.title}</p>
                  <p className={`mt-1 ${CARD_META_CLASS}`}>{item.body}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>

      <section className="bg-navy text-white" aria-label="Thông số gói đang chọn">
        <div className="home-container grid gap-4 py-6 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: hosting ? "Dịch vụ" : "Hạ tầng", value: infraFact || data.name },
            { label: hosting ? "Tên miền" : "Quản trị", value: hosting ? "Nhập khi đặt hàng" : adminFact || "Khách tự quản trị" },
            { label: "Hỗ trợ", value: supportFact },
            { label: hosting ? "Bàn giao" : "Nhận máy", value: provisioningFact },
          ].map((item) => (
            <div key={item.label} className="border-white/15 px-1 lg:border-r lg:px-4 lg:last:border-r-0">
              <p className={`${CARD_META_CLASS} !text-white/60`}>{item.label}</p>
              <p className={`mt-1 text-balance ${CARD_TITLE_CLASS} !text-white`}>{item.value}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="home-container py-8 md:py-10">
        {descriptionParts.leadHtml || detailHtml ? (
          <section id="mo-ta" className="scroll-mt-28">
            <h2 className={SECTION_TITLE_CLASS}>Mô tả chi tiết</h2>
            {descriptionParts.leadHtml ? (
              <div className="mt-4">
                <StaticPageHtml
                  body={demoteSecurityCmsHeadings(descriptionParts.leadHtml)}
                  className="security-pdp-prose blog-prose pdp-prose max-w-none"
                />
              </div>
            ) : null}
            {detailHtml ? (
              <div className="mt-4">
                <StaticPageHtml
                  body={demoteSecurityCmsHeadings(detailHtml)}
                  className="security-pdp-prose blog-prose pdp-prose max-w-none"
                />
              </div>
            ) : null}
          </section>
        ) : null}

        {systemRows.length || systemFromCms ? (
          <section id="yeu-cau" className="mt-10 scroll-mt-28">
            <h2 className={SECTION_TITLE_CLASS}>Yêu cầu hệ thống</h2>
            {systemRows.length ? (
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {systemRows.map((row) => (
                  <li key={row.label} className="rounded-2xl border border-border bg-surface px-4 py-3">
                    <p className={CARD_TITLE_CLASS}>{row.label}</p>
                    <p className={`mt-1 ${BODY_MUTED_CLASS}`}>{row.value}</p>
                  </li>
                ))}
              </ul>
            ) : null}
            {systemFromCms ? (
              <div className="mt-4">
                <StaticPageHtml body={systemFromCms} className="security-pdp-prose blog-prose pdp-prose max-w-none" />
              </div>
            ) : null}
          </section>
        ) : null}

        <section id="kich-hoat" className="mt-10 scroll-mt-28">
          <h2 className={SECTION_TITLE_CLASS}>Quy trình triển khai</h2>
          <ol className={`mt-5 grid gap-3 sm:grid-cols-2 ${stepCards.length > 4 ? "xl:grid-cols-3" : "xl:grid-cols-4"}`}>
            {stepCards.map((step) => (
              <li key={step.n} className={`rounded-2xl border border-border bg-white p-4 ${ELEVATION_HAIRLINE}`}>
                <p className={`${BADGE_CLASS} text-accent`}>{step.n}</p>
                <p className={`mt-1 ${CARD_TITLE_CLASS}`}>{step.title}</p>
                <p className={`mt-1 ${BODY_MUTED_CLASS}`}>{step.body}</p>
              </li>
            ))}
          </ol>
        </section>

        {faqItems.length ? (
          <section id="faq" className="mt-10 scroll-mt-28">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h2 className={SECTION_TITLE_CLASS}>Câu hỏi thường gặp</h2>
              <Link href="/faq" className={LINK_ACCENT_CLASS}>
                Xem tất cả FAQ →
              </Link>
            </div>
            <div className="mt-5 grid items-start gap-4 lg:grid-cols-2 lg:gap-5">
              <FaqAccordion items={faqItems.slice(0, Math.ceil(faqItems.length / 2))} />
              {faqItems.length > 1 ? (
                <FaqAccordion items={faqItems.slice(Math.ceil(faqItems.length / 2))} />
              ) : null}
            </div>
          </section>
        ) : null}

        {related.length ? (
          <section className="mt-10">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h2 className={SECTION_TITLE_CLASS}>Sản phẩm liên quan</h2>
              <Link href={categoryHref} className={LINK_ACCENT_CLASS}>
                Xem tất cả {data.categoryLabel} →
              </Link>
            </div>
            <div className={`mt-5 grid gap-3 ${related.length > 2 ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
              {related.map((item) => (
                <Link
                  key={item.id}
                  href={item.href}
                  className={`flex items-center gap-3 rounded-2xl border border-border bg-white p-3 ${ELEVATION_HAIRLINE} ${TRANSITION_PANEL} ${HOVER_LIFT_CARD}`}
                >
                  <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-surface">
                    {item.imageUrl ? (
                      <Image src={item.imageUrl} alt="" fill className="object-contain p-1" sizes="56px" />
                    ) : (
                      <Server className="m-3 h-8 w-8 text-accent" aria-hidden />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={`block ${CARD_TITLE_CLASS}`}>{item.productName}</span>
                    <span className={`mt-0.5 block truncate ${CARD_META_CLASS}`}>{item.packageName}</span>
                    <span className={`mt-1 block ${CARD_PRICE_CLASS}`}>{formatVnd(item.priceVnd)}</span>
                  </span>
                </Link>
              ))}
            </div>
          </section>
        ) : null}
      </div>

      <section className="bg-navy text-white">
        <div className="home-container flex flex-col gap-4 py-8 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className={`${SUBSECTION_TITLE_CLASS} !text-white`}>Cần chọn gói {data.categoryLabel} phù hợp?</h2>
            <p className={`mt-2 ${BODY_CLASS} !text-white/80`}>
              {hosting
                ? "KEYON hỗ trợ đối chiếu gói Hosting và tên miền trước khi bạn đăng ký. "
                : "KEYON hỗ trợ đối chiếu CPU, RAM, ổ cứng và thời hạn trước khi bạn đăng ký. "}
              <Link href={CLOUD_SERVICE_HREF} className="underline">
                {CLOUD_SERVICE_LABEL}
              </Link>
            </p>
          </div>
          <Link
            href={quoteHref}
            className={`inline-flex h-12 items-center justify-center rounded-xl bg-white px-5 ${CTA_LABEL_CLASS} text-navy`}
          >
            Liên hệ tư vấn
          </Link>
        </div>
      </section>

      <div
        className={`fixed inset-x-0 bottom-0 lg:hidden ${Z_BANNER} border-t border-border bg-white/95 ${ELEVATION_STICKY_UP} pb-[max(0.75rem,env(safe-area-inset-bottom))]`}
        data-pdp-sticky-cta={cta.stickyKind}
      >
        <div className="home-container flex items-center gap-3 py-2.5">
          <div className="min-w-0 flex-1">
            <p className={`truncate ${CARD_TITLE_CLASS}`}>{data.name}</p>
            <p className={`truncate ${CARD_META_CLASS}`}>Từ {formatVnd(fromPrice)}</p>
          </div>
          <a
            href="#goi"
            className={`inline-flex h-11 shrink-0 items-center justify-center rounded-xl bg-accent px-4 ${CTA_LABEL_CLASS} text-white`}
          >
            Chọn gói
          </a>
        </div>
      </div>
    </div>
  );
}

function CompareTable({
  compare,
  priceLabels,
}: {
  compare: NonNullable<ReturnType<typeof buildCloudPlanCompare>>;
  priceLabels: string[];
}) {
  return (
    <div className={`mt-5 min-w-0 overflow-hidden rounded-2xl border border-accent/30 bg-white ${ELEVATION_HAIRLINE}`}>
      <div className="overflow-x-auto">
        <table className="min-w-[720px] w-full border-collapse">
          <thead>
            <tr className="bg-navy text-white">
              <th className={`px-4 py-3.5 text-left ${TABLE_CELL_CLASS} font-semibold !text-white`}>Hạng mục</th>
              {compare.columns.map((column) => (
                <th
                  key={column.slug}
                  className={`px-4 py-3.5 text-center ${TABLE_CELL_CLASS} font-semibold ${column.featured ? "bg-accent !text-white" : "!text-white"}`}
                >
                  <a href={column.href} className="hover:underline">{column.name}</a>
                  {column.featured ? <span className={`mt-1 block ${BADGE_CLASS} text-white`}>Đang xem</span> : null}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {compare.rows.map((row, rowIndex) => (
              <tr key={row.label} className={rowIndex % 2 === 0 ? "bg-white" : "bg-surface"}>
                <th className={`px-4 py-3.5 text-left ${TABLE_CELL_CLASS} font-semibold`}>{row.label}</th>
                {row.values.map((value, index) => {
                  const featured = Boolean(compare.columns[index]?.featured);
                  const text = value === true ? "Có" : value === false ? "Không" : value || "—";
                  return (
                    <td
                      key={`${row.label}-${compare.columns[index]?.slug ?? index}`}
                      className={`px-4 py-3.5 text-center ${priceLabels.includes(row.label) ? CARD_PRICE_CLASS : TABLE_CELL_CLASS} ${featured ? "bg-accent-soft font-semibold text-navy" : ""}`}
                    >
                      {text === "Có" ? (
                        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-accent text-white">
                          <Check className="h-3.5 w-3.5" aria-label="Có" />
                        </span>
                      ) : isCloudNegative(String(text)) || text === "—" ? (
                        <span className="text-muted">{text}</span>
                      ) : (
                        text
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

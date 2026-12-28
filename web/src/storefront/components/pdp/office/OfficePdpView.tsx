"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  CreditCard,
  Headphones,
  PackageCheck,
  ShieldCheck,
} from "lucide-react";
import { ShopProductCard } from "@/storefront/components/shop/ShopProductCard";
import { formatVnd } from "@/storefront/components/shop/shop-utils";
import { FaqAccordion } from "@/storefront/components/FaqAccordion";
import { StaticPageHtml } from "@/storefront/components/StaticPageHtml";
import { trackViewItem } from "@/storefront/lib/analytics";
import { resolveLicensePresentation } from "@/storefront/lib/license-catalog";
import { hasHtmlContent } from "@/storefront/lib/pdp-info";
import { receiveEmailLabel, receiveHandoffTitle } from "@/storefront/lib/customer-labels";
import {
  demoteSecurityCmsHeadings,
  extractSecurityHeadingSection,
  isSecurityAffirmative,
  limitSecurityOverview,
  parseSecurityGuideSteps,
  splitSecurityDescription,
} from "@/storefront/lib/security-pdp";
import {
  isOfficePurchaseGuideTitle,
  isOfficeSystemSpecLabel,
  officeDetailHtml,
  officeDetailWithoutPulledSections,
  officeFallbackGuideHtml,
  officeLicenseForm,
  officePlainTextLength,
  officeSeatLabel,
} from "@/storefront/lib/office-pdp";
import {
  BUSINESS_SUBSCRIPTIONS_HREF,
  BUSINESS_SUBSCRIPTIONS_LABEL,
  buildPdpQuoteHref,
  resolvePdpCta,
} from "@/storefront/lib/pdp-cta";
import {
  INSTANT_OUT_OF_STOCK_MESSAGE,
  instantCheckoutBlocked,
} from "@/storefront/lib/instant-stock";
import type { PdpProductData, PdpVariantOption } from "@/storefront/components/pdp/types";
import {
  BADGE_CLASS,
  BODY_CLASS,
  BODY_MUTED_CLASS,
  BREADCRUMB_CLASS,
  BREADCRUMB_CURRENT_CLASS,
  CARD_META_CLASS,
  CARD_PRICE_CLASS,
  CARD_TITLE_CLASS,
  COMPARE_PRICE_CLASS,
  CTA_LABEL_CLASS,
  FIELD_VALUE_NUM_CLASS,
  FORM_ERROR_CLASS,
  FORM_LABEL_CLASS,
  INPUT_TEXT_CLASS,
  LINK_ACCENT_CLASS,
  NAV_ITEM_ACTIVE_CLASS,
  NAV_ITEM_CLASS,
  PDP_PRICE_CLASS,
  PDP_TITLE_CLASS,
  SECTION_LEAD_CLASS,
  SUBSECTION_TITLE_CLASS,
  TABLE_CELL_CLASS,
} from "@/storefront/typography";
import {
  ELEVATION_CTA_HOVER,
  ELEVATION_HAIRLINE,
  ELEVATION_STICKY_UP,
  TRANSITION_UI,
  Z_BANNER,
  Z_STICKY,
} from "@/storefront/effects";

type LicensePresentation = ReturnType<typeof resolveLicensePresentation>;

function licenseRows(
  data: PdpProductData,
  variant: PdpVariantOption,
  license: LicensePresentation,
): Array<{ label: string; value: string }> {
  const rows: Array<{ label: string; value: string }> = [];
  if (license.channelLabel) rows.push({ label: "Loại bản quyền", value: license.channelLabel });
  if (license.termLabel) rows.push({ label: "Thời hạn", value: license.termLabel });
  if (license.seats) rows.push({ label: officeSeatLabel(license.seats), value: license.seats });
  const platformSpec = data.specs.find((row) => /^nền tảng$/i.test(row.label.trim()))?.value.trim();
  if (platformSpec) rows.push({ label: "Nền tảng", value: platformSpec });
  else if (license.platformLabels.length) {
    rows.push({ label: "Nền tảng", value: license.platformLabels.join(", ") });
  }
  if (license.languageLabel) rows.push({ label: "Ngôn ngữ", value: license.languageLabel });
  if (license.activationLabel) rows.push({ label: "Kích hoạt", value: license.activationLabel });
  rows.push({ label: "Hình thức nhận", value: variant.receiveLabel });
  if (license.regionLabel) rows.push({ label: "Khu vực", value: license.regionLabel });
  for (const row of data.specs) {
    const label = row.label.toLowerCase();
    if (
      label === "thương hiệu" ||
      label === "hãng" ||
      label === "sản phẩm" ||
      label === "danh mục" ||
      label === "nhà phát hành" ||
      label === "loại" ||
      label === "hệ điều hành" ||
      label === "nền tảng" ||
      label === "gói" ||
      label === "loại nhận" ||
      label === "kiểu nhận" ||
      label === "phương thức kích hoạt" ||
      isOfficeSystemSpecLabel(row.label)
    ) {
      continue;
    }
    if (rows.some((item) => item.label.toLowerCase() === label)) continue;
    rows.push({ label: row.label, value: row.value });
  }
  return rows;
}

function variantTitle(variant: PdpVariantOption, license: LicensePresentation): string {
  if (license.channelLabel && license.termLabel) {
    return `${license.channelLabel} — ${license.termLabel}`;
  }
  return variant.name;
}

export function OfficePdpView({ data }: { data: PdpProductData }) {
  const router = useRouter();
  const emailRef = useRef<HTMLInputElement>(null);
  const [variantId, setVariantId] = useState(data.initialVariantId);
  const [qty, setQty] = useState(1);
  const [thumb, setThumb] = useState(0);
  const [email, setEmail] = useState(data.defaultEmail);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [descOpen, setDescOpen] = useState(true);
  const [guideOpen, setGuideOpen] = useState(false);
  const [activeSection, setActiveSection] = useState("tong-quan");

  const variant = useMemo(
    () => data.variants.find((item) => item.id === variantId) ?? data.variants[0]!,
    [data.variants, variantId],
  );
  const license = useMemo(
    () =>
      resolveLicensePresentation({
        product: data.licenseDefaults,
        variant: {
          licenseChannel: variant.licenseChannel,
          licenseTerm: variant.licenseTerm,
          seatsLabel: variant.seatsLabel,
          regionCode: variant.regionCode,
          activationMethod: variant.activationMethod,
        },
      }),
    [data.licenseDefaults, variant],
  );
  const cta = useMemo(
    () =>
      resolvePdpCta({
        canBuy: variant.canBuy,
        quoteRequired: variant.quoteRequired,
        fulfillmentStrategy: variant.fulfillmentStrategy,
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

  const outOfStock = instantCheckoutBlocked(variant, qty);
  const buyLabel = outOfStock
    ? "Hết hàng"
    : cta.primaryKind === "BUY"
      ? "Thanh toán ngay"
      : cta.primaryLabel;
  const consultLabel = cta.secondaryLabel;
  const gallery = data.galleryUrls;
  const activeImage = gallery[Math.min(thumb, Math.max(gallery.length - 1, 0))] ?? null;
  const imageAlt = `${data.name}${variant.name ? ` — ${variant.name}` : ""}`;
  const compare = variant.compareAtPriceVnd;
  const discount = variant.discountPercent;
  const emailReady = data.loggedIn || Boolean(email.trim());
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
    for (const row of filled(data.specs.filter((item) => isOfficeSystemSpecLabel(item.label)))) {
      if (!merged.some((item) => item.label.toLowerCase() === row.label.toLowerCase())) merged.push(row);
    }
    if (
      merged.length &&
      license.platformLabels.length &&
      !merged.some((row) => /hệ điều hành|operating system/i.test(row.label))
    ) {
      merged.unshift({ label: "Hệ điều hành", value: license.platformLabels.join(", ") });
    }
    return merged;
  })();
  const licenseForm = officeLicenseForm(data.name, license.termLabel);
  const appList = data.specs.find((row) => /ứng dụng/i.test(row.label))?.value ?? null;
  const specRows = licenseRows(data, variant, license);
  const seatLabel = officeSeatLabel(license.seats);
  const highlightLabels = ["Hình thức", "Thời hạn", seatLabel, "Nền tảng"];
  const highlightRows = [
    ...(licenseForm ? [{ label: "Hình thức", value: licenseForm }] : []),
    ...specRows,
  ].filter(
    (row, index, list) =>
      highlightLabels.includes(row.label) && list.findIndex((item) => item.label === row.label) === index,
  );
  const detailRows = specRows.filter((row) => !highlightLabels.includes(row.label));
  const overviewLabels = [
    "Nhà phát hành",
    "Loại bản quyền",
    "Hình thức",
    "Thời hạn",
    seatLabel,
    "Nền tảng",
    "Ngôn ngữ",
    "Kích hoạt",
    "Hình thức nhận",
    "Khu vực",
    "Ứng dụng",
    "Đối tượng",
    "Phiên bản",
  ];
  const productInfoRows = [
    { label: "Nhà phát hành", value: data.brandName },
    ...(licenseForm ? [{ label: "Hình thức", value: licenseForm }] : []),
    ...specRows,
  ].filter(
    (row, index, list) =>
      row.value &&
      overviewLabels.includes(row.label) &&
      list.findIndex((item) => item.label === row.label) === index,
  );
  const chips = [license.channelLabel, license.termLabel, license.seats].filter(
    (item): item is string => Boolean(item),
  );
  const guideSteps = useMemo(
    () => (hasHtmlContent(data.usageGuideHtml) ? parseSecurityGuideSteps(data.usageGuideHtml) : []),
    [data.usageGuideHtml],
  );
  const purchaseGuideSteps = guideSteps.filter((step) => isOfficePurchaseGuideTitle(step.title));
  const managed = cta.primaryKind === "MANAGED_CONTACT";
  const guideFromDescription = hasHtmlContent(data.usageGuideHtml)
    ? ""
    : extractSecurityHeadingSection(data.description, /hướng dẫn/i);
  const guideHtml = hasHtmlContent(data.usageGuideHtml)
    ? data.usageGuideHtml
    : guideFromDescription || officeFallbackGuideHtml(data.name, managed);
  const detailSupplement = officeDetailHtml({
    name: data.name,
    formLabel: licenseForm,
    channelLabel: license.channelLabel,
    termLabel: license.termLabel,
    seats: license.seats,
    activationLabel: license.activationLabel,
    receiveLabel: variant.receiveLabel,
    apps: appList,
    managed,
  });
  const detailHtml = `${officeDetailWithoutPulledSections(descriptionParts.detailHtml)}${detailSupplement}`;
  const detailLong = officePlainTextLength(detailHtml) > 1800;
  const buyBlurb = data.shortDescription || `${data.name}. Đối chiếu thời hạn, ứng dụng và phạm vi sử dụng trước khi chọn.`;
  const related = data.related.slice(0, 4);
  const relatedAllOffice = related.length > 0 && related.every((item) => item.categoryId === "office");
  const visibleFeatures = data.features;
  const overviewPoints = visibleFeatures.slice(0, 6);

  const sections = [
    {
      id: "tong-quan",
      label: "Tổng quan",
      show: Boolean(descriptionParts.leadHtml) || Boolean(data.shortDescription),
    },
    { id: "tinh-nang", label: "Tính năng", show: visibleFeatures.length > 0 },
    { id: "so-sanh", label: "So sánh", show: Boolean(data.officeCompare) },
    { id: "thong-so", label: "Thông số", show: specRows.length > 0 },
    {
      id: "yeu-cau",
      label: "Yêu cầu hệ thống",
      show: systemRows.length > 0 || Boolean(systemFromCms),
    },
    { id: "kich-hoat", label: "Hướng dẫn", show: true },
    { id: "mo-ta", label: "Mô tả", show: Boolean(detailHtml) },
    { id: "faq", label: "FAQ", show: data.faqs.length > 0 },
  ].filter((item) => item.show);
  const sectionKey = sections.map((item) => item.id).join(",");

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

  function selectVariant(id: string) {
    setVariantId(id);
    window.history.replaceState(window.history.state, "", `/products/${data.slug}?variant=${id}`);
  }

  useEffect(() => {
    function onPop() {
      const id = new URLSearchParams(window.location.search).get("variant");
      if (id && data.variants.some((item) => item.id === id)) setVariantId(id);
    }
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [data.variants]);

  useEffect(() => {
    const ids = sectionKey.split(",").filter(Boolean);
    function syncActive() {
      const marker = 160;
      let current = ids[0] ?? "tong-quan";
      for (const id of ids) {
        const node = document.getElementById(id);
        if (!node) continue;
        if (node.getBoundingClientRect().top <= marker) current = id;
      }
      setActiveSection(current);
    }
    syncActive();
    window.addEventListener("scroll", syncActive, { passive: true });
    return () => window.removeEventListener("scroll", syncActive);
  }, [sectionKey]);

  async function checkout() {
    if (!variant.canBuy) return;
    if (instantCheckoutBlocked(variant, qty)) {
      setError(INSTANT_OUT_OF_STOCK_MESSAGE);
      return;
    }
    if (!emailReady) {
      setError(`Vui lòng nhập ${receiveEmailLabel(variant.receiveKind).toLowerCase()}.`);
      emailRef.current?.focus();
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          variantId: variant.id,
          email,
          quantity: qty,
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Checkout failed");
      router.push(`/checkout/${body.orderId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bg-white pb-20 md:pb-0" data-pdp-template="office" data-pdp-cta={cta.primaryKind}>
      <div className="home-container">
        <nav aria-label="Breadcrumb" className={`flex flex-wrap items-center gap-2 py-4 ${BREADCRUMB_CLASS}`}>
          <Link href="/" className="hover:text-accent">Trang chủ</Link>
          <span aria-hidden>/</span>
          <Link href="/products" className="hover:text-accent">Sản phẩm</Link>
          <span aria-hidden>/</span>
          <Link href="/categories/office" className="hover:text-accent">{data.categoryLabel}</Link>
          <span aria-hidden>/</span>
          <span className={BREADCRUMB_CURRENT_CLASS}>{data.name}</span>
        </nav>

        <section className="grid items-start gap-8 pb-8 lg:grid-cols-2 lg:gap-10">
          <div>
            <OfficeGallery
              name={data.name}
              brandName={data.brandName}
              gallery={gallery}
              activeImage={activeImage}
              imageAlt={imageAlt}
              thumb={thumb}
              onThumb={setThumb}
              discount={discount}
            />
          </div>

          <div>
            <p className={`inline-flex rounded-full bg-accent-soft px-3 py-1 ${BADGE_CLASS} text-accent`}>
              {data.categoryLabel}
            </p>
            <h1 className={`mt-3 ${PDP_TITLE_CLASS}`}>{data.name}</h1>
            {buyBlurb ? (
              <p className={`mt-3 ${SECTION_LEAD_CLASS}`}>{buyBlurb}</p>
            ) : null}
            {chips.length ? (
              <ul className="mt-4 flex flex-wrap gap-2">
                {chips.map((chip) => (
                  <li key={chip} className={`rounded-full border border-border bg-white px-3 py-1 ${BODY_CLASS}`}>
                    {chip}
                  </li>
                ))}
              </ul>
            ) : null}

            <div className="mt-5">
              <p className={PDP_PRICE_CLASS}>{formatVnd(variant.priceVnd * qty)}</p>
              {compare && compare > variant.priceVnd ? (
                <p className={`mt-0.5 ${COMPARE_PRICE_CLASS}`}>{formatVnd(compare * qty)}</p>
              ) : null}
              <p className={`mt-1 ${CARD_META_CLASS}`}>Đã bao gồm VAT</p>
              {discount ? (
                <span className={`mt-1 inline-flex rounded-md bg-accent-soft px-2 py-0.5 ${BADGE_CLASS} text-accent`}>
                  Tiết kiệm {discount}%
                </span>
              ) : null}
            </div>

            <fieldset className="mt-5">
              <legend className={FORM_LABEL_CLASS}>Chọn loại bản quyền</legend>
              <div className={`mt-2 grid gap-2 ${data.variants.length > 1 ? "sm:grid-cols-2" : ""}`}>
                {data.variants.map((choice) => {
                  const presented = resolveLicensePresentation({
                    product: data.licenseDefaults,
                    variant: choice,
                  });
                  const active = choice.id === variant.id;
                  const note = choice.planFit || choice.planSummary || presented.seats;
                  return (
                    <button
                      key={choice.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => selectVariant(choice.id)}
                      className={`rounded-xl border px-3 py-3 text-left ${TRANSITION_UI} focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                        active ? "border-accent bg-accent-soft" : "border-border bg-white hover:border-accent/60"
                      }`}
                    >
                      <span className="flex items-start justify-between gap-2">
                        <span className={`${CARD_TITLE_CLASS} ${active ? "text-accent" : ""}`}>
                          {variantTitle(choice, presented)}
                        </span>
                        <span
                          className={`mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                            active ? "border-accent bg-accent text-white" : "border-border text-transparent"
                          }`}
                          aria-hidden
                        >
                          <Check className="h-3 w-3" />
                        </span>
                      </span>
                      {note ? <span className={`mt-1 block ${CARD_META_CLASS}`}>{note}</span> : null}
                      <span className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        <span className={CARD_PRICE_CLASS}>{formatVnd(choice.priceVnd)}</span>
                        {choice.discountPercent ? (
                          <span className={CARD_META_CLASS}>Tiết kiệm {choice.discountPercent}%</span>
                        ) : null}
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div className="mt-4 grid gap-3 sm:grid-cols-[120px_1fr]">
              <div>
                <p className={FORM_LABEL_CLASS} id="office-qty-label">Số lượng</p>
                <div className="mt-2 inline-flex h-11 items-center overflow-hidden rounded-xl border border-border">
                  <button
                    type="button"
                    className="flex h-full w-10 items-center justify-center text-navy disabled:opacity-40"
                    disabled={qty <= 1}
                    onClick={() => setQty(Math.max(1, qty - 1))}
                    aria-label="Giảm số lượng"
                  >
                    −
                  </button>
                  <span className={`min-w-8 text-center ${FIELD_VALUE_NUM_CLASS}`} aria-labelledby="office-qty-label">
                    {qty}
                  </span>
                  <button
                    type="button"
                    className="flex h-full w-10 items-center justify-center text-navy disabled:opacity-40"
                    disabled={qty >= 5}
                    onClick={() => setQty(Math.min(5, qty + 1))}
                    aria-label="Tăng số lượng"
                  >
                    +
                  </button>
                </div>
              </div>
              {cta.primaryKind === "BUY" && !data.loggedIn ? (
                <label className="block">
                  <span className={FORM_LABEL_CLASS}>{receiveEmailLabel(variant.receiveKind)}</span>
                  <input
                    ref={emailRef}
                    type="email"
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    autoComplete="email"
                    className={`mt-2 h-11 w-full rounded-xl border border-border bg-white px-3.5 ${INPUT_TEXT_CLASS} outline-none focus:border-accent`}
                  />
                </label>
              ) : null}
            </div>

            {error ? <p className={`mt-3 ${FORM_ERROR_CLASS}`} role="alert">{error}</p> : null}

            <div
              className={`mt-4 grid gap-3 ${
                (cta.showSecondaryQuote && consultLabel) || cta.showSubscriptionsLink ? "sm:grid-cols-2" : ""
              }`}
              data-pdp-cta-primary={cta.primaryKind}
            >
              {cta.primaryKind === "BUY" ? (
                <button
                  type="button"
                  disabled={loading || outOfStock}
                  onClick={checkout}
                  className={`inline-flex h-12 w-full items-center justify-center rounded-xl bg-accent px-5 ${CTA_LABEL_CLASS} text-white ${TRANSITION_UI} hover:bg-accent-hover ${ELEVATION_CTA_HOVER} focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-50`}
                >
                  {loading ? "Đang tạo đơn…" : buyLabel}
                </button>
              ) : (
                <Link
                  href={quoteHref}
                  className={`inline-flex h-12 w-full items-center justify-center rounded-xl bg-accent px-5 ${CTA_LABEL_CLASS} text-white ${TRANSITION_UI} hover:bg-accent-hover ${ELEVATION_CTA_HOVER}`}
                >
                  {cta.primaryLabel}
                </Link>
              )}
              {cta.showSecondaryQuote && consultLabel ? (
                <Link
                  href={quoteHref}
                  className={`inline-flex h-12 w-full items-center justify-center rounded-xl border border-border ${CTA_LABEL_CLASS} text-navy ${TRANSITION_UI} hover:border-accent hover:text-accent`}
                >
                  {consultLabel}
                </Link>
              ) : null}
              {cta.showSubscriptionsLink ? (
                <Link
                  href={BUSINESS_SUBSCRIPTIONS_HREF}
                  className={`inline-flex h-12 w-full items-center justify-center rounded-xl border border-border ${CTA_LABEL_CLASS} text-navy ${TRANSITION_UI} hover:border-accent hover:text-accent`}
                >
                  {BUSINESS_SUBSCRIPTIONS_LABEL}
                </Link>
              ) : null}
            </div>
            <p className={`mt-3 text-center ${CARD_META_CLASS}`}>
              {outOfStock
                ? INSTANT_OUT_OF_STOCK_MESSAGE
                : cta.primaryKind === "BUY"
                  ? "Thanh toán an toàn · Đơn hàng được ghi nhận ngay · Thông tin nhận theo hình thức của gói"
                  : "Tư vấn thương mại · Không tự động trừ tiền · Phản hồi trong giờ làm việc"}
            </p>
          </div>
        </section>
      </div>

      <OfficeTrustBar
        managed={managed}
        receiveLabel={variant.receiveLabel}
        receiveKind={variant.receiveKind}
        deliveryLabel={variant.deliveryLabel}
      />

      <div className="home-container">
        {sections.length ? (
          <nav
            aria-label="Mục nội dung sản phẩm"
            className={`sticky top-[65px] z-20 -mx-4 flex gap-6 overflow-x-auto border-b border-border bg-white px-4 md:top-[73px] lg:top-[83px] ${Z_STICKY}`}
          >
            {sections.map((section) => {
              const active = activeSection === section.id;
              return (
                <a
                  key={section.id}
                  href={`#${section.id}`}
                  aria-current={active ? "location" : undefined}
                  className={`whitespace-nowrap border-b-2 py-3.5 ${
                    active ? `border-accent ${NAV_ITEM_ACTIVE_CLASS}` : `border-transparent ${NAV_ITEM_CLASS} text-muted hover:border-accent hover:text-accent`
                  }`}
                >
                  {section.label}
                </a>
              );
            })}
          </nav>
        ) : null}

        {descriptionParts.leadHtml || data.shortDescription ? (
          <section id="tong-quan" className="scroll-mt-[9.25rem] grid items-stretch gap-6 py-6 lg:grid-cols-2">
            <div className="flex h-full flex-col rounded-2xl border border-border bg-white p-5 md:p-6">
              <OfficeSectionHeading kicker="Sản phẩm" title="Tổng quan sản phẩm" />
              {descriptionParts.leadHtml ? (
                <StaticPageHtml body={descriptionParts.leadHtml} className="security-pdp-prose mt-4 max-w-none" />
              ) : (
                <p className={`mt-4 ${BODY_MUTED_CLASS}`}>{data.shortDescription}</p>
              )}
              {overviewPoints.length ? (
                <ul className="mt-4 grid gap-2">
                  {overviewPoints.map((feature) => (
                    <li key={feature} className="flex gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />
                      <span className={BODY_CLASS}>{feature}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
              {detailHtml ? (
                <a href="#mo-ta" className={`mt-auto inline-flex pt-4 ${LINK_ACCENT_CLASS}`}>
                  Đọc mô tả chi tiết
                </a>
              ) : null}
            </div>
            <aside className="flex h-full flex-col rounded-2xl border border-accent/25 bg-accent-soft p-5 md:p-6">
              <p className={CARD_META_CLASS}>Gói đang chọn</p>
              <h3 className={`mt-1 ${CARD_TITLE_CLASS}`}>{variantTitle(variant, license)}</h3>
              <p className={`mt-1 ${CARD_PRICE_CLASS}`}>{formatVnd(variant.priceVnd)}</p>
              <dl className="mt-4 grid gap-3">
                {productInfoRows.map((row) => (
                  <div key={row.label} className="flex items-start justify-between gap-3 border-t border-accent/15 pt-3">
                    <dt className={FORM_LABEL_CLASS}>{row.label}</dt>
                    <dd className={`max-w-[62%] text-right ${CARD_TITLE_CLASS}`}>{row.value}</dd>
                  </div>
                ))}
              </dl>
              {specRows.length ? (
                <a href="#thong-so" className={`mt-auto inline-flex pt-4 ${LINK_ACCENT_CLASS}`}>
                  Xem thông tin bản quyền
                </a>
              ) : null}
            </aside>
          </section>
        ) : null}

        {visibleFeatures.length ? (
          <OfficeSection id="tinh-nang" kicker="Khả năng" title="Tính năng nổi bật">
            <ul className="grid gap-3 sm:grid-cols-2">
              {visibleFeatures.map((feature) => (
                <li key={feature} className={`flex items-center gap-3 rounded-2xl border border-border bg-white px-4 py-3 ${ELEVATION_HAIRLINE}`}>
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                    <Check className="h-4 w-4" aria-hidden />
                  </span>
                  <p className={CARD_TITLE_CLASS}>{feature}</p>
                </li>
              ))}
            </ul>
            <p className={`mt-4 rounded-r-xl border-l-4 border-accent/40 bg-surface px-4 py-3 ${BODY_MUTED_CLASS}`}>
              Ứng dụng và tính năng phụ thuộc gói, thiết bị và điều kiện license. Đối chiếu thông tin chính thức của Microsoft trước khi chọn.
            </p>
          </OfficeSection>
        ) : null}

        {data.officeCompare ? (
          <OfficeSection id="so-sanh" kicker="Gói" title="So sánh gói">
            <p className={SECTION_LEAD_CLASS}>
              Hình thức, thời hạn, phạm vi sử dụng và ứng dụng của các sản phẩm Microsoft 365 & Office đang bán.
            </p>
            <div className={`mt-5 overflow-hidden rounded-2xl border border-accent/30 bg-white ${ELEVATION_HAIRLINE}`}>
              <div className="overflow-x-auto">
                <table className="min-w-[720px] w-full border-collapse">
                  <thead>
                    <tr className="bg-navy text-white">
                      <th className={`px-4 py-3.5 text-left ${TABLE_CELL_CLASS} font-semibold !text-white`}>Hạng mục</th>
                      {data.officeCompare.columns.map((column) => (
                        <th
                          key={column.slug}
                          className={`px-4 py-3.5 text-center ${TABLE_CELL_CLASS} font-semibold ${column.featured ? "bg-accent !text-white" : "!text-white"}`}
                        >
                          <Link href={column.href} className="hover:underline">{column.name}</Link>
                          {column.featured ? <span className={`mt-1 block ${BADGE_CLASS} text-white`}>Đang xem</span> : null}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {data.officeCompare.rows.map((row, rowIndex) => (
                      <tr key={row.label} className={rowIndex % 2 === 0 ? "bg-white" : "bg-surface"}>
                        <th className={`px-4 py-3.5 text-left ${TABLE_CELL_CLASS} font-semibold`}>{row.label}</th>
                        {row.values.map((value, index) => {
                          const featured = Boolean(data.officeCompare!.columns[index]?.featured);
                          const text = value === true ? "Có" : value === false ? "Không" : value || "—";
                          return (
                            <td
                              key={`${row.label}-${data.officeCompare!.columns[index]?.slug ?? index}`}
                              className={`px-4 py-3.5 text-center ${row.label === "Giá từ" ? CARD_PRICE_CLASS : TABLE_CELL_CLASS} ${featured ? "bg-accent-soft font-semibold text-navy" : ""}`}
                            >
                              {text === "Có" ? (
                                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-accent text-white">
                                  <Check className="h-3.5 w-3.5" aria-label="Có" />
                                </span>
                              ) : text === "Không" || text === "—" ? (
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
            <div className={`mt-4 grid gap-3 ${data.officeCompare.columns.length > 2 ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
              {data.officeCompare.columns.map((column) => (
                <article
                  key={column.slug}
                  className={`rounded-2xl border p-4 ${column.featured ? "border-accent bg-accent-soft" : "border-border bg-white"}`}
                >
                  <h3 className={CARD_TITLE_CLASS}>
                    <Link href={column.href} className="hover:text-accent">{column.name}</Link>
                  </h3>
                  <ul className="mt-3 grid gap-2">
                    {column.features.slice(0, 5).map((feature) => (
                      <li key={feature} className="flex items-start gap-2">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />
                        <span className={BODY_CLASS}>{feature}</span>
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </OfficeSection>
        ) : null}

        {specRows.length ? (
          <OfficeSection id="thong-so" kicker="License" title="Thông tin bản quyền">
            {highlightRows.length ? (
              <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {highlightRows.map((row) => (
                  <div key={row.label} className="rounded-2xl border border-accent/20 bg-accent-soft px-4 py-4">
                    <dt className={FORM_LABEL_CLASS}>{row.label}</dt>
                    <dd className={`mt-1 ${BODY_CLASS} font-semibold`}>{row.value}</dd>
                  </div>
                ))}
              </dl>
            ) : null}
            {detailRows.length ? (
              <div className="mt-4">
                <SpecTable title="Chi tiết bản quyền" rows={detailRows} />
              </div>
            ) : null}
          </OfficeSection>
        ) : null}

        {systemRows.length || systemFromCms ? (
          <OfficeSection id="yeu-cau" kicker="Thiết bị" title="Yêu cầu hệ thống">
            {systemRows.length ? (
              <ul className="grid gap-3 sm:grid-cols-2">
                {systemRows.map((row) => (
                  <li key={row.label} className="flex gap-3 rounded-2xl border border-border bg-surface px-4 py-3">
                    <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
                      <Check className="h-3.5 w-3.5" aria-hidden />
                    </span>
                    <span>
                      <span className={`block ${CARD_TITLE_CLASS}`}>{row.label}</span>
                      {!isSecurityAffirmative(row.value) ? (
                        <span className={`mt-1 block ${BODY_MUTED_CLASS}`}>{row.value}</span>
                      ) : null}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
            {systemFromCms ? (
              <div className={systemRows.length ? "mt-5" : ""}>
                <StaticPageHtml body={systemFromCms} className="security-pdp-prose blog-prose pdp-prose max-w-none" />
              </div>
            ) : null}
          </OfficeSection>
        ) : null}

        <section id="kich-hoat" className="scroll-mt-[9.25rem] rounded-2xl bg-surface px-5 py-8 md:px-7">
          <h2 className={SUBSECTION_TITLE_CLASS}>Quy trình mua và kích hoạt</h2>
          {purchaseGuideSteps.length >= 2 ? (
            <ol className="mt-5 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {purchaseGuideSteps.slice(0, 6).map((step, index) => (
                <li key={step.title} className="rounded-xl border border-border bg-white p-4">
                  <p className={`${BADGE_CLASS} text-accent`}>{String(index + 1).padStart(2, "0")}</p>
                  <h3 className={`mt-2 ${CARD_TITLE_CLASS}`}>{step.title}</h3>
                  {step.bodyHtml ? (
                    <StaticPageHtml body={step.bodyHtml} className="security-pdp-prose blog-prose pdp-prose mt-2 max-w-none" />
                  ) : null}
                </li>
              ))}
            </ol>
          ) : (
            <ol className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {(managed
                ? [
                    { title: "Liên hệ tư vấn", body: "Chọn gói và gửi yêu cầu. Trang này không tạo đơn thanh toán tự phục vụ." },
                    { title: "KEYON xác nhận", body: "KEYON kiểm tra gói, thời hạn và tài khoản Microsoft sẽ nhận quyền sử dụng." },
                    { title: "Nhận hướng dẫn", body: "Thông tin nhận gói được gửi theo hướng dẫn của đơn đã xác nhận." },
                    { title: "Đăng nhập", body: "Đăng nhập tài khoản Microsoft, cài ứng dụng thuộc gói và kiểm tra trạng thái sử dụng." },
                  ]
                : [
                    { title: "Đặt hàng", body: "Chọn gói và thanh toán trên KEYON." },
                    {
                      title: "KEYON xử lý",
                      body: variant.fulfillmentInstant
                        ? "License được chuẩn bị sau khi thanh toán thành công."
                        : "KEYON kiểm tra và chuẩn bị license.",
                    },
                    { title: "Nhận license", body: "Thông tin license nằm trong email và mục Tài sản." },
                    {
                      title: "Kích hoạt",
                      body: license.activationLabel
                        ? `Kích hoạt theo hình thức ${license.activationLabel}.`
                        : "Làm theo hướng dẫn đi kèm license.",
                    },
                  ]
              ).map((step, index) => (
                <li key={step.title} className="rounded-xl border border-border bg-white p-4">
                  <p className={`${BADGE_CLASS} text-accent`}>0{index + 1}</p>
                  <h3 className={`mt-2 ${CARD_TITLE_CLASS}`}>{step.title}</h3>
                  <p className={`mt-1 ${BODY_MUTED_CLASS}`}>{step.body}</p>
                </li>
              ))}
            </ol>
          )}
          {guideHtml ? (
            <div className="mt-5 rounded-2xl border border-border bg-white p-5">
              <h3 className={CARD_TITLE_CLASS}>Hướng dẫn cài đặt và kích hoạt</h3>
              <div className={`relative mt-3 overflow-hidden ${guideOpen ? "" : "max-h-80"}`}>
                <StaticPageHtml
                  body={demoteSecurityCmsHeadings(guideHtml)}
                  className="security-pdp-prose blog-prose pdp-prose max-w-none"
                />
              </div>
              <button
                type="button"
                className={`mt-4 ${LINK_ACCENT_CLASS}`}
                aria-expanded={guideOpen}
                onClick={() => setGuideOpen((open) => !open)}
              >
                {guideOpen ? "Thu gọn hướng dẫn" : "Xem toàn bộ hướng dẫn"}
              </button>
            </div>
          ) : null}
        </section>

        {detailHtml ? (
          <OfficeSection id="mo-ta" kicker="Nội dung" title="Mô tả chi tiết">
            <div className={`relative overflow-hidden ${descOpen || !detailLong ? "" : "max-h-[36rem]"}`}>
              <StaticPageHtml
                body={detailHtml}
                className="security-pdp-prose blog-prose pdp-prose max-w-none"
              />
            </div>
            {detailLong ? (
              <button
                type="button"
                className={`mt-4 ${LINK_ACCENT_CLASS}`}
                aria-expanded={descOpen}
                onClick={() => setDescOpen((open) => !open)}
              >
                {descOpen ? "Thu gọn mô tả" : "Xem toàn bộ mô tả"}
              </button>
            ) : null}
          </OfficeSection>
        ) : null}

        {faqItems.length ? (
          <OfficeSection id="faq" kicker="Hỏi đáp" title="Câu hỏi thường gặp">
            <div className="grid gap-4 lg:grid-cols-2 lg:gap-5">
              <FaqAccordion items={faqItems.slice(0, Math.ceil(faqItems.length / 2))} />
              {faqItems.length > 1 ? (
                <FaqAccordion items={faqItems.slice(Math.ceil(faqItems.length / 2))} />
              ) : null}
            </div>
          </OfficeSection>
        ) : null}

        {related.length ? (
          <section className="py-8">
            <div className="mb-4 flex items-end justify-between gap-3">
              <h2 className={SUBSECTION_TITLE_CLASS}>
                {relatedAllOffice ? "Sản phẩm Microsoft 365 & Office liên quan" : "Sản phẩm liên quan"}
              </h2>
              <Link href={relatedAllOffice ? "/categories/office" : "/products"} className={LINK_ACCENT_CLASS}>
                {relatedAllOffice ? "Xem tất cả Microsoft 365 & Office →" : "Xem tất cả →"}
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 lg:gap-3.5">
              {related.map((item) => (
                <ShopProductCard key={item.id} item={item} />
              ))}
            </div>
          </section>
        ) : null}
      </div>

      <section className="mt-6 bg-navy text-white">
        <div className="home-container flex flex-col gap-4 py-8 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className={`${SUBSECTION_TITLE_CLASS} !text-white`}>Cần chọn Microsoft 365 hoặc Office phù hợp?</h2>
            <p className={`mt-2 ${BODY_CLASS} !text-white/80`}>
              KEYON hỗ trợ đối chiếu thuê bao, license mua một lần và phạm vi sử dụng trước khi bạn đặt.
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
        className={`fixed inset-x-0 bottom-0 md:hidden ${Z_BANNER} border-t border-border bg-white/95 ${ELEVATION_STICKY_UP} pb-[max(0.75rem,env(safe-area-inset-bottom))]`}
        data-pdp-sticky-cta={cta.stickyKind}
      >
        <div className="home-container flex items-center gap-3 py-2.5">
          <div className="min-w-0 flex-1">
            <p className={`truncate ${CARD_TITLE_CLASS}`}>{data.name}</p>
            <p className={`truncate ${CARD_META_CLASS}`}>{variantTitle(variant, license)}</p>
          </div>
          <p className={CARD_PRICE_CLASS}>{formatVnd(variant.priceVnd * qty)}</p>
          {cta.primaryKind === "BUY" ? (
            <button
              type="button"
              disabled={loading || outOfStock}
              onClick={checkout}
              className={`inline-flex h-11 shrink-0 items-center justify-center rounded-xl bg-accent px-4 ${CTA_LABEL_CLASS} text-white disabled:opacity-50`}
            >
              {loading ? "Đang tạo…" : outOfStock ? "Hết hàng" : "Thanh toán ngay"}
            </button>
          ) : (
            <Link
              href={quoteHref}
              className={`inline-flex h-11 shrink-0 items-center justify-center rounded-xl bg-accent px-4 ${CTA_LABEL_CLASS} text-white`}
            >
              {cta.primaryLabel}
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

function OfficeSectionHeading({ title }: { kicker?: string; title: string }) {
  return (
    <div className="flex items-start gap-3 border-b border-border pb-3">
      <span className="mt-1 h-6 w-1 shrink-0 rounded-full bg-accent" aria-hidden />
      <div>
        <h2 className={SUBSECTION_TITLE_CLASS}>{title}</h2>
      </div>
    </div>
  );
}

function OfficeSection({
  id,
  title,
  children,
}: {
  id: string;
  kicker?: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-[9.25rem] py-4">
      <div className="rounded-2xl border border-border bg-white p-5 md:p-6">
        <OfficeSectionHeading title={title} />
        <div className="mt-5">{children}</div>
      </div>
    </section>
  );
}

function SpecTable({ title, rows }: { title: string; rows: Array<{ label: string; value: string }> }) {
  return (
    <article className={`overflow-hidden rounded-2xl border border-accent/25 bg-white ${ELEVATION_HAIRLINE}`}>
      <h3 className={`bg-navy px-4 py-3 ${CARD_TITLE_CLASS} !text-white`}>{title}</h3>
      <table className="min-w-full border-collapse">
        <thead>
          <tr className="bg-accent-soft">
            <th className={`px-4 py-2.5 text-left ${TABLE_CELL_CLASS} font-semibold text-accent`}>Hạng mục</th>
            <th className={`px-4 py-2.5 text-left ${TABLE_CELL_CLASS} font-semibold text-accent`}>Thông tin</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={row.label} className={index % 2 === 0 ? "bg-white" : "bg-surface"}>
              <th className={`w-[42%] px-4 py-3 text-left ${TABLE_CELL_CLASS} font-semibold`}>{row.label}</th>
              <td className={`px-4 py-3 ${TABLE_CELL_CLASS}`}>{row.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </article>
  );
}

function OfficeGallery({
  name,
  brandName,
  gallery,
  activeImage,
  imageAlt,
  thumb,
  onThumb,
  discount,
}: {
  name: string;
  brandName: string;
  gallery: string[];
  activeImage: string | null;
  imageAlt: string;
  thumb: number;
  onThumb: (index: number) => void;
  discount?: number;
}) {
  return (
    <div className="flex flex-col">
      <div className="relative aspect-square overflow-hidden rounded-2xl border border-border bg-[radial-gradient(ellipse_at_center,#e7f8f7_0%,#f7fbfc_62%,#ffffff_100%)]">
        {activeImage ? (
          <Image
            src={activeImage}
            alt={imageAlt}
            fill
            priority
            className="object-contain p-6"
            sizes="(min-width: 1024px) 560px, 100vw"
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
            <p className={CARD_TITLE_CLASS}>{name}</p>
            <p className={BODY_MUTED_CLASS}>{brandName}</p>
          </div>
        )}
        {discount ? (
          <span className={`absolute left-3 top-3 rounded-md bg-accent px-2 py-1 ${BADGE_CLASS} text-white`}>
            −{discount}%
          </span>
        ) : null}
      </div>
      {gallery.length > 1 ? (
        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            aria-label="Ảnh trước"
            onClick={() => onThumb(thumb <= 0 ? gallery.length - 1 : thumb - 1)}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border text-navy"
          >
            ‹
          </button>
          <div className="flex min-w-0 flex-1 gap-2 overflow-x-auto">
            {gallery.map((src, index) => (
              <button
                key={`${src}-${index}`}
                type="button"
                aria-label={`Xem ảnh ${index + 1} của ${name}`}
                aria-pressed={thumb === index}
                onClick={() => onThumb(index)}
                className={`relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border ${
                  thumb === index ? "border-accent" : "border-border"
                }`}
              >
                <Image src={src} alt="" fill className="object-contain p-1" sizes="64px" />
              </button>
            ))}
          </div>
          <button
            type="button"
            aria-label="Ảnh sau"
            onClick={() => onThumb(thumb >= gallery.length - 1 ? 0 : thumb + 1)}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border text-navy"
          >
            ›
          </button>
        </div>
      ) : null}
    </div>
  );
}

function OfficeTrustBar({
  managed,
  receiveLabel,
  receiveKind,
  deliveryLabel,
}: {
  managed: boolean;
  receiveLabel: string;
  receiveKind: "key" | "account" | "activation";
  deliveryLabel: string;
}) {
  const items = [
    { icon: ShieldCheck, title: "Bản quyền chính hãng", body: "Hình thức và thời hạn được ghi rõ trước khi đặt." },
    {
      icon: CreditCard,
      title: managed ? "Tư vấn trước khi nhận gói" : "Thanh toán an toàn",
      body: managed
        ? "Gói thuê bao được KEYON tiếp nhận. Trang này không tự động trừ tiền."
        : "Mỗi lần mua là một giao dịch riêng.",
    },
    {
      icon: PackageCheck,
      title: receiveHandoffTitle(receiveKind),
      body: `${receiveLabel} · ${deliveryLabel}`,
    },
    { icon: Headphones, title: "Hỗ trợ kích hoạt", body: "Hướng dẫn đăng nhập, cài đặt và kiểm tra trạng thái bản quyền." },
  ];
  return (
    <section className="border-y border-border bg-surface" aria-label="Cam kết mua hàng">
      <div className="home-container grid gap-4 py-5 sm:grid-cols-2 lg:grid-cols-4">
      {items.map((item) => (
        <div key={item.title} className="flex gap-3">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
            <item.icon className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <p className={CARD_TITLE_CLASS}>{item.title}</p>
            <p className={`mt-1 ${BODY_MUTED_CLASS}`}>{item.body}</p>
          </div>
        </div>
      ))}
      </div>
    </section>
  );
}

"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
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
  isSecurityCapabilitySpec,
  isSecurityPlatformSpec,
  limitSecurityOverview,
  parseSecurityGuideSteps,
  securityLicenseDisplay,
  securityOverviewTextLength,
  securitySeatSortValue,
  splitSecurityDescription,
} from "@/storefront/lib/security-pdp";
import {
  buildPdpQuoteHref,
  resolvePdpCta,
} from "@/storefront/lib/pdp-cta";
import type { PdpProductData, PdpVariantOption } from "@/storefront/components/pdp/types";
import {
  DEFAULT_QUANTITY_RULE,
  EDR_ONLINE_MAX_NODES,
  tierForQuantity,
  volumeTiers,
} from "@/lib/variant-quantity-rules";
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

function sectionsIds(
  data: PdpProductData,
  descriptionParts: { leadHtml: string; detailHtml: string },
  specCount: number,
  systemCount: number,
  systemFromCms: boolean,
): string {
  return [
    descriptionParts.leadHtml || data.shortDescription ? "tong-quan" : "",
    data.features.length ? "tinh-nang" : "",
    data.securityCompare ? "so-sanh" : "",
    specCount || systemCount || systemFromCms ? "thong-so" : "",
    "kich-hoat",
    descriptionParts.detailHtml ? "mo-ta" : "",
    data.faqs.length ? "faq" : "",
  ]
    .filter(Boolean)
    .join(",");
}

function planTitle(variant: PdpVariantOption, license: LicensePresentation): string {
  if (license.seats && license.termLabel) return `${license.seats} / ${license.termLabel}`;
  if (license.seats) return license.seats;
  return variant.name;
}

function licenseRows(
  data: PdpProductData,
  variant: PdpVariantOption,
  license: LicensePresentation,
): Array<{ label: string; value: string }> {
  const rows: Array<{ label: string; value: string }> = [];
  if (license.channelLabel) {
    rows.push({ label: "Loại bản quyền", value: securityLicenseDisplay(license.channelLabel) });
  }
  if (license.termLabel) rows.push({ label: "Thời hạn", value: license.termLabel });
  if (license.seats) rows.push({ label: "Số thiết bị", value: license.seats });
  if (license.platformLabels.length) {
    rows.push({ label: "Nền tảng", value: license.platformLabels.join(", ") });
  }
  if (license.languageLabel) rows.push({ label: "Ngôn ngữ", value: license.languageLabel });
  const cmsActivation = data.specs.find((row) => row.label.toLowerCase() === "kích hoạt")?.value;
  if (cmsActivation) rows.push({ label: "Kích hoạt", value: cmsActivation });
  else if (license.activationLabel && license.activationLabel !== "Subscription") {
    rows.push({ label: "Kích hoạt", value: license.activationLabel });
  }
  rows.push({ label: "Hình thức nhận", value: variant.receiveLabel });
  if (license.regionLabel) rows.push({ label: "Khu vực", value: license.regionLabel });
  for (const row of data.specs) {
    const label = row.label.toLowerCase();
    if (label === "thương hiệu" || label === "sản phẩm" || label === "loại" || label === "mô hình") continue;
    if (rows.some((item) => item.label.toLowerCase() === label)) continue;
    rows.push({ label: row.label, value: securityLicenseDisplay(row.value) });
  }
  return rows;
}

export function SecurityPdpView({ data }: { data: PdpProductData }) {
  const router = useRouter();
  const emailRef = useRef<HTMLInputElement>(null);
  const tiers = useMemo(() => volumeTiers(data.variants), [data.variants]);
  const tiered = tiers.length > 0;
  const qtyRule = useMemo(
    () =>
      tiered
        ? { min: tiers[0]!.rule.min, max: tiers[tiers.length - 1]!.rule.max }
        : DEFAULT_QUANTITY_RULE,
    [tiered, tiers],
  );
  const [variantId, setVariantId] = useState(data.initialVariantId);
  const [qtyInput, setQtyInput] = useState(() => String(tiered ? tiers[0]!.rule.min : 1));
  const parsedQty = Number(qtyInput);
  const qtyValid =
    Number.isInteger(parsedQty) && parsedQty >= qtyRule.min && parsedQty <= qtyRule.max;
  /** Quantity used for pricing — falls back to the minimum while the field is invalid. */
  const qty = qtyValid ? parsedQty : qtyRule.min;
  function setQty(next: number) {
    setQtyInput(String(Math.min(qtyRule.max, Math.max(qtyRule.min, next))));
  }
  const [thumb, setThumb] = useState(0);
  const [email, setEmail] = useState(data.defaultEmail);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [descOpen, setDescOpen] = useState(false);
  const [activeSection, setActiveSection] = useState("tong-quan");

  const variant = useMemo(() => {
    if (tiered) return (tierForQuantity(tiers, qty) ?? tiers[0]!).variant;
    return data.variants.find((item) => item.id === variantId) ?? data.variants[0]!;
  }, [data.variants, qty, tiered, tiers, variantId]);
  const planChoices = useMemo(
    () =>
      [...data.variants].sort((a, b) => {
        const seatDelta =
          securitySeatSortValue(a.seatsLabel, a.name) - securitySeatSortValue(b.seatsLabel, b.name);
        return seatDelta || a.priceVnd - b.priceVnd;
      }),
    [data.variants],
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

  const buyLabel = cta.primaryKind === "BUY" ? "Thanh toán ngay" : cta.primaryLabel;
  const gallery = data.galleryUrls;
  const activeImage = gallery[Math.min(thumb, Math.max(gallery.length - 1, 0))] ?? null;
  const imageAlt = `${data.name}${variant.name ? ` — ${variant.name}` : ""}`;
  const chips = data.features.slice(0, 3);
  const guideSteps = useMemo(
    () => (hasHtmlContent(data.usageGuideHtml) ? parseSecurityGuideSteps(data.usageGuideHtml) : []),
    [data.usageGuideHtml],
  );
  const descriptionParts = useMemo(() => {
    const split = splitSecurityDescription(data.description);
    const overview = limitSecurityOverview(split.leadHtml);
    return {
      leadHtml: overview.previewHtml,
      detailHtml: `${overview.restHtml}${split.detailHtml}`,
    };
  }, [data.description]);
  const faqItems = data.faqs.slice(0, 10);
  const systemRows = data.systemSpecs;
  const systemFromCms = useMemo(
    () =>
      systemRows.length
        ? ""
        : extractSecurityHeadingSection(data.description, /yêu cầu hệ thống/i),
    [data.description, systemRows.length],
  );
  const compare = variant.compareAtPriceVnd;
  const discount = variant.discountPercent;
  const emailReady = data.loggedIn || Boolean(email.trim());
  const specRows = licenseRows(data, variant, license);
  const highlightLabels = ["Loại bản quyền", "Thời hạn", "Số thiết bị", "Nền tảng"];
  const highlightRows = specRows.filter((row) => highlightLabels.includes(row.label));
  const platformRows = specRows.filter((row) => isSecurityPlatformSpec(row.label));
  const capabilityRows = specRows.filter((row) => isSecurityCapabilitySpec(row.label, row.value));
  const detailRows = specRows.filter(
    (row) =>
      !highlightLabels.includes(row.label) &&
      !isSecurityPlatformSpec(row.label) &&
      !isSecurityCapabilitySpec(row.label, row.value),
  );
  const pairSpecColumns =
    detailRows.length > 0 &&
    (systemRows.length > 0 || Boolean(systemFromCms)) &&
    systemRows.length <= detailRows.length + 4 &&
    (!systemFromCms || securityOverviewTextLength(systemFromCms) <= 800);
  const related = data.related.slice(0, 4);
  const relatedAllSecurity = related.length > 0 && related.every((item) => item.categoryId === "security");
  const sectionKey = sectionsIds(data, descriptionParts, specRows.length, systemRows.length, Boolean(systemFromCms));

  const sections = [
    {
      id: "tong-quan",
      label: "Tổng quan",
      show: Boolean(descriptionParts.leadHtml) || Boolean(data.shortDescription),
    },
    { id: "tinh-nang", label: "Tính năng", show: data.features.length > 0 },
    { id: "so-sanh", label: "So sánh phiên bản", show: Boolean(data.securityCompare) },
    {
      id: "thong-so",
      label: "Thông số",
      show: specRows.length > 0 || systemRows.length > 0 || Boolean(systemFromCms),
    },
    { id: "kich-hoat", label: "Hướng dẫn", show: true },
    { id: "mo-ta", label: "Mô tả", show: Boolean(descriptionParts.detailHtml) },
    { id: "faq", label: "FAQ", show: faqItems.length > 0 },
  ].filter((item) => item.show);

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
    if (!qtyValid) {
      setError(
        tiered
          ? `Số lượng đặt online từ ${qtyRule.min} đến ${qtyRule.max} endpoint. Từ ${EDR_ONLINE_MAX_NODES + 1} endpoint trở lên, vui lòng gửi yêu cầu báo giá.`
          : `Số lượng từ ${qtyRule.min} đến ${qtyRule.max}.`,
      );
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
    <div
      className="bg-white"
      data-pdp-template="security"
      data-pdp-cta={cta.primaryKind}
    >
      <div className="home-container">
        <nav aria-label="Breadcrumb" className={`flex flex-wrap items-center gap-2 py-4 ${BREADCRUMB_CLASS}`}>
          <Link href="/" className="hover:text-accent">Trang chủ</Link>
          <span aria-hidden>/</span>
          <Link href="/products" className="hover:text-accent">Sản phẩm</Link>
          <span aria-hidden>/</span>
          <Link href="/categories/security" className="hover:text-accent">{data.categoryLabel}</Link>
          <span aria-hidden>/</span>
          <span className={BREADCRUMB_CURRENT_CLASS}>{data.name}</span>
        </nav>

        <section className="grid items-start gap-8 pb-8 lg:grid-cols-2 lg:gap-10">
          <SecurityGallery
            name={data.name}
            brandName={data.brandName}
            gallery={gallery}
            activeImage={activeImage}
            imageAlt={imageAlt}
            thumb={thumb}
            onThumb={setThumb}
            discount={discount}
          />

          <div>
            <h1 className={PDP_TITLE_CLASS}>{data.name}</h1>
            {data.shortDescription ? (
              <p className={`mt-3 ${SECTION_LEAD_CLASS}`}>{data.shortDescription}</p>
            ) : null}
            <div className="mt-4 flex flex-col gap-3 xl:flex-row xl:items-center xl:gap-3">
              <div className="w-max max-w-full shrink-0">
                <p className={PDP_PRICE_CLASS}>{formatVnd(variant.priceVnd * qty)}</p>
                {compare && compare > variant.priceVnd ? (
                  <p className={`mt-0.5 ${COMPARE_PRICE_CLASS}`}>{formatVnd(compare * qty)}</p>
                ) : null}
                {tiered ? (
                  <p className={`mt-1 ${CARD_META_CLASS}`}>
                    {formatVnd(variant.priceVnd)} / endpoint / năm × {qty}
                  </p>
                ) : null}
                <p className={`mt-1 ${CARD_META_CLASS}`}>Đã bao gồm VAT</p>
                {discount ? (
                  <span className={`mt-1 inline-flex rounded-md bg-accent-soft px-2 py-0.5 ${BADGE_CLASS} text-accent`}>
                    Tiết kiệm {discount}%
                  </span>
                ) : null}
              </div>
              {chips.length ? (
                <ul className="flex min-w-0 max-w-full flex-wrap gap-2 xl:flex-1 xl:border-l xl:border-border xl:pl-3">
                  {chips.map((chip) => (
                    <li
                      key={chip}
                      className={`rounded-full border border-border bg-white px-3 py-1 ${BODY_CLASS}`}
                    >
                      {chip}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>

            {tiered ? (
              <fieldset className="mt-5">
                <legend className={FORM_LABEL_CLASS}>Giá theo số lượng (mỗi endpoint, 1 năm)</legend>
                <ul className="mt-2 overflow-hidden rounded-xl border border-border">
                  {tiers.map(({ variant: tier, rule }) => {
                    const active = tier.id === variant.id && qtyValid;
                    return (
                      <li key={tier.id} className="border-b border-border last:border-b-0">
                        <button
                          type="button"
                          aria-pressed={active}
                          onClick={() => setQty(rule.min)}
                          className={`flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left ${TRANSITION_UI} focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent ${
                            active ? "bg-accent-soft" : "bg-white hover:bg-surface"
                          }`}
                        >
                          <span className={`${CARD_TITLE_CLASS} ${active ? "text-accent" : ""}`}>
                            {rule.min}–{rule.max} endpoint
                          </span>
                          <span className={CARD_PRICE_CLASS}>{formatVnd(tier.priceVnd)}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <p className={`mt-2 ${CARD_META_CLASS}`}>
                  Từ {EDR_ONLINE_MAX_NODES + 1} endpoint trở lên cần đăng ký dự án với nhà phân phối.{" "}
                  <Link href={quoteHref} className={LINK_ACCENT_CLASS}>
                    Gửi yêu cầu báo giá
                  </Link>
                </p>
              </fieldset>
            ) : (
            <fieldset className="mt-5">
              <legend className={FORM_LABEL_CLASS}>Chọn gói license</legend>
              <div className={`mt-2 grid gap-2 ${planChoices.length > 1 ? "sm:grid-cols-2" : ""}`}>
                {planChoices.map((choice) => {
                  const presented = resolveLicensePresentation({
                    product: data.licenseDefaults,
                    variant: choice,
                  });
                  const active = choice.id === variant.id;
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
                          {planTitle(choice, presented)}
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
            )}

            <div className="mt-4 grid gap-3 sm:grid-cols-[160px_1fr]">
              <div>
                <p className={FORM_LABEL_CLASS} id="security-qty-label">Số lượng</p>
                <div className="mt-2 inline-flex h-11 items-center overflow-hidden rounded-xl border border-border">
                  <button
                    type="button"
                    className="flex h-full w-10 items-center justify-center text-navy disabled:opacity-40"
                    disabled={qty <= qtyRule.min}
                    onClick={() => setQty(qty - 1)}
                    aria-label="Giảm số lượng"
                  >
                    −
                  </button>
                  {tiered ? (
                    <input
                      type="number"
                      inputMode="numeric"
                      min={qtyRule.min}
                      max={qtyRule.max}
                      value={qtyInput}
                      onChange={(event) => setQtyInput(event.target.value)}
                      onBlur={() => {
                        if (!qtyValid) setQty(Number.isFinite(parsedQty) ? parsedQty : qtyRule.min);
                      }}
                      aria-labelledby="security-qty-label"
                      aria-invalid={!qtyValid}
                      className={`h-full w-16 border-0 bg-transparent text-center outline-none ${FIELD_VALUE_NUM_CLASS}`}
                    />
                  ) : (
                    <span className={`min-w-8 text-center ${FIELD_VALUE_NUM_CLASS}`} aria-labelledby="security-qty-label">
                      {qty}
                    </span>
                  )}
                  <button
                    type="button"
                    className="flex h-full w-10 items-center justify-center text-navy disabled:opacity-40"
                    disabled={qty >= qtyRule.max}
                    onClick={() => setQty(qty + 1)}
                    aria-label="Tăng số lượng"
                  >
                    +
                  </button>
                </div>
                {tiered ? (
                  <p className={`mt-1.5 ${qtyValid ? CARD_META_CLASS : FORM_ERROR_CLASS}`}>
                    Từ {qtyRule.min} đến {qtyRule.max} endpoint
                  </p>
                ) : null}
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
              className={`mt-4 grid gap-3 ${cta.showSecondaryQuote && cta.secondaryLabel ? "sm:grid-cols-2" : ""}`}
              data-pdp-cta-primary={cta.primaryKind}
            >
              {cta.primaryKind === "BUY" ? (
                <button
                  type="button"
                  disabled={loading}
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
              {cta.showSecondaryQuote && cta.secondaryLabel ? (
                <Link href={quoteHref} className={`inline-flex h-12 w-full items-center justify-center rounded-xl border border-border ${CTA_LABEL_CLASS} text-navy ${TRANSITION_UI} hover:border-accent hover:text-accent`}>
                  {cta.secondaryLabel}
                </Link>
              ) : null}
            </div>
            <p className={`mt-3 text-center ${CARD_META_CLASS}`}>
              {cta.primaryKind === "BUY"
                ? "Thanh toán an toàn · Đơn hàng được ghi nhận ngay · Thông tin nhận theo hình thức của gói"
                : "Tư vấn thương mại · Phản hồi trong giờ làm việc"}
            </p>
          </div>
        </section>
      </div>

      <SecurityTrustBar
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
          <section
            id="tong-quan"
            className="scroll-mt-[9.25rem] grid items-start gap-6 py-8 lg:grid-cols-2"
          >
            <div>
              <h2 className={SUBSECTION_TITLE_CLASS}>Tổng quan sản phẩm</h2>
              {descriptionParts.leadHtml ? (
                <StaticPageHtml
                  body={descriptionParts.leadHtml}
                  className="security-pdp-prose mt-3 max-w-none"
                />
              ) : (
                <p className={`mt-3 ${BODY_MUTED_CLASS}`}>{data.shortDescription?.slice(0, 800)}</p>
              )}
              {descriptionParts.detailHtml ? (
                <a href="#mo-ta" className={`mt-4 inline-flex ${LINK_ACCENT_CLASS}`}>
                  Đọc mô tả chi tiết
                </a>
              ) : null}
            </div>
            <aside className="rounded-2xl border border-accent/25 bg-accent-soft p-5">
              <h3 className={CARD_TITLE_CLASS}>Gói đang chọn</h3>
              <p className={`mt-2 ${BODY_CLASS}`}>{planTitle(variant, license)}</p>
              <p className={`mt-1 ${CARD_PRICE_CLASS}`}>
                {formatVnd(variant.priceVnd)}
                {tiered ? " / endpoint / năm" : ""}
              </p>
              <dl className="mt-4 grid gap-3">
                {highlightRows.map((row) => (
                  <div key={row.label} className="flex items-start justify-between gap-3 border-t border-accent/15 pt-3">
                    <dt className={FORM_LABEL_CLASS}>{row.label}</dt>
                    <dd className={`text-right ${CARD_TITLE_CLASS}`}>{row.value}</dd>
                  </div>
                ))}
              </dl>
            </aside>
          </section>
        ) : null}

        {data.features.length ? (
          <section id="tinh-nang" className="scroll-mt-[9.25rem] py-8">
            <h2 className={SUBSECTION_TITLE_CLASS}>Tính năng nổi bật</h2>
            <ul className="mt-5 grid gap-x-6 gap-y-3 rounded-2xl border border-border bg-white p-5 md:grid-cols-2">
              {data.features.map((feature) => (
                <li key={feature} className="flex gap-3">
                  <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
                    <Check className="h-3.5 w-3.5" aria-hidden />
                  </span>
                  <span className={BODY_CLASS}>{feature}</span>
                </li>
              ))}
            </ul>
            <p className={`mt-4 rounded-r-xl border-l-4 border-accent/40 bg-surface px-4 py-3 ${BODY_MUTED_CLASS}`}>
              Phạm vi tính năng phụ thuộc phiên bản, hệ điều hành, khu vực và điều kiện license. Đối chiếu thông tin chính thức của nhà sản xuất trước khi mua.
            </p>
          </section>
        ) : null}

        {data.securityCompare ? (
          <section id="so-sanh" className="scroll-mt-[9.25rem] py-8">
            <h2 className={SUBSECTION_TITLE_CLASS}>So sánh phiên bản {data.brandName}</h2>
            <p className={`mt-2 ${SECTION_LEAD_CLASS}`}>
              Giá khởi điểm và các thông số khác nhau giữa những phiên bản đang bán.
            </p>
            {data.securityCompare.sharedFacts?.length ? (
              <p className={`mt-2 ${BODY_MUTED_CLASS}`}>
                Các phiên bản trong bảng dùng chung: {data.securityCompare.sharedFacts.join(" · ")}.
              </p>
            ) : null}
            <div className={`mt-5 overflow-hidden rounded-2xl border border-accent/30 bg-white ${ELEVATION_HAIRLINE}`}>
              <div className="overflow-x-auto">
                <table className="min-w-[720px] w-full border-collapse">
                  <thead>
                    <tr className="bg-navy text-white">
                      <th className={`px-4 py-3.5 text-left ${TABLE_CELL_CLASS} font-semibold !text-white`}>Hạng mục</th>
                      {data.securityCompare.columns.map((column) => (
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
                    {data.securityCompare.rows.map((row, rowIndex) => (
                      <tr key={row.label} className={rowIndex % 2 === 0 ? "bg-white" : "bg-surface"}>
                        <th className={`px-4 py-3.5 text-left ${TABLE_CELL_CLASS} font-semibold`}>{row.label}</th>
                        {row.values.map((value, index) => {
                          const featured = Boolean(data.securityCompare!.columns[index]?.featured);
                          const text = value === true ? "Có" : value === false ? "—" : value || "—";
                          return (
                            <td
                              key={`${row.label}-${data.securityCompare!.columns[index]?.slug ?? index}`}
                              className={`px-4 py-3.5 text-center ${row.label === "Giá từ" ? CARD_PRICE_CLASS : TABLE_CELL_CLASS} ${featured ? "bg-accent-soft font-semibold text-navy" : ""}`}
                            >
                              {text === "Có" || text === "Có*" ? (
                                <span className="inline-flex items-center justify-center gap-1">
                                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-accent text-white">
                                    <Check className="h-3.5 w-3.5" aria-label={text} />
                                  </span>
                                  {text === "Có*" ? <span className={CARD_META_CLASS}>*</span> : null}
                                </span>
                              ) : text === "—" ? (
                                <span className="text-muted">—</span>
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
            <div className="mt-4 grid gap-3 md:grid-cols-3">
              {data.securityCompare.columns.map((column) => (
                <article
                  key={column.slug}
                  className={`rounded-2xl border p-4 ${
                    column.featured ? "border-accent bg-accent-soft" : "border-border bg-white"
                  }`}
                >
                  <h3 className={CARD_TITLE_CLASS}>
                    <Link href={column.href} className="hover:text-accent">{column.name}</Link>
                  </h3>
                  <ul className="mt-3 grid gap-2">
                    {column.features.map((feature) => (
                      <li key={feature} className="flex gap-2">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />
                        <span className={BODY_CLASS}>{feature}</span>
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </section>
        ) : null}

        {specRows.length || systemRows.length || systemFromCms ? (
          <section id="thong-so" className="scroll-mt-[9.25rem] py-8">
            <h2 className={SUBSECTION_TITLE_CLASS}>Thông số gói đang chọn</h2>
            {highlightRows.length ? (
              <dl className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {highlightRows.map((row) => (
                  <div key={row.label} className="rounded-2xl border border-accent/20 bg-accent-soft px-4 py-4">
                    <dt className={FORM_LABEL_CLASS}>{row.label}</dt>
                    <dd className={`mt-1 ${BODY_CLASS} font-semibold`}>{row.value}</dd>
                  </div>
                ))}
              </dl>
            ) : null}
            {platformRows.length ? (
              <ul className="mt-4 flex flex-wrap gap-2">
                {platformRows.map((row) => (
                  <li
                    key={row.label}
                    className="inline-flex items-center gap-2 rounded-full border border-accent/25 bg-white px-3 py-1.5"
                  >
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-accent text-white">
                      <Check className="h-3 w-3" aria-hidden />
                    </span>
                    <span className={CARD_TITLE_CLASS}>{row.label}</span>
                    {row.value !== "Có" ? <span className={CARD_META_CLASS}>{row.value}</span> : null}
                  </li>
                ))}
              </ul>
            ) : null}
            <div className={`mt-4 grid items-start gap-4 ${pairSpecColumns ? "lg:grid-cols-2" : ""}`}>
              {detailRows.length ? (
                <SpecTable title="Chi tiết bản quyền" rows={detailRows} />
              ) : null}
              {systemRows.length ? (
                <SpecTable title="Yêu cầu hệ thống" rows={systemRows} />
              ) : systemFromCms ? (
                <article className={`overflow-hidden rounded-2xl border border-border bg-white ${ELEVATION_HAIRLINE}`}>
                  <h3 className={`border-b border-border bg-navy px-4 py-3 ${CARD_TITLE_CLASS} !text-white`}>
                    Yêu cầu hệ thống
                  </h3>
                  <div className="px-4 py-4">
                    <StaticPageHtml
                      body={systemFromCms}
                      className="security-pdp-prose blog-prose pdp-prose max-w-none"
                    />
                  </div>
                </article>
              ) : null}
            </div>
            {capabilityRows.length ? (
              <div className="mt-4">
                <SpecTable title="Tính năng trong thông số" rows={capabilityRows} columns={2} />
              </div>
            ) : null}
          </section>
        ) : null}

        <section id="kich-hoat" className="scroll-mt-[9.25rem] rounded-2xl bg-surface px-5 py-8 md:px-7">
          <h2 className={SUBSECTION_TITLE_CLASS}>Hướng dẫn mua và kích hoạt</h2>
          {guideSteps.length ? (
            <ol className="mt-5 grid gap-3 md:grid-cols-2">
              {guideSteps.map((step, index) => (
                <li key={step.title} className="rounded-xl border border-border bg-white p-4">
                  <p className={`${BADGE_CLASS} text-accent`}>{String(index + 1).padStart(2, "0")}</p>
                  <h3 className={`mt-2 ${CARD_TITLE_CLASS}`}>{step.title}</h3>
                  {step.bodyHtml ? (
                    <StaticPageHtml body={step.bodyHtml} className="security-pdp-prose blog-prose pdp-prose mt-2 max-w-none" />
                  ) : null}
                </li>
              ))}
            </ol>
          ) : hasHtmlContent(data.usageGuideHtml) ? (
            <div className="mt-5">
              <StaticPageHtml
                body={demoteSecurityCmsHeadings(data.usageGuideHtml)}
                className="security-pdp-prose blog-prose pdp-prose max-w-none"
              />
            </div>
          ) : (
            <ol className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { title: "Đặt hàng", body: "Chọn gói license và thanh toán trên KEYON." },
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
              ].map((step, index) => (
                <li key={step.title} className="rounded-xl border border-border bg-white p-4">
                  <p className={`${BADGE_CLASS} text-accent`}>0{index + 1}</p>
                  <h3 className={`mt-2 ${CARD_TITLE_CLASS}`}>{step.title}</h3>
                  <p className={`mt-1 ${BODY_MUTED_CLASS}`}>{step.body}</p>
                </li>
              ))}
            </ol>
          )}
        </section>

        {descriptionParts.detailHtml ? (
          <section id="mo-ta" className="scroll-mt-[9.25rem] py-8">
            <h2 className={SUBSECTION_TITLE_CLASS}>Mô tả chi tiết</h2>
            <div className={`relative mt-5 overflow-hidden rounded-2xl border border-border bg-white p-5 ${descOpen ? "" : "max-h-80"}`}>
              <StaticPageHtml
                body={descriptionParts.detailHtml}
                className="security-pdp-prose blog-prose pdp-prose max-w-none"
              />
            </div>
            <button
              type="button"
              className={`mt-4 ${LINK_ACCENT_CLASS}`}
              aria-expanded={descOpen}
              onClick={() => setDescOpen((open) => !open)}
            >
              {descOpen ? "Thu gọn mô tả" : "Xem toàn bộ mô tả"}
            </button>
          </section>
        ) : null}

        {faqItems.length ? (
          <section id="faq" className="scroll-mt-[9.25rem] py-8">
            <h2 className={SUBSECTION_TITLE_CLASS}>Câu hỏi thường gặp</h2>
            <div className="mt-4 grid gap-4 lg:grid-cols-2 lg:gap-5">
              <FaqAccordion items={faqItems.slice(0, Math.ceil(faqItems.length / 2))} />
              {faqItems.length > 1 ? (
                <FaqAccordion items={faqItems.slice(Math.ceil(faqItems.length / 2))} />
              ) : null}
            </div>
            {data.faqs.length > faqItems.length ? (
              <Link href="/faq" className={`mt-4 inline-flex ${LINK_ACCENT_CLASS}`}>
                Xem tất cả câu hỏi
              </Link>
            ) : null}
          </section>
        ) : null}

        {related.length ? (
          <section className="py-8">
            <div className="mb-4 flex items-end justify-between gap-3">
              <h2 className={SUBSECTION_TITLE_CLASS}>
                {relatedAllSecurity ? "Sản phẩm bảo mật liên quan" : "Sản phẩm liên quan"}
              </h2>
              <Link href={relatedAllSecurity ? "/categories/security" : "/products"} className={LINK_ACCENT_CLASS}>
                {relatedAllSecurity ? "Xem tất cả sản phẩm bảo mật →" : "Xem tất cả →"}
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
            <h2 className={`${SUBSECTION_TITLE_CLASS} !text-white`}>Cần tư vấn giải pháp bảo mật phù hợp?</h2>
            <p className={`mt-2 ${BODY_CLASS} !text-white/80`}>
              KEYON hỗ trợ chọn đúng license theo số thiết bị, thời hạn và nền tảng đang dùng.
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
            <p className={`truncate ${CARD_META_CLASS}`}>{planTitle(variant, license)}</p>
          </div>
          <p className={CARD_PRICE_CLASS}>{formatVnd(variant.priceVnd * qty)}</p>
          {cta.primaryKind === "BUY" ? (
            <button
              type="button"
              disabled={loading}
              onClick={checkout}
              className={`inline-flex h-11 shrink-0 items-center justify-center rounded-xl bg-accent px-4 ${CTA_LABEL_CLASS} text-white disabled:opacity-50`}
            >
              {loading ? "Đang tạo…" : "Thanh toán ngay"}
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

function SpecValue({ value }: { value: string }) {
  if (isSecurityAffirmative(value)) {
    return (
      <span className="inline-flex items-center gap-1">
        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-accent text-white">
          <Check className="h-3.5 w-3.5" aria-label={value} />
        </span>
        {value === "Có*" ? <span className={CARD_META_CLASS}>*</span> : null}
      </span>
    );
  }
  return <span className={value === "Unlimited" || value === "24/7" ? CARD_PRICE_CLASS : undefined}>{value}</span>;
}

function SpecTable({
  title,
  rows,
  columns = 1,
}: {
  title: string;
  rows: Array<{ label: string; value: string }>;
  columns?: 1 | 2;
}) {
  return (
    <article className={`overflow-hidden rounded-2xl border border-accent/25 bg-white ${ELEVATION_HAIRLINE}`}>
      <h3 className={`bg-navy px-4 py-3 ${CARD_TITLE_CLASS} !text-white`}>{title}</h3>
      {columns === 2 ? (
        <ul className="grid md:grid-cols-2">
          {rows.map((row, index) => (
            <li
              key={row.label}
              className={`flex items-center justify-between gap-3 border-b border-border px-4 py-3 ${
                Math.floor(index / 2) % 2 === 0 ? "bg-white" : "bg-surface"
              }`}
            >
              <span className={`${TABLE_CELL_CLASS} font-medium`}>{row.label}</span>
              <SpecValue value={row.value} />
            </li>
          ))}
        </ul>
      ) : (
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
                <td className={`px-4 py-3 ${TABLE_CELL_CLASS}`}>
                  <SpecValue value={row.value} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </article>
  );
}

function SecurityGallery({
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
        <div className="mt-3 flex gap-2 overflow-x-auto">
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
      ) : null}
    </div>
  );
}

function SecurityTrustBar({
  receiveLabel,
  receiveKind,
  deliveryLabel,
}: {
  receiveLabel: string;
  receiveKind: "key" | "account" | "activation";
  deliveryLabel: string;
}) {
  const items = [
    { icon: ShieldCheck, title: "Bản quyền chính hãng", body: "Gói được ghi rõ trước khi thanh toán." },
    { icon: CreditCard, title: "Thanh toán an toàn", body: "Mỗi lần mua là một giao dịch riêng." },
    {
      icon: PackageCheck,
      title: receiveHandoffTitle(receiveKind),
      body: `${receiveLabel} · ${deliveryLabel} sau khi xác nhận thanh toán`,
    },
    { icon: Headphones, title: "Hỗ trợ tiếng Việt", body: "Tư vấn chọn gói và kích hoạt." },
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

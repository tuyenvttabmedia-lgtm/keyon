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
import {
  demoteSecurityCmsHeadings,
  securitySeatSortValue,
} from "@/storefront/lib/security-pdp";
import {
  buildPdpQuoteHref,
  resolvePdpCta,
} from "@/storefront/lib/pdp-cta";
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
  CTA_COMPACT_CLASS,
  CTA_LABEL_CLASS,
  FIELD_VALUE_CLASS,
  FIELD_VALUE_NUM_CLASS,
  FORM_ERROR_CLASS,
  FORM_LABEL_CLASS,
  INPUT_TEXT_CLASS,
  LINK_ACCENT_CLASS,
  OVERLINE_CLASS,
  PDP_PRICE_CLASS,
  PDP_TITLE_CLASS,
  SECTION_LEAD_CLASS,
  SECTION_TITLE_CLASS,
  SUBSECTION_TITLE_CLASS,
  TABLE_CELL_CLASS,
  TABLE_HEADER_CLASS,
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
  if (license.channelLabel) rows.push({ label: "Loại bản quyền", value: license.channelLabel });
  if (license.termLabel) rows.push({ label: "Thời hạn", value: license.termLabel });
  if (license.seats) rows.push({ label: "Số thiết bị", value: license.seats });
  if (license.platformLabels.length) {
    rows.push({ label: "Nền tảng", value: license.platformLabels.join(", ") });
  }
  if (license.languageLabel) rows.push({ label: "Ngôn ngữ", value: license.languageLabel });
  if (license.activationLabel) rows.push({ label: "Kích hoạt", value: license.activationLabel });
  rows.push({ label: "Hình thức nhận", value: variant.receiveLabel });
  if (license.regionLabel) rows.push({ label: "Khu vực", value: license.regionLabel });
  for (const row of data.specs) {
    if (rows.some((item) => item.label.toLowerCase() === row.label.toLowerCase())) continue;
    rows.push(row);
  }
  return rows;
}

export function SecurityPdpView({ data }: { data: PdpProductData }) {
  const router = useRouter();
  const emailRef = useRef<HTMLInputElement>(null);
  const [variantId, setVariantId] = useState(data.initialVariantId);
  const [qty, setQty] = useState(1);
  const [thumb, setThumb] = useState(0);
  const [email, setEmail] = useState(data.defaultEmail);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [descOpen, setDescOpen] = useState(false);

  const variant = useMemo(
    () => data.variants.find((item) => item.id === variantId) ?? data.variants[0]!,
    [data.variants, variantId],
  );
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
  const overviewImage = gallery[1] ?? gallery[0] ?? null;
  const compare = variant.compareAtPriceVnd;
  const discount = variant.discountPercent;
  const emailReady = data.loggedIn || Boolean(email.trim());
  const specRows = licenseRows(data, variant, license);
  const systemRows = data.systemSpecs;
  const related = data.related.filter((item) => item.categoryId === "security").slice(0, 4);

  const sections = [
    { id: "tong-quan", label: "Tổng quan", show: hasHtmlContent(data.description) || Boolean(data.shortDescription) },
    { id: "tinh-nang", label: "Tính năng", show: data.features.length > 0 },
    { id: "so-sanh", label: "So sánh phiên bản", show: Boolean(data.securityCompare) },
    { id: "thong-so", label: "Thông số", show: specRows.length > 0 || systemRows.length > 0 },
    { id: "kich-hoat", label: "Hướng dẫn", show: true },
    { id: "faq", label: "FAQ", show: data.faqs.length > 0 },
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

  async function checkout() {
    if (!variant.canBuy) return;
    if (!emailReady) {
      setError("Vui lòng nhập email nhận license.");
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
      className="bg-white pb-28 md:pb-12"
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

        <section className="grid items-start gap-8 pb-8 lg:grid-cols-2 lg:gap-12">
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
            <div className="flex flex-wrap items-center gap-2">
              <p className={`${OVERLINE_CLASS} text-accent`}>{data.categoryLabel}</p>
              <span className={`rounded-full bg-accent-soft px-2.5 py-1 ${BADGE_CLASS} text-accent`}>
                Bản quyền chính hãng
              </span>
            </div>
            <h1 className={`mt-3 ${PDP_TITLE_CLASS}`}>{data.name}</h1>
            {data.shortDescription ? (
              <p className={`mt-3 ${SECTION_LEAD_CLASS}`}>{data.shortDescription}</p>
            ) : null}
            {chips.length ? (
              <ul className="mt-4 flex flex-wrap gap-2">
                {chips.map((chip) => (
                  <li
                    key={chip}
                    className={`rounded-full border border-border bg-white px-3 py-1 ${CARD_META_CLASS} text-navy`}
                  >
                    {chip}
                  </li>
                ))}
              </ul>
            ) : null}

            <div className="mt-5 flex flex-wrap items-end gap-3">
              <p className={PDP_PRICE_CLASS}>{formatVnd(variant.priceVnd * qty)}</p>
              {compare && compare > variant.priceVnd ? (
                <p className={`pb-1 ${COMPARE_PRICE_CLASS}`}>{formatVnd(compare * qty)}</p>
              ) : null}
              {discount ? (
                <span className={`mb-1 rounded-md bg-accent-soft px-2 py-0.5 ${BADGE_CLASS} text-accent`}>
                  Tiết kiệm {discount}%
                </span>
              ) : null}
            </div>
            <p className={`mt-1 ${CARD_META_CLASS}`}>Đã bao gồm VAT</p>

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
                      <span className={`mt-1 block ${CARD_PRICE_CLASS}`}>{formatVnd(choice.priceVnd)}</span>
                      {choice.discountPercent ? (
                        <span className={`mt-1 block ${CARD_META_CLASS}`}>Tiết kiệm {choice.discountPercent}%</span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div className="mt-4 grid gap-3 sm:grid-cols-[120px_1fr]">
              <div>
                <p className={FORM_LABEL_CLASS} id="security-qty-label">Số lượng</p>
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
                  <span className={`min-w-8 text-center ${FIELD_VALUE_NUM_CLASS}`} aria-labelledby="security-qty-label">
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
                  <span className={FORM_LABEL_CLASS}>Email nhận license</span>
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
                ? "Thanh toán an toàn · Đơn hàng được ghi nhận ngay · License giao theo hình thức nhận của gói"
                : "Tư vấn thương mại · Phản hồi trong giờ làm việc"}
            </p>
          </div>
        </section>
      </div>

      <SecurityTrustBar receiveLabel={variant.receiveLabel} deliveryLabel={variant.deliveryLabel} />

      <div className="home-container">
        {sections.length ? (
          <nav
            aria-label="Mục nội dung sản phẩm"
            className={`sticky top-[64px] z-20 -mx-4 flex gap-6 overflow-x-auto border-b border-border bg-white/95 px-4 backdrop-blur sm:top-[72px] lg:top-[82px] ${Z_STICKY}`}
          >
            {sections.map((section) => (
              <a
                key={section.id}
                href={`#${section.id}`}
                className={`whitespace-nowrap border-b-2 border-transparent py-3.5 ${CTA_COMPACT_CLASS} text-muted hover:border-accent hover:text-accent`}
              >
                {section.label}
              </a>
            ))}
          </nav>
        ) : null}

        {hasHtmlContent(data.description) || data.shortDescription ? (
          <section
            id="tong-quan"
            className={`scroll-mt-36 grid items-start gap-8 py-10 ${descOpen ? "" : "lg:grid-cols-2"}`}
          >
            <div>
              <p className={`${OVERLINE_CLASS} text-accent`}>Tổng quan sản phẩm</p>
              <h2 className={`mt-2 ${SECTION_TITLE_CLASS}`}>Tổng quan {data.name}</h2>
              {data.shortDescription ? (
                <p className={`mt-3 ${BODY_MUTED_CLASS}`}>{data.shortDescription}</p>
              ) : null}
              {data.features.length ? (
                <ul className="mt-5 space-y-3">
                  {data.features.slice(0, 3).map((feature) => (
                    <li key={feature} className="flex gap-3">
                      <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
                        <Check className="h-3.5 w-3.5" aria-hidden />
                      </span>
                      <span className={BODY_CLASS}>{feature}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
              {hasHtmlContent(data.description) ? (
                <div className="mt-5">
                  <div className={descOpen ? undefined : "max-h-48 overflow-hidden"}>
                    <StaticPageHtml
                      body={demoteSecurityCmsHeadings(data.description)}
                      className="blog-prose pdp-prose max-w-none"
                    />
                  </div>
                  <button
                    type="button"
                    className={`mt-4 ${LINK_ACCENT_CLASS}`}
                    aria-expanded={descOpen}
                    onClick={() => setDescOpen((open) => !open)}
                  >
                    {descOpen ? "Thu gọn nội dung" : "Xem thêm nội dung"}
                  </button>
                </div>
              ) : null}
            </div>
            {overviewImage && !descOpen ? (
              <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-border bg-surface">
                <Image
                  src={overviewImage}
                  alt={`${data.name} — hình sản phẩm`}
                  fill
                  className="object-contain p-6"
                  sizes="(min-width: 1024px) 520px, 100vw"
                />
              </div>
            ) : null}
          </section>
        ) : null}

        {data.features.length ? (
          <section id="tinh-nang" className="scroll-mt-36 py-8">
            <p className={`${OVERLINE_CLASS} text-accent`}>Tính năng sản phẩm</p>
            <h2 className={`mt-2 ${SECTION_TITLE_CLASS}`}>Tính năng nổi bật của {data.name}</h2>
            <div className="mt-5 grid gap-3 md:grid-cols-2">
              {data.features.map((feature, index) => (
                <article
                  key={feature}
                  className={`rounded-2xl border border-border bg-white p-5 ${ELEVATION_HAIRLINE} ${index === data.features.length - 1 && data.features.length % 2 === 1 ? "md:col-span-2" : ""}`}
                >
                  <div className="flex gap-3">
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                      <ShieldCheck className="h-5 w-5" aria-hidden />
                    </span>
                    <h3 className={CARD_TITLE_CLASS}>{feature}</h3>
                  </div>
                </article>
              ))}
            </div>
            <p className={`mt-4 rounded-r-xl border-l-4 border-accent/40 bg-surface px-4 py-3 ${CARD_META_CLASS}`}>
              Phạm vi tính năng phụ thuộc phiên bản, hệ điều hành, khu vực và điều kiện license. Đối chiếu thông tin chính thức của nhà sản xuất trước khi mua.
            </p>
          </section>
        ) : null}

        {data.features.length >= 3 ? (
          <section className="my-4 rounded-2xl bg-surface px-5 py-8 md:px-7">
            <p className={`${OVERLINE_CLASS} text-accent`}>Theo thông tin sản phẩm</p>
            <h2 className={`mt-2 ${SECTION_TITLE_CLASS}`}>Các lớp bảo vệ được nêu trên trang này</h2>
            <div className="mt-5 grid gap-3 md:grid-cols-3">
              {data.features.slice(0, 3).map((feature, index) => (
                <article key={feature} className="rounded-xl border border-border bg-white p-4">
                  <p className={`${BADGE_CLASS} text-accent`}>0{index + 1}</p>
                  <h3 className={`mt-3 ${CARD_TITLE_CLASS}`}>{feature}</h3>
                </article>
              ))}
            </div>
          </section>
        ) : null}

        {data.securityCompare ? (
          <section id="so-sanh" className="scroll-mt-36 py-8">
            <p className={`${OVERLINE_CLASS} text-accent`}>Chọn đúng phiên bản</p>
            <h2 className={`mt-2 ${SECTION_TITLE_CLASS}`}>So sánh các phiên bản {data.brandName}</h2>
            <p className={`mt-2 ${SECTION_LEAD_CLASS}`}>
              Bảng chỉ hiện giá, thời hạn, số thiết bị và các thông số mà mọi phiên bản đang so sánh đều có trên catalog KEYON.
            </p>
            <div className="mt-5 overflow-x-auto rounded-2xl border border-border">
              <table className="min-w-full border-collapse">
                <thead className="bg-surface">
                  <tr>
                    <th className={`px-4 py-3 text-left ${TABLE_HEADER_CLASS}`}>Hạng mục</th>
                    {data.securityCompare.columns.map((column) => (
                      <th
                        key={column.slug}
                        className={`px-4 py-3 text-center ${TABLE_HEADER_CLASS} ${column.featured ? "bg-accent-soft text-accent" : ""}`}
                      >
                        <Link href={column.href} className="hover:underline">{column.name}</Link>
                        {column.featured ? <span className="mt-1 block">Đang xem</span> : null}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.securityCompare.rows.map((row) => (
                    <tr key={row.label} className="border-t border-border">
                      <th className={`px-4 py-3 text-left font-medium ${TABLE_CELL_CLASS}`}>{row.label}</th>
                      {row.values.map((value, index) => (
                        <td
                          key={`${row.label}-${data.securityCompare!.columns[index]?.slug ?? index}`}
                          className={`px-4 py-3 text-center ${TABLE_CELL_CLASS} ${data.securityCompare!.columns[index]?.featured ? "bg-accent-soft/60" : ""}`}
                        >
                          {value === true ? "Có" : value === false ? "—" : value || "—"}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}

        {specRows.length || systemRows.length ? (
          <section id="thong-so" className="scroll-mt-36 py-8">
            <p className={`${OVERLINE_CLASS} text-accent`}>Thông tin license</p>
            <h2 className={`mt-2 ${SECTION_TITLE_CLASS}`}>
              {systemRows.length ? "Thông tin bản quyền và yêu cầu hệ thống" : "Thông tin bản quyền"}
            </h2>
            <div className={`mt-5 grid gap-4 ${specRows.length && systemRows.length ? "lg:grid-cols-2" : ""}`}>
              {specRows.length ? (
                <article className="rounded-2xl border border-border bg-white p-5">
                  <h3 className={SUBSECTION_TITLE_CLASS}>Thông tin bản quyền</h3>
                  <dl className="mt-3 divide-y divide-border">
                    {specRows.map((row) => (
                      <div key={row.label} className="grid grid-cols-2 gap-3 py-2.5">
                        <dt className={CARD_META_CLASS}>{row.label}</dt>
                        <dd className={`text-right ${FIELD_VALUE_CLASS}`}>{row.value}</dd>
                      </div>
                    ))}
                  </dl>
                </article>
              ) : null}
              {systemRows.length ? (
                <article className="rounded-2xl border border-border bg-white p-5">
                  <h3 className={SUBSECTION_TITLE_CLASS}>Yêu cầu hệ thống</h3>
                  <dl className="mt-3 divide-y divide-border">
                    {systemRows.map((row) => (
                      <div key={row.label} className="grid grid-cols-2 gap-3 py-2.5">
                        <dt className={CARD_META_CLASS}>{row.label}</dt>
                        <dd className={`text-right ${FIELD_VALUE_CLASS}`}>{row.value}</dd>
                      </div>
                    ))}
                  </dl>
                </article>
              ) : null}
            </div>
          </section>
        ) : null}

        <section id="kich-hoat" className="scroll-mt-36 rounded-2xl bg-surface px-5 py-8 md:px-7">
          <p className={`${OVERLINE_CLASS} text-accent`}>Bắt đầu sử dụng</p>
          <h2 className={`mt-2 ${SECTION_TITLE_CLASS}`}>Hướng dẫn mua và kích hoạt license</h2>
          {hasHtmlContent(data.usageGuideHtml) ? (
            <div className="mt-5">
              <StaticPageHtml
                body={demoteSecurityCmsHeadings(data.usageGuideHtml)}
                className="blog-prose pdp-prose max-w-none"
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
                  <p className={`mt-1 ${CARD_META_CLASS}`}>{step.body}</p>
                </li>
              ))}
            </ol>
          )}
        </section>

        {data.faqs.length ? (
          <section id="faq" className="scroll-mt-36 grid gap-6 py-10 lg:grid-cols-[minmax(0,280px)_1fr] lg:items-start">
            <div>
              <p className={`${OVERLINE_CLASS} text-accent`}>Hỗ trợ khách hàng</p>
              <h2 className={`mt-2 ${SECTION_TITLE_CLASS}`}>Câu hỏi thường gặp về {data.name}</h2>
            </div>
            <FaqAccordion items={data.faqs} />
          </section>
        ) : null}

        {related.length ? (
          <section className="py-8">
            <div className="mb-4 flex items-end justify-between gap-3">
              <div>
                <p className={`${OVERLINE_CLASS} text-accent`}>Cùng danh mục</p>
                <h2 className={`mt-2 ${SECTION_TITLE_CLASS}`}>Sản phẩm bảo mật liên quan</h2>
              </div>
              <Link href="/categories/security" className={LINK_ACCENT_CLASS}>
                Xem tất cả sản phẩm bảo mật →
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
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
            <p className={`${OVERLINE_CLASS} text-accent`}>KEYON đồng hành cùng bạn</p>
            <h2 className={`mt-2 ${SECTION_TITLE_CLASS} !text-white`}>Cần tư vấn giải pháp bảo mật phù hợp?</h2>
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
    <div>
      <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-border bg-[radial-gradient(ellipse_at_center,#e7f8f7_0%,#f7fbfc_62%,#ffffff_100%)]">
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
  deliveryLabel,
}: {
  receiveLabel: string;
  deliveryLabel: string;
}) {
  const items = [
    { icon: ShieldCheck, title: "Bản quyền chính hãng", body: "Gói license được ghi rõ trước khi thanh toán." },
    { icon: CreditCard, title: "Thanh toán an toàn", body: "Mỗi lần mua là một giao dịch riêng." },
    {
      icon: PackageCheck,
      title: "Giao license rõ ràng",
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
              <p className={`mt-1 ${CARD_META_CLASS}`}>{item.body}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Cloud,
  CreditCard,
  HardDrive,
  Headphones,
} from "lucide-react";
import { ShopProductCard } from "@/storefront/components/shop/ShopProductCard";
import { formatVnd } from "@/storefront/components/shop/shop-utils";
import { FaqAccordion } from "@/storefront/components/FaqAccordion";
import { StaticPageHtml } from "@/storefront/components/StaticPageHtml";
import { trackViewItem } from "@/storefront/lib/analytics";
import { hasHtmlContent } from "@/storefront/lib/pdp-info";
import {
  demoteSecurityCmsHeadings,
  extractSecurityHeadingSection,
  isSecurityAffirmative,
  limitSecurityOverview,
  parseSecurityGuideSteps,
  splitSecurityDescription,
} from "@/storefront/lib/security-pdp";
import {
  BACKUP_SERVICE_HREF,
  BACKUP_SERVICE_LABEL,
  backupAffirmativePlanFeatures,
  backupDetailHtml,
  backupDetailWithoutPulledSections,
  backupFallbackGuideHtml,
  backupFeatureParts,
  backupPlanName,
  backupPlainTextLength,
  backupPriceCycle,
  backupStorage,
  backupTermLabel,
  backupTermMonths,
  backupWorkload,
  buildBackupPlanCompare,
  isBackupAffirmative,
  isBackupNegative,
  isBackupPurchaseGuideTitle,
  isBackupSystemSpecLabel,
} from "@/storefront/lib/backup-pdp";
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
  OVERLINE_CLASS,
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

function selectedPlanRows(
  data: PdpProductData,
  variant: PdpVariantOption,
): Array<{ label: string; value: string }> {
  const rows = variant.planSpecs.map((row) => ({ ...row }));
  const has = (pattern: RegExp) => rows.some((row) => pattern.test(row.label));
  const term = backupTermLabel(variant.licenseTerm);
  if (term && !has(/thời hạn|chu kỳ/i)) rows.push({ label: "Thời hạn", value: term });
  if (variant.slaPromise?.trim() && !has(/hỗ trợ|sla/i)) {
    rows.push({ label: "Hỗ trợ", value: variant.slaPromise.trim() });
  }
  if (!has(/hình thức nhận/i)) rows.push({ label: "Hình thức nhận", value: variant.receiveLabel });
  if (!has(/xử lý|provisioning|giao/i)) rows.push({ label: "Xử lý đơn", value: variant.deliveryLabel });
  for (const row of data.specs) {
    const label = row.label.toLowerCase();
    if (
      label === "thương hiệu" ||
      label === "hãng" ||
      label === "sản phẩm" ||
      label === "danh mục" ||
      label === "gói" ||
      isBackupSystemSpecLabel(row.label)
    ) {
      continue;
    }
    if (rows.some((item) => item.label.toLowerCase() === label)) continue;
    rows.push({ label: row.label, value: row.value });
  }
  return rows;
}

function planGroups(variants: PdpVariantOption[]) {
  const order: string[] = [];
  const map = new Map<string, PdpVariantOption[]>();
  for (const variant of variants) {
    const key = backupPlanName(variant.name);
    const list = map.get(key);
    if (list) list.push(variant);
    else {
      map.set(key, [variant]);
      order.push(key);
    }
  }
  return order.map((key) => {
    const items = map.get(key)!;
    const monthly =
      items.find((item) => item.licenseTerm === "1_MONTH") ??
      items.slice().sort((a, b) => a.priceVnd - b.priceVnd)[0]!;
    return { key, monthly, items };
  });
}

export function BackupPdpView({ data }: { data: PdpProductData }) {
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

  const buyLabel = cta.primaryLabel;
  const consultLabel = cta.secondaryLabel;
  const gallery = data.galleryUrls;
  const activeImage = gallery[Math.min(thumb, Math.max(gallery.length - 1, 0))] ?? null;
  const imageAlt = `${data.name}${variant.name ? ` — ${variant.name}` : ""}`;
  const compareAt = variant.compareAtPriceVnd;
  const discount = variant.discountPercent;
  const emailReady = data.loggedIn || Boolean(email.trim());
  const planName = backupPlanName(variant.name);
  const termLabel = backupTermLabel(variant.licenseTerm);
  const cycle = backupPriceCycle(variant.licenseTerm);
  const months = backupTermMonths(variant.licenseTerm);
  const workload = backupWorkload(variant.planSpecs);
  const storage = backupStorage(variant.planSpecs);
  const planFit = variant.planFit?.trim() || "";
  const planCompare = useMemo(
    () => buildBackupPlanCompare(data.variants, variant.id),
    [data.variants, variant.id],
  );
  const groups = useMemo(() => planGroups(data.variants), [data.variants]);
  const selectedGroup = groups.find((group) => group.items.some((item) => item.id === variant.id));
  const termChoices = (selectedGroup?.items ?? [])
    .slice()
    .sort((a, b) => backupTermMonths(a.licenseTerm) - backupTermMonths(b.licenseTerm));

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
    for (const row of filled(data.specs.filter((item) => isBackupSystemSpecLabel(item.label)))) {
      if (!merged.some((item) => item.label.toLowerCase() === row.label.toLowerCase())) merged.push(row);
    }
    return merged;
  })();
  const specRows = selectedPlanRows(data, variant);
  const highlightRows = [
    workload ? { label: "Workload", value: workload } : null,
    storage ? { label: "Backup storage", value: storage } : null,
    termLabel ? { label: "Thời hạn", value: termLabel } : null,
    planFit ? { label: "Phù hợp với", value: planFit } : null,
  ].filter((row): row is { label: string; value: string } => Boolean(row));
  const highlightLabels = new Set(highlightRows.map((row) => row.label.toLowerCase()));
  const detailRows = specRows.filter((row) => !highlightLabels.has(row.label.toLowerCase()));
  const chips = [termLabel, workload, storage].filter((item): item is string => Boolean(item));
  const guideSteps = useMemo(
    () => (hasHtmlContent(data.usageGuideHtml) ? parseSecurityGuideSteps(data.usageGuideHtml) : []),
    [data.usageGuideHtml],
  );
  const purchaseGuideSteps = guideSteps.filter((step) => isBackupPurchaseGuideTitle(step.title));
  const managed = cta.primaryKind === "MANAGED_CONTACT";
  const guideFromDescription = hasHtmlContent(data.usageGuideHtml)
    ? ""
    : extractSecurityHeadingSection(data.description, /hướng dẫn|quy trình đăng ký|quy trình triển khai/i);
  const guideHtml = hasHtmlContent(data.usageGuideHtml)
    ? data.usageGuideHtml
    : guideFromDescription || backupFallbackGuideHtml(data.name, managed);
  const detailSupplement = backupDetailHtml({
    name: data.name,
    planName,
    termLabel,
    workload,
    storage,
    planFit: planFit || null,
    receiveLabel: variant.receiveLabel,
    deliveryLabel: variant.deliveryLabel,
    managed,
  });
  const detailHtml = `${backupDetailWithoutPulledSections(descriptionParts.detailHtml)}${detailSupplement}`;
  const detailLong = backupPlainTextLength(detailHtml) > 1800;
  const buyBlurb =
    variant.planSummary?.trim() ||
    data.shortDescription ||
    `${data.name}. Đối chiếu workload, backup storage và thời hạn của gói trước khi đăng ký.`;
  const related = data.related.filter((item) => item.categoryId === "backup").slice(0, 4);
  const categoryHref = `/categories/${data.categoryId}`;
  const visibleFeatures = data.features.map(backupFeatureParts).filter((item) => item.title);
  const overviewPoints = visibleFeatures.slice(0, 6);
  const lineTotal = variant.priceVnd * qty;

  const sections = [
    {
      id: "tong-quan",
      label: "Tổng quan",
      show: Boolean(descriptionParts.leadHtml) || Boolean(data.shortDescription),
    },
    { id: "tinh-nang", label: "Tính năng", show: visibleFeatures.length > 0 },
    { id: "so-sanh", label: "So sánh gói", show: Boolean(planCompare) || Boolean(data.backupCompare) },
    { id: "pham-vi", label: "Phạm vi gói", show: specRows.length > 0 },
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

  function choosePlan(groupKey: string) {
    const group = groups.find((item) => item.key === groupKey);
    if (!group) return;
    const next =
      group.items.find((item) => item.licenseTerm === variant.licenseTerm) ?? group.monthly;
    selectVariant(next.id);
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
    if (!emailReady) {
      setError("Vui lòng nhập email nhận tài khoản.");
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
      className="bg-white pb-20 md:pb-0"
      data-pdp-template="backup"
      data-pdp-mode={data.pdpMode}
      data-pdp-cta={cta.primaryKind}
    >
      <div className="home-container">
        <nav aria-label="Breadcrumb" className={`flex flex-wrap items-center gap-2 py-4 ${BREADCRUMB_CLASS}`}>
          <Link href="/" className="hover:text-accent">Trang chủ</Link>
          <span aria-hidden>/</span>
          <Link href="/products" className="hover:text-accent">Sản phẩm</Link>
          <span aria-hidden>/</span>
          <Link href={categoryHref} className="hover:text-accent">{data.categoryLabel}</Link>
          <span aria-hidden>/</span>
          <span className={BREADCRUMB_CURRENT_CLASS}>{data.name}</span>
        </nav>

        <section className="grid items-start gap-8 pb-8 lg:grid-cols-2 lg:items-stretch lg:gap-x-10 lg:gap-y-8">
          <div className="min-w-0">
            <BackupGallery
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

          <div className="flex min-w-0 flex-col">
            <p className={`inline-flex rounded-full bg-accent-soft px-3 py-1 ${BADGE_CLASS} text-accent`}>
              {data.categoryLabel}
            </p>
            <h1 className={`mt-3 ${PDP_TITLE_CLASS}`}>{data.name}</h1>
            {buyBlurb ? <p className={`mt-3 ${SECTION_LEAD_CLASS}`}>{buyBlurb}</p> : null}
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
              <p className={PDP_PRICE_CLASS}>
                {formatVnd(lineTotal)}
                {cycle && qty === 1 ? <span className={`ml-1 ${CARD_META_CLASS}`}>{cycle}</span> : null}
              </p>
              {compareAt && compareAt > variant.priceVnd ? (
                <p className={`mt-0.5 ${COMPARE_PRICE_CLASS}`}>{formatVnd(compareAt * qty)}</p>
              ) : null}
              <p className={`mt-1 ${CARD_META_CLASS}`}>Đã bao gồm VAT</p>
              {months > 1 ? (
                <p className={`mt-1 ${CARD_META_CLASS}`}>
                  Thanh toán một lần cho {termLabel}. Tương đương {formatVnd(Math.round(lineTotal / months))}
                  /tháng.
                </p>
              ) : null}
              {discount ? (
                <span className={`mt-1 inline-flex rounded-md bg-accent-soft px-2 py-0.5 ${BADGE_CLASS} text-accent`}>
                  Tiết kiệm {discount}%
                </span>
              ) : null}
            </div>

            <div className="mt-6 hidden rounded-2xl border border-border bg-surface p-4 lg:mt-auto lg:block">
              <p className={`${OVERLINE_CLASS} text-accent`}>Gói đang chọn</p>
              <p className={`mt-1 ${CARD_TITLE_CLASS}`}>{planName}</p>
              <dl className="mt-3 grid gap-2">
                {highlightRows.map((row) => (
                  <div key={row.label} className="flex items-start justify-between gap-3">
                    <dt className={CARD_META_CLASS}>{row.label}</dt>
                    <dd className={`max-w-[68%] text-right ${BODY_CLASS}`}>{row.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>

            {groups.length ? (
              <fieldset className="min-w-0 lg:col-span-2">
                <legend className={FORM_LABEL_CLASS}>Chọn gói</legend>
                <div className="mt-2 flex min-w-0 max-w-full gap-3 overflow-x-auto pb-2 snap-x snap-mandatory sm:grid sm:grid-cols-2 sm:overflow-visible xl:grid-cols-4">
                  {groups.map((group) => {
                    const shown =
                      group.items.find((item) => item.licenseTerm === variant.licenseTerm) ?? group.monthly;
                    const active = group.items.some((item) => item.id === variant.id);
                    const cardWorkload = backupWorkload(shown.planSpecs);
                    const cardStorage = backupStorage(shown.planSpecs);
                    const notes = backupAffirmativePlanFeatures(shown.planSpecs);
                    return (
                      <button
                        key={group.key}
                        id={`goi-${shown.id}`}
                        type="button"
                        aria-pressed={active}
                        onClick={() => choosePlan(group.key)}
                        className={`flex w-[17rem] shrink-0 snap-start flex-col rounded-xl border px-3.5 py-3.5 text-left sm:w-auto ${TRANSITION_UI} focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                          active ? "border-accent bg-accent-soft" : "border-border bg-white hover:border-accent/60"
                        }`}
                      >
                        <span className="flex items-start justify-between gap-2">
                          <span className={`${CARD_TITLE_CLASS} ${active ? "text-accent" : ""}`}>{group.key}</span>
                          <span
                            className={`mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                              active ? "border-accent bg-accent text-white" : "border-border text-transparent"
                            }`}
                            aria-hidden
                          >
                            <Check className="h-3 w-3" />
                          </span>
                        </span>
                        <span className="mt-2 flex items-baseline gap-x-1 whitespace-nowrap">
                          <span className={CARD_PRICE_CLASS}>{formatVnd(shown.priceVnd)}</span>
                          {backupPriceCycle(shown.licenseTerm) ? (
                            <span className={CARD_META_CLASS}>{backupPriceCycle(shown.licenseTerm)}</span>
                          ) : null}
                        </span>
                        {backupTermLabel(shown.licenseTerm) ? (
                          <span className={`mt-0.5 ${CARD_META_CLASS}`}>{backupTermLabel(shown.licenseTerm)}</span>
                        ) : null}
                        {cardWorkload || cardStorage ? (
                          <span className="mt-3 grid gap-1 border-t border-border pt-3">
                            {cardWorkload ? (
                              <span>
                                <span className={`block ${CARD_META_CLASS}`}>Workload</span>
                                <span className={BODY_CLASS}>{cardWorkload}</span>
                              </span>
                            ) : null}
                            {cardStorage ? (
                              <span>
                                <span className={`block ${CARD_META_CLASS}`}>Backup storage</span>
                                <span className={BODY_CLASS}>{cardStorage}</span>
                              </span>
                            ) : null}
                          </span>
                        ) : null}
                        {shown.planFit?.trim() ? (
                          <span className={`mt-2 ${CARD_META_CLASS}`}>{shown.planFit.trim()}</span>
                        ) : null}
                        {notes.length ? (
                          <span className="mt-2 grid gap-1">
                            {notes.map((note) => (
                              <span key={note} className={`flex items-start gap-1.5 ${CARD_META_CLASS}`}>
                                <Check className="mt-0.5 h-3 w-3 shrink-0 text-accent" aria-hidden />
                                {note}
                              </span>
                            ))}
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
                <p className={`mt-2 ${CARD_META_CLASS} sm:hidden`}>Vuốt ngang để xem hết các gói.</p>
              </fieldset>
            ) : null}

            {termChoices.length > 1 ? (
              <div className="min-w-0 lg:col-span-2">
                <p className={FORM_LABEL_CLASS}>Thời hạn</p>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label="Thời hạn">
                  {termChoices.map((choice) => {
                    const active = choice.id === variant.id;
                    return (
                      <button
                        key={choice.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => selectVariant(choice.id)}
                        className={`rounded-xl border px-3 py-3 text-left ${TRANSITION_UI} ${
                          active ? "border-accent bg-accent-soft" : "border-border bg-white hover:border-accent/60"
                        }`}
                      >
                        <span className={CARD_TITLE_CLASS}>{backupTermLabel(choice.licenseTerm) || choice.name}</span>
                        <span className={`mt-1 block ${CARD_PRICE_CLASS}`}>{formatVnd(choice.priceVnd)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            <div className="grid min-w-0 gap-4 rounded-2xl border border-border p-4 lg:col-span-2 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,28rem)] lg:items-end lg:p-5">
              <div className="hidden lg:block">
                <p className={`${OVERLINE_CLASS} text-accent`}>Sẵn sàng đăng ký</p>
                <p className={`mt-1 ${CARD_TITLE_CLASS}`}>{planName}</p>
                <p className={`mt-1 ${BODY_MUTED_CLASS}`}>
                  {[workload, storage, termLabel].filter(Boolean).join(" · ")}
                </p>
              </div>
              <div>
            <div className="grid gap-3 sm:grid-cols-[120px_1fr]">
              <div>
                <p className={FORM_LABEL_CLASS} id="backup-qty-label">Số lượng</p>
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
                  <span className={`min-w-8 text-center ${FIELD_VALUE_NUM_CLASS}`} aria-labelledby="backup-qty-label">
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
                  <span className={FORM_LABEL_CLASS}>Email nhận tài khoản</span>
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
              {cta.primaryKind === "BUY"
                ? `${variant.deliveryLabel} · Thông tin nhận gói gửi sau khi thanh toán được xác nhận`
                : "Tư vấn thương mại · Không tự động trừ tiền · Phản hồi trong giờ làm việc"}
            </p>
            <p className={`mt-2 ${BODY_MUTED_CLASS}`}>
              Gói trên trang này bán theo phạm vi đã ghi. Nếu cần KEYON khảo sát và triển khai thay, xem{" "}
              <Link href={BACKUP_SERVICE_HREF} className={LINK_ACCENT_CLASS}>
                {BACKUP_SERVICE_LABEL}
              </Link>
              .
            </p>
              </div>
            </div>
        </section>
      </div>

      <BackupTrustBar
        managed={managed}
        receiveLabel={variant.receiveLabel}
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
              <BackupSectionHeading kicker="Sản phẩm" title="Tổng quan sản phẩm" />
              {descriptionParts.leadHtml ? (
                <StaticPageHtml body={descriptionParts.leadHtml} className="security-pdp-prose mt-4 max-w-none" />
              ) : (
                <p className={`mt-4 ${BODY_MUTED_CLASS}`}>{data.shortDescription}</p>
              )}
              {overviewPoints.length ? (
                <ul className="mt-4 grid gap-2">
                  {overviewPoints.map((feature) => (
                    <li key={feature.title} className="flex gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />
                      <span className={BODY_CLASS}>
                        {feature.title}
                        {feature.desc ? <span className={`mt-0.5 block ${BODY_MUTED_CLASS}`}>{feature.desc}</span> : null}
                      </span>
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
              <p className={`${OVERLINE_CLASS} text-accent`}>Gói đang chọn</p>
              <h3 className={`mt-1 ${CARD_TITLE_CLASS}`}>{planName}</h3>
              <p className={`mt-1 ${CARD_PRICE_CLASS}`}>
                {formatVnd(variant.priceVnd)}
                {cycle ? <span className={`ml-1 ${CARD_META_CLASS}`}>{cycle}</span> : null}
              </p>
              <dl className="mt-4 grid gap-3">
                {[
                  { label: "Nhà phát hành", value: data.brandName },
                  ...highlightRows,
                  { label: "Hình thức nhận", value: variant.receiveLabel },
                  { label: "Xử lý đơn", value: variant.deliveryLabel },
                ]
                  .filter((row) => row.value)
                  .map((row) => (
                    <div key={row.label} className="flex items-start justify-between gap-3 border-t border-accent/15 pt-3">
                      <dt className={FORM_LABEL_CLASS}>{row.label}</dt>
                      <dd className={`max-w-[62%] text-right ${CARD_TITLE_CLASS}`}>{row.value}</dd>
                    </div>
                  ))}
              </dl>
              {specRows.length ? (
                <a href="#pham-vi" className={`mt-auto inline-flex pt-4 ${LINK_ACCENT_CLASS}`}>
                  Xem phạm vi gói
                </a>
              ) : null}
            </aside>
          </section>
        ) : null}

        {visibleFeatures.length ? (
          <BackupSection id="tinh-nang" kicker="Khả năng" title="Tính năng nổi bật">
            <ul className="grid gap-3 sm:grid-cols-2">
              {visibleFeatures.map((feature) => (
                <li key={feature.title} className={`flex items-start gap-3 rounded-2xl border border-border bg-white px-4 py-3 ${ELEVATION_HAIRLINE}`}>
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
            <p className={`mt-4 rounded-r-xl border-l-4 border-accent/40 bg-surface px-4 py-3 ${BODY_MUTED_CLASS}`}>
              Tính năng phụ thuộc gói đã chọn. Đối chiếu workload, backup storage và thông tin dịch vụ của gói trước khi đăng ký.
            </p>
          </BackupSection>
        ) : null}

        {planCompare ? (
          <BackupSection id="so-sanh" kicker="Gói" title="So sánh gói">
            <p className={SECTION_LEAD_CLASS}>
              Giá, workload, backup storage và tính năng theo đúng thông tin catalog của từng gói.
            </p>
            <CompareTable compare={planCompare} priceLabels={["Giá"]} />
          </BackupSection>
        ) : null}

        {data.backupCompare ? (
          <BackupSection id={planCompare ? "so-sanh-san-pham" : "so-sanh"} kicker="Danh mục" title={`So sánh ${data.categoryLabel}`}>
            <p className={SECTION_LEAD_CLASS}>
              Các sản phẩm {data.categoryLabel} đang bán, theo giá và phạm vi gói thấp nhất của từng sản phẩm.
            </p>
            <CompareTable compare={data.backupCompare} priceLabels={["Giá từ"]} linked />
          </BackupSection>
        ) : null}

        {specRows.length ? (
          <BackupSection id="pham-vi" kicker="Gói đang chọn" title={`Phạm vi ${planName}`}>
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
                <SpecTable title="Thông tin dịch vụ" rows={detailRows} />
              </div>
            ) : null}
          </BackupSection>
        ) : null}

        {systemRows.length || systemFromCms ? (
          <BackupSection id="yeu-cau" kicker="Thiết bị" title="Yêu cầu hệ thống">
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
          </BackupSection>
        ) : null}

        <section id="kich-hoat" className="scroll-mt-[9.25rem] rounded-2xl bg-surface px-5 py-8 md:px-7">
          <h2 className={SUBSECTION_TITLE_CLASS}>Quy trình đăng ký và kích hoạt</h2>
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
                    { title: "KEYON xác nhận", body: "KEYON kiểm tra workload, backup storage và thời hạn của gói." },
                    { title: "Nhận hướng dẫn", body: "Thông tin nhận gói được gửi theo hướng dẫn của đơn đã xác nhận." },
                    { title: "Kích hoạt", body: "Làm theo hướng dẫn kèm đơn, rồi thiết lập backup trong phạm vi gói." },
                  ]
                : [
                    { title: "Chọn gói", body: "Chọn gói theo workload và backup storage cần bảo vệ." },
                    { title: "Thanh toán", body: "Thanh toán đơn trên KEYON." },
                    {
                      title: "KEYON xử lý",
                      body: variant.fulfillmentInstant
                        ? "Gói được chuẩn bị sau khi thanh toán thành công."
                        : "KEYON kiểm tra và xử lý đơn sau khi thanh toán được xác nhận.",
                    },
                    { title: "Nhận và kích hoạt", body: "Thông tin nhận gói nằm trong email. Làm theo hướng dẫn để bắt đầu sao lưu." },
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
              <h3 className={CARD_TITLE_CLASS}>Hướng dẫn nhận gói và bắt đầu sao lưu</h3>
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
          <BackupSection id="mo-ta" kicker="Nội dung" title="Mô tả chi tiết">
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
          </BackupSection>
        ) : null}

        {faqItems.length ? (
          <BackupSection id="faq" kicker="Hỏi đáp" title="Câu hỏi thường gặp">
            <div className="grid gap-4 lg:grid-cols-2 lg:gap-5">
              <FaqAccordion items={faqItems.slice(0, Math.ceil(faqItems.length / 2))} />
              {faqItems.length > 1 ? (
                <FaqAccordion items={faqItems.slice(Math.ceil(faqItems.length / 2))} />
              ) : null}
            </div>
          </BackupSection>
        ) : null}

        {related.length ? (
          <section className="py-8">
            <div className="mb-4 flex items-end justify-between gap-3">
              <h2 className={SUBSECTION_TITLE_CLASS}>Sản phẩm {data.categoryLabel} liên quan</h2>
              <Link href={categoryHref} className={LINK_ACCENT_CLASS}>
                Xem tất cả {data.categoryLabel} →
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
            <h2 className={`${SUBSECTION_TITLE_CLASS} !text-white`}>Cần chọn gói {data.categoryLabel} phù hợp?</h2>
            <p className={`mt-2 ${BODY_CLASS} !text-white/80`}>
              KEYON hỗ trợ đối chiếu workload, backup storage và thời hạn trước khi bạn đăng ký.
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
            <p className={`truncate ${CARD_META_CLASS}`}>{planName}</p>
          </div>
          <p className={CARD_PRICE_CLASS}>{formatVnd(lineTotal)}</p>
          {cta.primaryKind === "BUY" ? (
            <button
              type="button"
              disabled={loading}
              onClick={checkout}
              className={`inline-flex h-11 shrink-0 items-center justify-center rounded-xl bg-accent px-4 ${CTA_LABEL_CLASS} text-white disabled:opacity-50`}
            >
              {loading ? "Đang tạo…" : buyLabel}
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

function BackupSectionHeading({ kicker, title }: { kicker: string; title: string }) {
  return (
    <div className="flex items-start gap-3 border-b border-border pb-3">
      <span className="mt-1 h-6 w-1 shrink-0 rounded-full bg-accent" aria-hidden />
      <div>
        <p className={`${OVERLINE_CLASS} text-accent`}>{kicker}</p>
        <h2 className={SUBSECTION_TITLE_CLASS}>{title}</h2>
      </div>
    </div>
  );
}

function BackupSection({
  id,
  kicker,
  title,
  children,
}: {
  id: string;
  kicker: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-[9.25rem] py-4">
      <div className="rounded-2xl border border-border bg-white p-5 md:p-6">
        <BackupSectionHeading kicker={kicker} title={title} />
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
          {rows.map((row, index) => {
            const affirmative = isBackupAffirmative(row.value);
            const negative = isBackupNegative(row.value);
            return (
              <tr key={row.label} className={index % 2 === 0 ? "bg-white" : "bg-surface"}>
                <th className={`w-[42%] px-4 py-3 text-left ${TABLE_CELL_CLASS} font-semibold`}>{row.label}</th>
                <td className={`px-4 py-3 ${TABLE_CELL_CLASS}`}>
                  {affirmative ? (
                    <span className="inline-flex items-center gap-2">
                      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-accent text-white">
                        <Check className="h-3.5 w-3.5" aria-label="Có" />
                      </span>
                      Có
                    </span>
                  ) : negative ? (
                    <span className="text-muted">{row.value}</span>
                  ) : (
                    row.value
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </article>
  );
}

function CompareTable({
  compare,
  priceLabels,
  linked = false,
}: {
  compare: NonNullable<PdpProductData["backupCompare"]> | NonNullable<ReturnType<typeof buildBackupPlanCompare>>;
  priceLabels: string[];
  linked?: boolean;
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
                  {linked ? (
                    <Link href={column.href} className="hover:underline">{column.name}</Link>
                  ) : (
                    <a href={column.href} className="hover:underline">{column.name}</a>
                  )}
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
                      ) : isBackupNegative(String(text)) || text === "—" ? (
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

function BackupGallery({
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

function BackupTrustBar({
  managed,
  receiveLabel,
  deliveryLabel,
}: {
  managed: boolean;
  receiveLabel: string;
  deliveryLabel: string;
}) {
  const items = [
    { icon: Cloud, title: "Phạm vi gói rõ", body: "Workload và backup storage được ghi theo từng gói trước khi đăng ký." },
    {
      icon: CreditCard,
      title: managed ? "Tư vấn trước khi nhận gói" : "Thanh toán an toàn",
      body: managed
        ? "Gói được KEYON tiếp nhận. Trang này không tự động trừ tiền."
        : "Mỗi lần đăng ký là một giao dịch riêng.",
    },
    {
      icon: HardDrive,
      title: "Nhận gói rõ ràng",
      body: `${receiveLabel} · ${deliveryLabel}`,
    },
    { icon: Headphones, title: "Hỗ trợ kích hoạt", body: "Hướng dẫn nhận gói và bắt đầu sao lưu sau khi đơn được xử lý." },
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

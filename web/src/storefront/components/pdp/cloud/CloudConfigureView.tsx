"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { formatVnd } from "@/storefront/components/shop/shop-utils";
import {
  cloudBandwidth,
  cloudCpu,
  cloudOs,
  cloudPlanName,
  cloudMonthlyEquivalentVnd,
  cloudPlanScope,
  cloudPriceCycle,
  cloudRam,
  cloudStorage,
  cloudTermLabel,
  cloudTermMonths,
  cloudTermSavingVnd,
  hostingCardSpecs,
  hostingFeatureSpecs,
} from "@/storefront/lib/cloud-pdp";
import { hostingRenewPriceFromSpecs } from "@/lib/hosting-price";
import { buildPdpQuoteHref, resolvePdpCta } from "@/storefront/lib/pdp-cta";
import type { PdpVariantOption } from "@/storefront/components/pdp/types";
import { CLOUDOPS_PILOT_DEFAULT_OS } from "@/lib/cloudops-pilot";
import { hostingCategoryHref, hostingLocationForSlug } from "@/lib/cloud-product-pages";
import {
  CLOUDOPS_DEDICATED_OS,
  CLOUDOPS_WINDOWS_DEFAULT_OS,
  isCloudOpsHostingDomain,
  isCloudOpsOrderSku,
} from "@/lib/cloudops-order";
import {
  CLOUDOPS_REGION_CONTINENTS,
  cloudOpsRegionContinent,
  defaultCloudOpsRegion,
} from "@/lib/cloudops-regions";
import type { CloudConfigureData } from "@/storefront/lib/cloud-configure-load";
import {
  BADGE_CLASS,
  BODY_MUTED_CLASS,
  BREADCRUMB_CLASS,
  CARD_META_CLASS,
  CARD_PRICE_CLASS,
  CARD_TITLE_CLASS,
  CTA_LABEL_CLASS,
  FIELD_VALUE_CLASS,
  FORM_ERROR_CLASS,
  FORM_LABEL_CLASS,
  INPUT_TEXT_CLASS,
  LINK_ACCENT_CLASS,
  PAGE_LEAD_CLASS,
  PAGE_TITLE_CLASS,
  PDP_PRICE_CLASS,
  SECTION_LEAD_CLASS,
  SUBSECTION_TITLE_CLASS,
  TAB_ACTIVE_CLASS,
  TAB_CLASS,
} from "@/storefront/typography";
import { ELEVATION_CTA_HOVER, ELEVATION_NONE, ELEVATION_STICKY_UP, TRANSITION_UI, Z_STICKY } from "@/storefront/effects";

function osFamily(name: string) {
  if (/ubuntu/i.test(name)) return "Ubuntu";
  if (/debian/i.test(name)) return "Debian";
  if (/fedora/i.test(name)) return "Fedora";
  if (/alma/i.test(name)) return "AlmaLinux";
  if (/rocky/i.test(name)) return "Rocky Linux";
  if (/freebsd/i.test(name)) return "FreeBSD";
  if (/windows/i.test(name)) return "Windows";
  if (/chưa cài/i.test(name)) return "Hệ điều hành";
  return "Khác";
}

const PANEL = `rounded-2xl border border-border bg-white p-4 sm:p-5 ${ELEVATION_NONE}`;

export function CloudConfigureView({ data }: { data: CloudConfigureData }) {
  const router = useRouter();
  const emailRef = useRef<HTMLInputElement>(null);
  const [variantId, setVariantId] = useState(data.initialVariantId);
  const osChoices = useMemo(() => data.cloudOffer?.osImages ?? [], [data.cloudOffer?.osImages]);
  const fallbackOs =
    data.cloudFamily === "windows"
      ? CLOUDOPS_WINDOWS_DEFAULT_OS
      : data.cloudFamily === "dedicated"
        ? CLOUDOPS_DEDICATED_OS
        : CLOUDOPS_PILOT_DEFAULT_OS;
  const [osImage, setOsImage] = useState(
    osChoices.includes(fallbackOs) ? fallbackOs : osChoices[0] ?? fallbackOs,
  );
  const [domain, setDomain] = useState(data.initialDomain);
  const initialRegions = data.cloudOffer?.regions ?? data.cloudRegions?.regions ?? [];
  const [regions, setRegions] = useState(initialRegions);
  const [regionsLive, setRegionsLive] = useState(data.cloudOffer?.regionsLive ?? data.cloudRegions?.regionsLive ?? false);
  const requestedRegion = initialRegions.find((item) => item.code.toLowerCase() === data.initialRegion.toLowerCase());
  const initialRegionCode = requestedRegion?.code || data.cloudOffer?.datacenter || defaultCloudOpsRegion(initialRegions)?.code || "";
  const [regionCode, setRegionCode] = useState(initialRegionCode);
  const [regionTab, setRegionTab] = useState(
    cloudOpsRegionContinent(initialRegionCode) ??
      cloudOpsRegionContinent(initialRegions.find((item) => item.code === initialRegionCode)?.label) ??
      "asia-oceania",
  );
  const [osTab, setOsTab] = useState(() => osFamily(osChoices.includes(fallbackOs) ? fallbackOs : osChoices[0] ?? fallbackOs));
  const [email, setEmail] = useState(data.defaultEmail);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const variant = useMemo(
    () => data.variants.find((item) => item.id === variantId) ?? data.variants[0]!,
    [data.variants, variantId],
  );
  const cloudBuy = isCloudOpsOrderSku(variant.sku) && variant.canBuy;
  const hosting = data.cloudFamily === "hosting";
  const hostingRenewPrice = hosting ? hostingRenewPriceFromSpecs(variant.planSpecs) : null;
  const hostingHref = hostingCategoryHref(hostingLocationForSlug(data.slug));
  const needsMachine = cloudBuy && !hosting;
  const cta = resolvePdpCta({
    canBuy: variant.canBuy,
    quoteRequired: variant.quoteRequired,
    fulfillmentStrategy: variant.fulfillmentStrategy,
    planLayout: true,
  });
  const selectedRegion = regions.find((item) => item.code === regionCode) ?? null;
  const regionLabel = selectedRegion?.label ?? data.cloudOffer?.datacenterLabel ?? "";
  const quoteHref = buildPdpQuoteHref({
    productSlug: data.slug,
    variantId: variant.id,
    intent: cta.primaryKind === "MANAGED_CONTACT" ? "subscription-consult" : null,
    region: regionLabel || null,
  });
  const termChoices = data.variants
    .slice()
    .sort((a, b) => cloudTermMonths(a.licenseTerm) - cloudTermMonths(b.licenseTerm));
  const monthlyPrice = termChoices.find((item) => item.licenseTerm === "1_MONTH")?.priceVnd ?? null;
  const planName = cloudPlanName(variant.name);
  const termLabel = cloudTermLabel(variant.licenseTerm);
  const cycle = cloudPriceCycle(variant.licenseTerm);
  const monthlyEquivalent = cloudMonthlyEquivalentVnd(variant.priceVnd, variant.licenseTerm);
  const termSaving = cloudTermSavingVnd(variant.priceVnd, variant.licenseTerm, monthlyPrice);
  const emailReady = data.loggedIn || Boolean(email.trim());
  const osGroups = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const item of osChoices) {
      const key = osFamily(item);
      const list = map.get(key);
      if (list) list.push(item);
      else map.set(key, [item]);
    }
    return [...map.entries()];
  }, [osChoices]);
  const regionGroups = useMemo(() => {
    const grouped = CLOUDOPS_REGION_CONTINENTS.map((continent) => ({
      ...continent,
      items: regions.filter(
        (item) => cloudOpsRegionContinent(item.code) === continent.id || cloudOpsRegionContinent(item.label) === continent.id,
      ),
    })).filter((continent) => continent.items.length > 0);
    const known = new Set(grouped.flatMap((continent) => continent.items.map((item) => item.code)));
    return { grouped, other: regions.filter((item) => !known.has(item.code)) };
  }, [regions]);
  const visibleRegions = regionGroups.grouped.find((continent) => continent.id === regionTab)?.items ?? regionGroups.other;
  const activeOsItems = osGroups.find(([family]) => family === osTab)?.[1] ?? osGroups[0]?.[1] ?? [];
  const catalogOs = cloudOs(variant.planSpecs);
  const hostingFeatures = hosting ? hostingFeatureSpecs(variant.planSpecs) : [];
  const specs = (
    data.cloudFamily === "hosting"
      ? hostingCardSpecs(variant.planSpecs)
      : [
          { label: "CPU", value: cloudCpu(variant.planSpecs) },
          { label: "RAM", value: cloudRam(variant.planSpecs) },
          { label: "Ổ cứng", value: cloudStorage(variant.planSpecs) },
          { label: "Băng thông", value: cloudBandwidth(variant.planSpecs) },
        ]
  ).filter((row) => row.value);

  useEffect(() => {
    const family = data.cloudFamily === "hosting" ? "" : data.cloudFamily ?? "";
    if (!family) return;
    let cancelled = false;
    const query =
      family === "dedicated"
        ? `family=dedicated${data.planCode ? `&planCode=${encodeURIComponent(data.planCode)}` : ""}`
        : `family=${family}&os=${encodeURIComponent(osImage)}${data.planCode ? `&planCode=${encodeURIComponent(data.planCode)}` : ""}`;
    void fetch(`/api/cloud/regions?${query}`)
      .then(async (response) => {
        if (!response.ok) return;
        const body = (await response.json()) as {
          regions?: Array<{ code: string; label: string; available: boolean }>;
          live?: boolean;
        };
        if (cancelled || !body.regions?.length) return;
        setRegions(body.regions);
        setRegionsLive(Boolean(body.live));
        setRegionCode((current) => {
          const currentRegion = body.regions?.find((item) => item.code === current);
          if (currentRegion) return current;
          return defaultCloudOpsRegion(body.regions ?? [])?.code ?? current;
        });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [cloudBuy, data.cloudFamily, data.planCode, osImage]);

  useEffect(() => {
    const selected = regions.find((item) => item.code === regionCode);
    const continent = cloudOpsRegionContinent(selected?.code) ?? cloudOpsRegionContinent(selected?.label);
    if (continent) setRegionTab(continent);
    // Keep the continent tab on the chosen datacenter. Browsing another tab must not snap back when stock refreshes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [regionCode]);

  useEffect(() => {
    if (osImage) setOsTab(osFamily(osImage));
  }, [osImage]);

  async function checkout() {
    if (!variant.canBuy) return;
    if (!emailReady) {
      setError("Vui lòng nhập email nhận máy.");
      emailRef.current?.focus();
      return;
    }
    if (needsMachine && !regions.some((item) => item.code === regionCode && item.available)) {
      setError(!regionsLive && !regions.some((item) => item.available)
        ? "Chưa kiểm tra được tình trạng còn hàng. Vui lòng tải lại trang sau ít phút."
        : "Chọn khu vực còn hàng cho gói này.");
      return;
    }
    if (hosting && !isCloudOpsHostingDomain(domain)) {
      setError("Nhập tên miền sẽ gắn vào gói Hosting.");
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
          quantity: 1,
          ...(needsMachine ? { osImage, datacenter: regionCode } : {}),
          ...(hosting ? { domain } : {}),
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Không tạo được đơn.");
      router.push(`/checkout/${body.orderId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không tạo được đơn.");
    } finally {
      setLoading(false);
    }
  }

  function selectTerm(item: PdpVariantOption) {
    setVariantId(item.id);
    const region = regionCode ? `&region=${encodeURIComponent(regionCode)}` : "";
    window.history.replaceState(
      window.history.state,
      "",
      `/products/${data.slug}/configure?plan=${encodeURIComponent(data.planKey)}&variant=${item.id}${region}`,
    );
  }

  return (
    <div className="bg-surface/40 pb-28 lg:pb-12">
      <div className="home-container py-6 md:py-8">
        <nav aria-label="Breadcrumb" className={`flex flex-wrap items-center gap-2 ${BREADCRUMB_CLASS}`}>
          <Link href="/" className="hover:text-accent">Trang chủ</Link>
          <span aria-hidden>/</span>
          <Link href={hosting ? "/categories/hosting" : `/categories/cloud?dich-vu=${data.cloudFamily === "windows" ? "windows" : data.cloudFamily === "dedicated" ? "dedicated" : "linux"}#cau-hinh`} className="hover:text-accent">{data.categoryLabel}</Link>
          <span aria-hidden>/</span>
          <Link href={hosting ? hostingHref : `/categories/cloud?dich-vu=${data.cloudFamily === "windows" ? "windows" : data.cloudFamily === "dedicated" ? "dedicated" : "linux"}#cau-hinh`} className="hover:text-accent">{data.name}</Link>
          <span aria-hidden>/</span>
          <span className="font-semibold text-navy">Cấu hình {planName}</span>
        </nav>

        <ol className="mt-5 flex flex-wrap gap-2">
          {(hosting ? ["Chọn vị trí", "Chọn gói", "Thời hạn và tên miền", "Thanh toán"] : ["Chọn dịch vụ", "Chọn vị trí", "Cấu hình và hệ điều hành", "Thanh toán"]).map((label, index) => (
            <li
              key={label}
              className={`rounded-full px-3 py-1 ${BADGE_CLASS} ${
                index === 2 ? "bg-accent text-white" : "bg-white text-navy"
              }`}
            >
              {index + 1}. {label}
            </li>
          ))}
        </ol>

        <h1 className={`mt-4 ${PAGE_TITLE_CLASS}`}>Cấu hình {data.name}</h1>
        <p className={`mt-2 max-w-3xl ${PAGE_LEAD_CLASS}`}>
          Gói {planName} đã chọn. Chọn {hosting ? "thời hạn và tên miền" : "vị trí, hệ điều hành và thời hạn"} rồi tiếp tục.
        </p>

        <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(18rem,0.85fr)]">
          <div className="flex flex-col gap-4">
            <section className={PANEL}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className={FORM_LABEL_CLASS}>Gói đã chọn</p>
                  <h2 className={`mt-1 ${SUBSECTION_TITLE_CLASS}`}>{planName}</h2>
                  <p className={`mt-1 ${BODY_MUTED_CLASS}`}>
                    {data.cloudFamily === "hosting"
                      ? hostingCardSpecs(variant.planSpecs)
                          .slice(0, 4)
                          .map((row) => row.value)
                          .join(" · ") || variant.name
                      : cloudPlanScope(variant.planSpecs) || variant.name}
                  </p>
                </div>
                <Link
                  href={
                    hosting
                      ? hostingHref
                      : `/categories/cloud?dich-vu=${data.cloudFamily === "windows" ? "windows" : data.cloudFamily === "dedicated" ? "dedicated" : "linux"}${["sgp", "ynm", "syd"].includes(regionCode.toLowerCase()) ? `&vi-tri=${regionCode.toLowerCase()}` : ""}#cau-hinh`
                  }
                  className={LINK_ACCENT_CLASS}
                >
                  Đổi gói
                </Link>
              </div>
              {hosting && hostingFeatures.length ? (
                <div className="mt-4 border-t border-border pt-4">
                  <h3 className={CARD_TITLE_CLASS}>Tính năng đi kèm</h3>
                  <dl className="mt-2 grid gap-x-6 sm:grid-cols-2">
                    {hostingFeatures.map((row) => (
                      <div key={row.label} className="flex items-start justify-between gap-3 border-b border-border/70 py-1.5">
                        <dt className={FORM_LABEL_CLASS}>{row.label}</dt>
                        <dd className={`text-right ${FIELD_VALUE_CLASS}`}>{row.value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ) : null}
            </section>

            <section className={`${PANEL} ${hosting ? "" : "order-4"}`}>
              <h2 className={SUBSECTION_TITLE_CLASS}>Thời hạn</h2>
              <p className={`mt-1 ${SECTION_LEAD_CLASS}`}>Giá theo kỳ hạn của gói đã chọn.</p>
              <div className="mt-4 grid gap-2 sm:grid-cols-3">
                {termChoices.map((item) => {
                  const pressed = item.id === variant.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={pressed}
                      onClick={() => selectTerm(item)}
                      className={`rounded-xl border px-3 py-3 text-left ${TRANSITION_UI} ${
                        pressed ? "border-accent bg-accent-soft" : "border-border bg-white hover:border-accent/50"
                      }`}
                    >
                      <span className={`block ${CARD_TITLE_CLASS}`}>{cloudTermLabel(item.licenseTerm) ?? item.name}</span>
                      <span className={`mt-1 block ${CARD_PRICE_CLASS}`}>{formatVnd(item.priceVnd)}</span>
                      {cloudMonthlyEquivalentVnd(item.priceVnd, item.licenseTerm) ? (
                        <span className={`mt-1 block ${CARD_META_CLASS}`}>
                          Tương đương {formatVnd(cloudMonthlyEquivalentVnd(item.priceVnd, item.licenseTerm)!)}/tháng
                        </span>
                      ) : null}
                      {cloudTermSavingVnd(item.priceVnd, item.licenseTerm, monthlyPrice) >= 1_000 ? (
                        <span className={`mt-1 block ${CARD_META_CLASS}`}>
                          Tiết kiệm {formatVnd(cloudTermSavingVnd(item.priceVnd, item.licenseTerm, monthlyPrice))}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </section>

            {hosting ? (
              <section className={PANEL}>
                <h2 className={SUBSECTION_TITLE_CLASS}>Tên miền</h2>
                <p className={`mt-1 ${SECTION_LEAD_CLASS}`}>Nhập tên miền sẽ gắn vào gói Hosting khi khởi tạo.</p>
                <label className={`mt-3 block ${FORM_LABEL_CLASS}`} htmlFor="cloud-configure-domain">
                  Tên miền
                </label>
                <input
                  id="cloud-configure-domain"
                  type="text"
                  value={domain}
                  onChange={(event) => setDomain(event.target.value)}
                  placeholder="example.com"
                  className={`mt-1 h-11 w-full rounded-xl border border-border px-3 ${INPUT_TEXT_CLASS}`}
                />
              </section>
            ) : null}

            {!hosting && regions.length ? (
              <section className={`${PANEL} order-2`}>
                <h2 className={SUBSECTION_TITLE_CLASS}>Chọn vị trí</h2>
                {data.cloudFamily === "linux" || data.cloudFamily === "windows" ? (
                  <Link
                    href={`/categories/cloud?dich-vu=${data.cloudFamily === "windows" ? "windows" : "linux"}&vi-tri=vn#cau-hinh`}
                    className={`mt-3 inline-flex h-10 items-center rounded-xl border border-border bg-white px-3 ${TAB_CLASS}`}
                  >
                    Việt Nam
                  </Link>
                ) : null}
                <p className={`mt-1 ${SECTION_LEAD_CLASS}`}>
                  {cloudBuy
                    ? regionsLive
                      ? "Chọn khu vực còn hàng cho gói và hệ điều hành này."
                      : regions.some((item) => item.available)
                        ? "Đang dùng khu vực đã xác nhận gần nhất. Tồn kho các khu vực khác chưa đọc được."
                        : "Chưa kiểm tra được tình trạng còn hàng. Vui lòng tải lại trang sau ít phút."
                    : "Gói này hiện chưa mở bán tự phục vụ."}
                </p>
                {regionGroups.grouped.length ? (
                  <div role="tablist" aria-label="Châu lục khu vực" className="mt-4 flex flex-wrap gap-2">
                    {regionGroups.grouped.map((continent) => {
                      const selected = continent.id === regionTab;
                      return (
                        <button
                          key={continent.id}
                          type="button"
                          role="tab"
                          aria-selected={selected}
                          onClick={() => setRegionTab(continent.id)}
                          className={`inline-flex h-10 items-center rounded-xl border px-3 ${TRANSITION_UI} ${
                            selected
                              ? `${TAB_ACTIVE_CLASS} border-accent bg-accent-soft`
                              : `${TAB_CLASS} border-border bg-white hover:border-accent/50`
                          }`}
                        >
                          {continent.label}
                        </button>
                      );
                    })}
                  </div>
                ) : null}
                <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                  {(regionGroups.grouped.length ? visibleRegions : regions).map((item) => {
                    const pressed = item.code === regionCode;
                    const selectable = cloudBuy ? item.available : true;
                    return (
                      <button
                        key={item.code}
                        type="button"
                        aria-pressed={pressed}
                        disabled={!selectable}
                        onClick={() => setRegionCode(item.code)}
                        className={`rounded-xl border px-3 py-3 text-left ${TRANSITION_UI} ${
                          pressed ? "border-accent bg-accent-soft" : "border-border bg-white hover:border-accent/50"
                        } disabled:cursor-not-allowed disabled:opacity-50`}
                      >
                        <span className={`block ${CARD_TITLE_CLASS}`}>{item.label}</span>
                        <span className={`mt-1 block ${CARD_META_CLASS}`}>
                          {item.available ? "Còn hàng" : "Hết hàng"}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {regionGroups.other.length && regionGroups.grouped.length ? (
                  <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                    {regionGroups.other.map((item) => {
                      const pressed = item.code === regionCode;
                      const selectable = cloudBuy ? item.available : true;
                      return (
                        <button
                          key={item.code}
                          type="button"
                          aria-pressed={pressed}
                          disabled={!selectable}
                          onClick={() => setRegionCode(item.code)}
                          className={`rounded-xl border px-3 py-3 text-left ${TRANSITION_UI} ${
                            pressed ? "border-accent bg-accent-soft" : "border-border bg-white hover:border-accent/50"
                          } disabled:cursor-not-allowed disabled:opacity-50`}
                        >
                          <span className={`block ${CARD_TITLE_CLASS}`}>{item.label}</span>
                          <span className={`mt-1 block ${CARD_META_CLASS}`}>
                            {item.available ? "Còn hàng" : "Hết hàng"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </section>
            ) : null}

            {needsMachine && osGroups.length ? (
              <section className={`${PANEL} order-3`}>
                <h2 className={SUBSECTION_TITLE_CLASS}>Hệ điều hành</h2>
                <p className={`mt-1 ${SECTION_LEAD_CLASS}`}>Chọn ảnh hệ điều hành sẽ cài khi khởi tạo máy.</p>
                <div role="tablist" aria-label="Họ hệ điều hành" className="mt-4 flex flex-wrap gap-2">
                  {osGroups.map(([family]) => {
                    const selected = family === osTab;
                    return (
                      <button
                        key={family}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        onClick={() => setOsTab(family)}
                        className={`inline-flex h-10 items-center rounded-xl border px-3 ${TRANSITION_UI} ${
                          selected
                            ? `${TAB_ACTIVE_CLASS} border-accent bg-accent-soft`
                            : `${TAB_CLASS} border-border bg-white hover:border-accent/50`
                        }`}
                      >
                        {family}
                      </button>
                    );
                  })}
                </div>
                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  {activeOsItems.map((item) => {
                    const pressed = item === osImage;
                    return (
                      <button
                        key={item}
                        type="button"
                        aria-pressed={pressed}
                        onClick={() => setOsImage(item)}
                        className={`rounded-xl border px-3 py-2.5 text-left ${TRANSITION_UI} ${
                          pressed ? "border-accent bg-accent-soft" : "border-border bg-white hover:border-accent/50"
                        }`}
                      >
                        <span className={CARD_TITLE_CLASS}>{item}</span>
                      </button>
                    );
                  })}
                </div>
              </section>
            ) : catalogOs ? (
              <section className={`${PANEL} order-3`}>
                <h2 className={SUBSECTION_TITLE_CLASS}>Hệ điều hành</h2>
                <p className={`mt-2 ${FIELD_VALUE_CLASS}`}>{catalogOs}</p>
              </section>
            ) : null}

            {cta.primaryKind === "BUY" ? (
              <section className={`${PANEL} ${hosting ? "" : "order-5"}`}>
                <h2 className={SUBSECTION_TITLE_CLASS}>Email nhận thông tin dịch vụ</h2>
                <label className={`mt-3 block ${FORM_LABEL_CLASS}`} htmlFor="cloud-configure-email">
                  Email nhận thông tin truy cập
                </label>
                <input
                  id="cloud-configure-email"
                  ref={emailRef}
                  type="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className={`mt-1 h-11 w-full rounded-xl border border-border px-3 ${INPUT_TEXT_CLASS}`}
                />
              </section>
            ) : null}
          </div>

          <aside className={`${PANEL} lg:sticky lg:top-24`}>
            <p className={FORM_LABEL_CLASS}>Tóm tắt</p>
            <h2 className={`mt-1 ${SUBSECTION_TITLE_CLASS}`}>
              {data.name} · {planName}
            </h2>
            <p className={`mt-1 ${CARD_META_CLASS}`}>
              {termLabel}
              {hosting ? ` · ${hostingLocationForSlug(data.slug) === "vn" ? "Việt Nam" : "Nước ngoài"}` : regionLabel ? ` · ${regionLabel}` : ""}
              {needsMachine ? ` · ${osImage}` : hosting && domain ? ` · ${domain}` : catalogOs ? ` · ${catalogOs}` : ""}
            </p>
            <dl className="mt-4">
              {specs.map((row) => (
                <div key={row.label} className="flex items-start justify-between gap-3 border-b border-border/70 py-1.5">
                  <dt className={FORM_LABEL_CLASS}>{row.label}</dt>
                  <dd className={`text-right ${FIELD_VALUE_CLASS}`}>{row.value}</dd>
                </div>
              ))}
            </dl>
            <p className={`mt-4 ${PDP_PRICE_CLASS}`}>
              {formatVnd(variant.priceVnd)}
              {cycle ? <span className={`ml-1 ${CARD_META_CLASS}`}>{cycle}</span> : null}
            </p>
            {monthlyEquivalent ? (
              <p className={`mt-1 ${CARD_META_CLASS}`}>Tương đương {formatVnd(monthlyEquivalent)}/tháng</p>
            ) : null}
            {termSaving >= 1_000 ? <p className={`mt-1 ${CARD_META_CLASS}`}>Tiết kiệm {formatVnd(termSaving)}</p> : null}
            <p className={`mt-1 ${CARD_META_CLASS}`}>
              {hosting ? "Giá 12 tháng đầu, đã gồm VAT." : "Giá đã bao gồm VAT. Mỗi đơn một dịch vụ."}
            </p>
            {hostingRenewPrice ? (
              <p className={`mt-1 ${CARD_META_CLASS}`}>Gia hạn từ năm thứ 2: {formatVnd(hostingRenewPrice)} / 12 tháng, đã gồm VAT.</p>
            ) : null}
            {cta.primaryKind === "BUY" ? (
              <button
                type="button"
                disabled={loading}
                onClick={checkout}
                className={`mt-4 hidden h-11 w-full items-center justify-center rounded-xl bg-accent px-4 ${CTA_LABEL_CLASS} text-white lg:inline-flex ${TRANSITION_UI} ${ELEVATION_CTA_HOVER} disabled:opacity-50`}
              >
                {loading ? "Đang tạo…" : "Tiếp tục thanh toán"}
              </button>
            ) : (
              <Link
                href={quoteHref}
                className={`mt-4 hidden h-11 w-full items-center justify-center rounded-xl bg-accent px-4 ${CTA_LABEL_CLASS} text-white lg:inline-flex ${TRANSITION_UI} ${ELEVATION_CTA_HOVER}`}
              >
                {cta.primaryLabel}
              </Link>
            )}
            {cta.showSecondaryQuote ? (
              <p className={`mt-2 text-center ${BODY_MUTED_CLASS}`}>
                <Link href={quoteHref} className={LINK_ACCENT_CLASS}>
                  {cta.secondaryLabel}
                </Link>
              </p>
            ) : null}
            {!variant.canBuy && isCloudOpsOrderSku(variant.sku) ? (
              <p className={`mt-2 ${FORM_ERROR_CLASS}`}>Gói này hiện chưa mở bán.</p>
            ) : null}
            {error ? <p className={`mt-2 ${FORM_ERROR_CLASS}`}>{error}</p> : null}
            <p className={`mt-3 ${CARD_META_CLASS}`}>
              {cta.primaryKind === "BUY"
                ? hosting
                  ? "KEYON khởi tạo Hosting sau khi thanh toán được xác nhận và giao thông tin khi dịch vụ đã sẵn sàng."
                  : "KEYON khởi tạo máy sau khi thanh toán được xác nhận và chỉ giao thông tin truy cập khi máy đã sẵn sàng."
                : "Gói này hiện chưa mở bán tự phục vụ."}
            </p>
          </aside>
        </div>
      </div>

      <div className={`fixed inset-x-0 bottom-0 border-t border-border bg-white px-4 py-3 lg:hidden ${Z_STICKY} ${ELEVATION_STICKY_UP} pb-[max(0.75rem,env(safe-area-inset-bottom))]`}>
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className={`truncate ${CARD_META_CLASS}`}>
              {planName}
              {termLabel ? ` · ${termLabel}` : ""}
            </p>
            <p className={CARD_PRICE_CLASS}>{formatVnd(variant.priceVnd)}</p>
            {hostingRenewPrice ? (
              <p className={CARD_META_CLASS}>Gia hạn {formatVnd(hostingRenewPrice)}</p>
            ) : null}
          </div>
          {cta.primaryKind === "BUY" ? (
            <button
              type="button"
              disabled={loading}
              onClick={checkout}
              className={`inline-flex h-11 shrink-0 items-center justify-center rounded-xl bg-accent px-5 text-white ${CTA_LABEL_CLASS} ${TRANSITION_UI} disabled:opacity-50`}
            >
              {loading ? "Đang tạo…" : "Tiếp tục thanh toán"}
            </button>
          ) : (
            <Link
              href={quoteHref}
              className={`inline-flex h-11 shrink-0 items-center justify-center rounded-xl bg-accent px-5 text-white ${CTA_LABEL_CLASS} ${TRANSITION_UI}`}
            >
              {cta.primaryLabel}
            </Link>
          )}
        </div>
        {error ? <p className={`mt-2 ${FORM_ERROR_CLASS}`}>{error}</p> : null}
      </div>
    </div>
  );
}

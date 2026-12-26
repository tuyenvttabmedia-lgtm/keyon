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
  cloudPlanScope,
  cloudPriceCycle,
  cloudRam,
  cloudStorage,
  cloudTermLabel,
  cloudTermMonths,
} from "@/storefront/lib/cloud-pdp";
import { buildPdpQuoteHref, resolvePdpCta } from "@/storefront/lib/pdp-cta";
import type { PdpVariantOption } from "@/storefront/components/pdp/types";
import {
  CLOUDOPS_PILOT_DEFAULT_OS,
  isCloudOpsPilotSku,
} from "@/lib/cloudops-pilot";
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
import { ELEVATION_CTA_HOVER, ELEVATION_NONE, TRANSITION_UI } from "@/storefront/effects";

function osFamily(name: string) {
  if (/ubuntu/i.test(name)) return "Ubuntu";
  if (/debian/i.test(name)) return "Debian";
  if (/fedora/i.test(name)) return "Fedora";
  if (/alma/i.test(name)) return "AlmaLinux";
  if (/rocky/i.test(name)) return "Rocky Linux";
  if (/freebsd/i.test(name)) return "FreeBSD";
  return "Khác";
}

const PANEL = `rounded-2xl border border-border bg-white p-4 sm:p-5 ${ELEVATION_NONE}`;

export function CloudConfigureView({ data }: { data: CloudConfigureData }) {
  const router = useRouter();
  const emailRef = useRef<HTMLInputElement>(null);
  const [variantId, setVariantId] = useState(data.initialVariantId);
  const osChoices = useMemo(() => data.cloudOffer?.osImages ?? [], [data.cloudOffer?.osImages]);
  const [osImage, setOsImage] = useState(
    osChoices.includes(CLOUDOPS_PILOT_DEFAULT_OS) ? CLOUDOPS_PILOT_DEFAULT_OS : osChoices[0] ?? CLOUDOPS_PILOT_DEFAULT_OS,
  );
  const initialRegions = data.cloudOffer?.regions ?? data.cloudRegions?.regions ?? [];
  const [regions, setRegions] = useState(initialRegions);
  const [regionsLive, setRegionsLive] = useState(data.cloudOffer?.regionsLive ?? data.cloudRegions?.regionsLive ?? false);
  const initialRegionCode = data.cloudOffer?.datacenter || defaultCloudOpsRegion(initialRegions)?.code || "";
  const [regionCode, setRegionCode] = useState(initialRegionCode);
  const [regionTab, setRegionTab] = useState(
    cloudOpsRegionContinent(initialRegionCode) ??
      cloudOpsRegionContinent(initialRegions.find((item) => item.code === initialRegionCode)?.label) ??
      "asia-oceania",
  );
  const [osTab, setOsTab] = useState(() => osFamily(osChoices.includes(CLOUDOPS_PILOT_DEFAULT_OS) ? CLOUDOPS_PILOT_DEFAULT_OS : osChoices[0] ?? CLOUDOPS_PILOT_DEFAULT_OS));
  const [email, setEmail] = useState(data.defaultEmail);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const variant = useMemo(
    () => data.variants.find((item) => item.id === variantId) ?? data.variants[0]!,
    [data.variants, variantId],
  );
  const pilot = isCloudOpsPilotSku(variant.sku);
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
  const planName = cloudPlanName(variant.name);
  const termLabel = cloudTermLabel(variant.licenseTerm);
  const cycle = cloudPriceCycle(variant.licenseTerm);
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
  const specs = [
    { label: "CPU", value: cloudCpu(variant.planSpecs) },
    { label: "RAM", value: cloudRam(variant.planSpecs) },
    { label: "Storage", value: cloudStorage(variant.planSpecs) },
    { label: "Băng thông", value: cloudBandwidth(variant.planSpecs) },
  ].filter((row) => row.value);

  useEffect(() => {
    const family = pilot ? "linux" : data.slug === "dedicated-server" ? "dedicated" : data.slug === "vps-windows" ? "windows" : "";
    if (!family) return;
    let cancelled = false;
    const query =
      family === "linux"
        ? `family=linux&os=${encodeURIComponent(osImage)}${data.planCode ? `&planCode=${encodeURIComponent(data.planCode)}` : ""}`
        : `family=${family}`;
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
          if (currentRegion && (!pilot || currentRegion.available)) return current;
          return defaultCloudOpsRegion(body.regions ?? [])?.code ?? current;
        });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [data.planCode, data.slug, osImage, pilot]);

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
    if (pilot && !regions.some((item) => item.code === regionCode && item.available)) {
      setError("Chọn khu vực còn hàng cho gói này.");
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
          ...(pilot ? { osImage, datacenter: regionCode } : {}),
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
    window.history.replaceState(
      window.history.state,
      "",
      `/products/${data.slug}/configure?plan=${encodeURIComponent(data.planKey)}&variant=${item.id}`,
    );
  }

  return (
    <div className="bg-surface/40 pb-28 lg:pb-12">
      <div className="home-container py-6 md:py-8">
        <nav aria-label="Breadcrumb" className={`flex flex-wrap items-center gap-2 ${BREADCRUMB_CLASS}`}>
          <Link href="/" className="hover:text-accent">Trang chủ</Link>
          <span aria-hidden>/</span>
          <Link href="/categories/cloud" className="hover:text-accent">{data.categoryLabel}</Link>
          <span aria-hidden>/</span>
          <Link href={`/products/${data.slug}`} className="hover:text-accent">{data.name}</Link>
          <span aria-hidden>/</span>
          <span className="font-semibold text-navy">Cấu hình {planName}</span>
        </nav>

        <ol className="mt-5 flex flex-wrap gap-2">
          {["Chọn gói", "Cấu hình", "Thanh toán"].map((label, index) => (
            <li
              key={label}
              className={`rounded-full px-3 py-1 ${BADGE_CLASS} ${
                index === 1 ? "bg-accent text-white" : "bg-white text-navy"
              }`}
            >
              {index + 1}. {label}
            </li>
          ))}
        </ol>

        <h1 className={`mt-4 ${PAGE_TITLE_CLASS}`}>Cấu hình {data.name}</h1>
        <p className={`mt-2 max-w-3xl ${PAGE_LEAD_CLASS}`}>
          Gói {planName} đã chọn. Chọn thời hạn, khu vực đặt máy{pilot ? ", hệ điều hành" : ""} rồi tiếp tục.
        </p>

        <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(18rem,0.85fr)]">
          <div className="space-y-4">
            <section className={PANEL}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className={FORM_LABEL_CLASS}>Gói đã chọn</p>
                  <h2 className={`mt-1 ${SUBSECTION_TITLE_CLASS}`}>{planName}</h2>
                  <p className={`mt-1 ${BODY_MUTED_CLASS}`}>{cloudPlanScope(variant.planSpecs) || variant.name}</p>
                </div>
                <Link href={`/products/${data.slug}#goi`} className={LINK_ACCENT_CLASS}>
                  Đổi gói
                </Link>
              </div>
            </section>

            <section className={PANEL}>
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
                    </button>
                  );
                })}
              </div>
            </section>

            {regions.length ? (
              <section className={PANEL}>
                <h2 className={SUBSECTION_TITLE_CLASS}>Khu vực đặt máy</h2>
                <p className={`mt-1 ${SECTION_LEAD_CLASS}`}>
                  {pilot
                    ? regionsLive
                      ? "Chọn khu vực còn hàng cho gói và hệ điều hành này."
                      : "Đang dùng khu vực đã xác nhận gần nhất. Tồn kho các khu vực khác chưa đọc được."
                    : "Chọn khu vực muốn đặt máy. KEYON xác nhận tồn kho theo cấu hình khi tư vấn."}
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
                    const selectable = pilot ? item.available : true;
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
                      const selectable = pilot ? item.available : true;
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

            {pilot && osGroups.length ? (
              <section className={PANEL}>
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
              <section className={PANEL}>
                <h2 className={SUBSECTION_TITLE_CLASS}>Hệ điều hành</h2>
                <p className={`mt-2 ${FIELD_VALUE_CLASS}`}>{catalogOs}</p>
              </section>
            ) : null}

            {cta.primaryKind === "BUY" ? (
              <section className={PANEL}>
                <h2 className={SUBSECTION_TITLE_CLASS}>Email nhận máy</h2>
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
              {regionLabel ? ` · ${regionLabel}` : ""}
              {pilot ? ` · ${osImage}` : catalogOs ? ` · ${catalogOs}` : ""}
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
            <p className={`mt-1 ${CARD_META_CLASS}`}>Giá đã bao gồm VAT. Mỗi đơn một máy.</p>
            {cta.primaryKind === "BUY" ? (
              <button
                type="button"
                disabled={loading}
                onClick={checkout}
                className={`mt-4 inline-flex h-11 w-full items-center justify-center rounded-xl bg-accent px-4 ${CTA_LABEL_CLASS} text-white ${TRANSITION_UI} ${ELEVATION_CTA_HOVER} disabled:opacity-50`}
              >
                {loading ? "Đang tạo…" : "Tiếp tục thanh toán"}
              </button>
            ) : (
              <Link
                href={quoteHref}
                className={`mt-4 inline-flex h-11 w-full items-center justify-center rounded-xl bg-accent px-4 ${CTA_LABEL_CLASS} text-white ${TRANSITION_UI} ${ELEVATION_CTA_HOVER}`}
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
            {!variant.canBuy && pilot ? (
              <p className={`mt-2 ${FORM_ERROR_CLASS}`}>Gói VPS này hiện chưa mở bán.</p>
            ) : null}
            {error ? <p className={`mt-2 ${FORM_ERROR_CLASS}`}>{error}</p> : null}
            <p className={`mt-3 ${CARD_META_CLASS}`}>
              {cta.primaryKind === "BUY"
                ? "KEYON khởi tạo máy sau khi thanh toán được xác nhận và chỉ giao thông tin truy cập khi máy đã sẵn sàng."
                : "Trang này không tạo đơn thanh toán tự phục vụ. KEYON xác nhận cấu hình khi tư vấn."}
            </p>
          </aside>
        </div>
      </div>
    </div>
  );
}

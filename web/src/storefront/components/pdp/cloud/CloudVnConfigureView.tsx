"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { CLOUDOPS_VN_OS, cloudOpsVnDesktopUser } from "@/lib/cloudops-vn-public";
import {
  CLOUD_VN_ADDONS_NONE,
  CLOUD_VN_ADDON_LIMITS,
  cloudVnAddonSummary,
  cloudVnAddonsEmpty,
  cloudVnBackupLabel,
  cloudVnBackupRetention,
  cloudVnEffectiveResources,
  normalizeCloudVnAddons,
  type CloudVnAddonPrices,
  type CloudVnAddons,
} from "@/lib/cloudops-vn-addons";
import { portalAuthHref } from "@/lib/portal-copy";
import { useRouter } from "next/navigation";
import { formatVnd } from "@/storefront/components/shop/shop-utils";
import type { CloudVnConfigureData, CloudVnConfigurePlan } from "@/storefront/lib/cloud-vn-configure-load";
import {
  BADGE_CLASS,
  BODY_MUTED_CLASS,
  BREADCRUMB_CLASS,
  CARD_META_CLASS,
  CARD_PRICE_CLASS,
  CARD_TITLE_CLASS,
  CTA_COMPACT_CLASS,
  CTA_LABEL_CLASS,
  FIELD_VALUE_CLASS,
  FORM_ERROR_CLASS,
  FORM_LABEL_CLASS,
  INPUT_TEXT_CLASS,
  LINK_ACCENT_CLASS,
  PAGE_LEAD_CLASS,
  PAGE_TITLE_CLASS,
  SECTION_LEAD_CLASS,
  SUBSECTION_TITLE_CLASS,
  SUMMARY_TOTAL_CLASS,
} from "@/storefront/typography";
import { ELEVATION_CTA_HOVER, ELEVATION_NONE, ELEVATION_STICKY_UP, OPACITY_DISABLED, TRANSITION_UI, Z_STICKY } from "@/storefront/effects";

const PANEL = `rounded-2xl border border-border bg-white p-4 sm:p-5 ${ELEVATION_NONE}`;
const STEPS = ["Chọn dịch vụ", "Chọn vị trí", "Cấu hình và hệ điều hành", "Thanh toán"] as const;
const INTL_LOCATIONS = [
  { label: "Singapore", href: "sgp" },
  { label: "Mumbai", href: "ynm" },
  { label: "Sydney", href: "syd" },
] as const;

function choice(pressed: boolean) {
  return `rounded-xl border px-3 py-3 text-left ${TRANSITION_UI} ${OPACITY_DISABLED} ${
    pressed ? "border-accent bg-accent-soft" : "border-border bg-white hover:border-accent/50"
  }`;
}

function osList(plan: CloudVnConfigurePlan) {
  return plan.os.flatMap((group) => group.items);
}

function defaultOs(plan: CloudVnConfigurePlan, family: "linux" | "windows", current?: string) {
  const list = osList(plan);
  if (current && list.includes(current)) return current;
  const preferred = family === "windows" ? "Windows Server 2022" : "Ubuntu 24.04";
  return list.includes(preferred) ? preferred : (list[0] ?? "");
}

const ADDON_FIELDS = [
  { key: "addCpu", label: "Thêm vCPU", unit: "1 vCPU", step: 1, max: CLOUD_VN_ADDON_LIMITS.cpu },
  { key: "addRamGb", label: "Thêm RAM (GB)", unit: "1 GB", step: 1, max: CLOUD_VN_ADDON_LIMITS.ramGb },
  { key: "addDiskGb", label: "Thêm ổ cứng (GB)", unit: "10 GB", step: 10, max: CLOUD_VN_ADDON_LIMITS.diskGb },
  { key: "addIp", label: "Thêm IPv4", unit: "1 IPv4", step: 1, max: CLOUD_VN_ADDON_LIMITS.ip },
] as const;

type Quote = { key: string; sku: string; priceVnd: number; osImages: string[]; prices: CloudVnAddonPrices | null };

const DRAFT_TTL_MS = 2 * 60 * 60 * 1000;
const draftKey = (slug: string) => `keyon-vn-draft:${slug}`;

function snap(value: number, step: number, max: number) {
  if (!Number.isFinite(value)) return 0;
  return Math.min(max, Math.max(0, Math.round(value / step) * step));
}

/** Keeps typed digits as typed and rounds to a valid step on blur or Enter. */
function AddonStepper({
  id,
  label,
  hint,
  value,
  step,
  max,
  onChange,
}: {
  id: string;
  label: string;
  hint: string;
  value: number;
  step: number;
  max: number;
  onChange: (value: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft == null) return;
    onChange(snap(Number(draft || 0), step, max));
    setDraft(null);
  };
  const button = `inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-white text-navy ${CTA_LABEL_CLASS} ${TRANSITION_UI} ${OPACITY_DISABLED}`;
  return (
    <div>
      <label htmlFor={id} className={`block ${FORM_LABEL_CLASS}`}>{label}</label>
      <div className="mt-1 flex items-center gap-2">
        <button type="button" className={button} aria-label={`Giảm: ${label}`} disabled={value <= 0} onClick={() => onChange(snap(value - step, step, max))}>−</button>
        <input
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          aria-describedby={`${id}-hint`}
          value={draft ?? String(value)}
          onFocus={(event) => event.target.select()}
          onChange={(event) => {
            const text = event.target.value.replace(/\D/g, "").slice(0, 4);
            setDraft(text);
            const next = Number(text || 0);
            if (next <= max && next % step === 0) onChange(next);
          }}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === "Enter") commit();
            if (event.key === "ArrowUp" || event.key === "ArrowDown") {
              event.preventDefault();
              setDraft(null);
              onChange(snap(value + (event.key === "ArrowUp" ? step : -step), step, max));
            }
          }}
          className={`h-11 w-full min-w-0 rounded-xl border border-border px-3 text-center ${INPUT_TEXT_CLASS}`}
        />
        <button type="button" className={button} aria-label={`Tăng: ${label}`} disabled={value >= max} onClick={() => onChange(snap(value + step, step, max))}>+</button>
      </div>
      <p id={`${id}-hint`} className={`mt-1 ${CARD_META_CLASS}`}>{hint}</p>
    </div>
  );
}

export function CloudVnConfigureView({ data }: { data: CloudVnConfigureData }) {
  const router = useRouter();
  const top = useRef<HTMLDivElement>(null);
  const initial = data.plans.find((plan) => plan.key === data.initialPlan) ?? data.plans[0]!;
  const [step, setStep] = useState(0);
  const [planKey, setPlanKey] = useState(initial.key);
  const [months, setMonths] = useState(initial.terms.find((term) => term.variantId === data.initialVariantId)?.months ?? initial.terms[0]!.months);
  const [os, setOs] = useState(() => defaultOs(initial, data.family));
  const [addons, setAddons] = useState<CloudVnAddons>({ ...CLOUD_VN_ADDONS_NONE });
  const [lastQuote, setLastQuote] = useState<Quote | null>(null);
  const [quoteError, setQuoteError] = useState<{ key: string; message: string } | null>(null);
  const [retry, setRetry] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const plan = data.plans.find((item) => item.key === planKey) ?? initial;
  const term = plan.terms.find((item) => item.months === months) ?? plan.terms[0]!;
  const monthly = plan.terms.find((item) => item.months === 1);
  const quoteKey = JSON.stringify({ sku: term.sku, addons });
  // Only a quote for exactly this selection may drive the total.
  const quote = lastQuote?.key === quoteKey ? lastQuote : null;
  const failed = !quote && quoteError?.key === quoteKey ? quoteError.message : "";
  const hasAddons = !cloudVnAddonsEmpty(addons);
  const priceVnd = quote?.priceVnd ?? (hasAddons ? null : term.priceVnd);
  const totalLabel = priceVnd != null ? formatVnd(priceVnd) : failed ? "Chưa có giá" : "Đang tính…";
  const sameTerm = lastQuote?.sku === term.sku ? lastQuote : null;
  const prices = sameTerm?.prices ?? null;
  const resources = cloudVnEffectiveResources(plan, addons);
  const osChoices = sameTerm?.osImages ?? osList(plan);
  const osGroups = useMemo(() => {
    const groups = new Map<string, string[]>();
    for (const item of CLOUDOPS_VN_OS) {
      if (!osChoices.includes(item.label)) continue;
      groups.set(item.group, [...(groups.get(item.group) ?? []), item.label]);
    }
    return [...groups].map(([group, items]) => ({ group, items }));
  }, [osChoices]);
  const buyable = term.canBuy && Boolean(os) && osChoices.includes(os);
  const blocked = step === 3 && (!buyable || priceVnd == null);
  const returnPath = `/products/${data.slug}/configure`;

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(draftKey(data.slug));
      if (!raw) return;
      window.localStorage.removeItem(draftKey(data.slug));
      const draft = JSON.parse(raw) as { at?: number; plan?: string; months?: number; os?: string; addons?: unknown };
      const saved = data.plans.find((item) => item.key === draft.plan);
      const savedAddons = normalizeCloudVnAddons(draft.addons);
      if (!saved || !savedAddons || Date.now() - (draft.at ?? 0) > DRAFT_TTL_MS) return;
      const regionOpen = data.regions.some((row) => row.code === savedAddons.region);
      const restored = data.addonsOpen ? { ...savedAddons, region: regionOpen ? savedAddons.region : ("auto" as const) } : { ...CLOUD_VN_ADDONS_NONE };
      setPlanKey(saved.key);
      setMonths(saved.terms.find((item) => item.months === draft.months)?.months ?? saved.terms[0]!.months);
      setOs(typeof draft.os === "string" && draft.os ? draft.os : defaultOs(saved, data.family));
      setAddons(restored);
      setStep(regionOpen ? 3 : 1);
    } catch {
      // Storage may be unavailable.
    }
  }, [data]);

  useEffect(() => {
    const controller = new AbortController();
    const sku = term.sku;
    const timer = window.setTimeout(() => {
      void fetch("/api/cloud/vn-price", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: quoteKey,
        signal: controller.signal,
      })
        .then(async (response) => {
          const body = await response.json().catch(() => ({}));
          if (controller.signal.aborted) return;
          if (!response.ok || typeof body.priceVnd !== "number") {
            setQuoteError({ key: quoteKey, message: response.status === 409 && body.error ? body.error : "Chưa tính được giá cấu hình thêm. Vui lòng thử lại." });
            return;
          }
          setQuoteError(null);
          setLastQuote({
            key: quoteKey,
            sku,
            priceVnd: body.priceVnd,
            osImages: Array.isArray(body.osImages) ? body.osImages : [],
            prices: body.prices ?? null,
          });
        })
        .catch(() => {
          if (!controller.signal.aborted) setQuoteError({ key: quoteKey, message: "Chưa tính được giá cấu hình thêm. Vui lòng thử lại." });
        });
    }, 200);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [quoteKey, term.sku, retry]);

  function saveDraft() {
    try {
      window.localStorage.setItem(draftKey(data.slug), JSON.stringify({ at: Date.now(), plan: plan.key, months: term.months, os, addons }));
    } catch {
      // Storage may be unavailable.
    }
  }

  function retryQuote() {
    setQuoteError(null);
    setError("");
    setRetry((value) => value + 1);
  }

  function go(next: number) {
    setError("");
    setStep(next);
    top.current?.scrollIntoView({ block: "start" });
  }

  function selectPlan(next: CloudVnConfigurePlan) {
    setPlanKey(next.key);
    setOs((current) => defaultOs(next, data.family, current));
    if (!next.terms.some((item) => item.months === months)) setMonths(next.terms[0]!.months);
  }

  async function checkout() {
    if (!buyable) {
      setError("Gói này hiện chưa mở bán.");
      return;
    }
    if (!data.loggedIn) {
      saveDraft();
      router.push(portalAuthHref("/login", returnPath));
      return;
    }
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          variantId: term.variantId,
          email: data.defaultEmail,
          quantity: 1,
          osImage: os,
          datacenter: addons.region,
          addons,
        }),
      });
      const body = await response.json().catch(() => ({}));
      if (response.status === 401) {
        saveDraft();
        window.location.assign(portalAuthHref("/login", returnPath));
        return;
      }
      if (!response.ok || !body.orderId) throw new Error(body.error ?? "Không tạo được đơn.");
      router.push(`/checkout/${body.orderId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không tạo được đơn.");
      setLoading(false);
    }
  }

  const action = step < 3 ? "Tiếp tục" : loading ? "Đang tạo đơn…" : data.loggedIn ? "Thanh toán" : "Đăng nhập để mua";
  const onAction = () => {
    if (step >= 1 && priceVnd == null) {
      setError(failed || "Đang tính giá cấu hình thêm. Vui lòng chờ giây lát.");
      return;
    }
    if (step === 2 && (!os || !osChoices.includes(os))) {
      setError("Chọn hệ điều hành phù hợp với cấu hình.");
      return;
    }
    if (step < 3) go(step + 1);
    else void checkout();
  };
  const desktopUser = cloudOpsVnDesktopUser(os);
  const lines = quote?.prices?.lines ?? [];
  const summary: Array<[string, string]> = [
    ["Gói", plan.key],
    ["Cấu hình", `${resources.vcpu} vCPU · ${resources.ramGb} GB RAM · ${resources.diskGb} GB`],
    ["Khu vực", data.regions.find((row) => row.code === addons.region)?.label ?? "Việt Nam"],
    ...(lines.length ? [] : ([["Thêm", cloudVnAddonSummary(addons) || "Không"]] as Array<[string, string]>)),
    ["Hệ điều hành", os || "Chưa chọn"],
    ["Thời hạn", `${term.months} tháng`],
  ];

  return (
    <div className="bg-surface/40 pb-28 lg:pb-12">
      <div ref={top} className="home-container scroll-mt-24 py-6 md:py-8">
        <nav aria-label="Breadcrumb" className={`flex flex-wrap items-center gap-2 ${BREADCRUMB_CLASS}`}>
          <Link href="/" className="hover:text-accent">Trang chủ</Link>
          <span aria-hidden>/</span>
          <Link href="/categories/cloud" className="hover:text-accent">VPS & Máy chủ</Link>
          <span aria-hidden>/</span>
          <Link href={`/categories/cloud?dich-vu=${data.family}&vi-tri=vn#cau-hinh`} className="hover:text-accent">{data.family === "windows" ? "VPS Windows" : "VPS Linux"}</Link>
          <span aria-hidden>/</span>
          <span className="font-semibold text-navy">Đặt máy</span>
        </nav>
        <h1 className={`mt-4 ${PAGE_TITLE_CLASS}`}>Đặt {data.name}</h1>
        <p className={`mt-2 max-w-3xl ${PAGE_LEAD_CLASS}`}>Chọn vị trí, cấu hình và hệ điều hành. Máy được khởi tạo sau khi thanh toán được xác nhận.</p>

        <ol className="mt-5 flex flex-wrap gap-2" aria-label="Các bước đặt máy">
          {STEPS.map((label, index) => {
            const purchaseStep = step === 0 ? 1 : step < 3 ? 2 : 3;
            const current = index === purchaseStep;
            const done = index < purchaseStep;
            return (
              <li key={label}>
                {index === 0 ? (
                  <Link
                    href={`/categories/cloud?dich-vu=${data.family}&vi-tri=vn#cau-hinh`}
                    className={`inline-flex rounded-full bg-accent-soft px-3 py-1.5 text-navy ${BADGE_CLASS}`}
                  >
                    1. {label}
                  </Link>
                ) : (
                  <button
                    type="button"
                    aria-current={current ? "step" : undefined}
                    disabled={index > purchaseStep}
                    onClick={() => go(index === 1 ? 0 : index === 2 ? 1 : 3)}
                    className={`rounded-full px-3 py-1.5 ${BADGE_CLASS} ${TRANSITION_UI} ${
                      current ? "bg-accent text-white" : done ? "bg-accent-soft text-navy" : "bg-white text-navy/60"
                    }`}
                  >
                    {index + 1}. {label}
                  </button>
                )}
              </li>
            );
          })}
        </ol>

        <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(18rem,0.8fr)]">
          <div className="min-w-0 space-y-4">
            {step === 0 ? (
              <section className={PANEL}>
                <h2 className={SUBSECTION_TITLE_CLASS}>Chọn vị trí</h2>
                <p className={`mt-1 ${SECTION_LEAD_CLASS}`}>Gói Việt Nam đặt tại Việt Nam. Khu vực quốc tế dùng bảng gói riêng.</p>
                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  <button type="button" aria-pressed className={choice(true)}>
                    <span className={`block ${CARD_TITLE_CLASS}`}>Việt Nam</span>
                    <span className={`mt-1 block ${CARD_META_CLASS}`}>Gói cấu hình riêng cho vị trí này</span>
                  </button>
                  {INTL_LOCATIONS.map((item) => (
                    <Link
                      key={item.href}
                      href={`/categories/cloud?dich-vu=${data.family}&vi-tri=${item.href}#cau-hinh`}
                      className={choice(false)}
                    >
                      <span className={`block ${CARD_TITLE_CLASS}`}>{item.label}</span>
                      <span className={`mt-1 block ${CARD_META_CLASS}`}>Xem gói quốc tế tại vị trí này</span>
                    </Link>
                  ))}
                </div>
              </section>
            ) : null}

            {step === 1 ? (
              <>
                <section className={PANEL}>
                  <h2 className={SUBSECTION_TITLE_CLASS}>Chọn cấu hình</h2>
                  <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                    {data.plans.map((item) => {
                      const price = item.terms.find((row) => row.months === months) ?? item.terms[0]!;
                      return (
                        <button
                          key={item.key}
                          type="button"
                          aria-pressed={item.key === plan.key}
                          onClick={() => selectPlan(item)}
                          className={choice(item.key === plan.key)}
                        >
                          <span className={`block ${CARD_TITLE_CLASS}`}>{item.key}</span>
                          <span className={`mt-1 block ${CARD_META_CLASS}`}>
                            {item.cpu} · {item.ram} RAM · {item.storage}
                          </span>
                          <span className={`mt-2 block ${CARD_PRICE_CLASS}`}>{formatVnd(price.priceVnd)}</span>
                          <span className={`block ${CARD_META_CLASS}`}>{price.months} tháng</span>
                        </button>
                      );
                    })}
                  </div>
                  {plan.fit ? <p className={`mt-3 ${BODY_MUTED_CLASS}`}>Phù hợp với: {plan.fit}.</p> : null}
                </section>
                <section className={PANEL}>
                  <h2 className={SUBSECTION_TITLE_CLASS}>Thời hạn</h2>
                  <div className="mt-4 grid gap-2 sm:grid-cols-3">
                    {plan.terms.map((item) => {
                      const saving = monthly && item.months > 1 ? monthly.priceVnd * item.months - item.priceVnd : 0;
                      return (
                        <button
                          key={item.variantId}
                          type="button"
                          aria-pressed={item.variantId === term.variantId}
                          onClick={() => setMonths(item.months)}
                          className={choice(item.variantId === term.variantId)}
                        >
                          <span className={`block ${CARD_TITLE_CLASS}`}>{item.months} tháng</span>
                          <span className={`mt-1 block ${CARD_PRICE_CLASS}`}>{formatVnd(item.priceVnd)}</span>
                          {item.months > 1 ? (
                            <span className={`mt-1 block ${CARD_META_CLASS}`}>
                              Tương đương {formatVnd(Math.round(item.priceVnd / item.months))}/tháng
                            </span>
                          ) : null}
                          {saving >= 10_000 ? <span className={`mt-1 block ${CARD_META_CLASS}`}>Tiết kiệm {formatVnd(saving)}</span> : null}
                        </button>
                      );
                    })}
                  </div>
                </section>
                <section className={PANEL}>
                  <h2 className={SUBSECTION_TITLE_CLASS}>Khu vực đặt máy</h2>
                  <div className="mt-4 grid gap-2 sm:grid-cols-3">
                    {data.regions.map((item) => (
                      <button
                        key={item.code}
                        type="button"
                        aria-pressed={addons.region === item.code}
                        onClick={() => setAddons((current) => ({ ...current, region: item.code }))}
                        className={choice(addons.region === item.code)}
                      >
                        <span className={`block ${CARD_TITLE_CLASS}`}>{item.label}</span>
                        {item.note ? <span className={`mt-1 block ${CARD_META_CLASS}`}>{item.note}</span> : null}
                        {item.code === "auto" ? (
                          <span className={`mt-1 block ${CARD_META_CLASS}`}>Không phụ phí</span>
                        ) : prices?.region[item.code] != null ? (
                          <span className={`mt-1 block ${CARD_META_CLASS}`}>+{formatVnd(prices.region[item.code]!)} / {term.months} tháng</span>
                        ) : null}
                      </button>
                    ))}
                  </div>
                </section>
                {data.addonsOpen ? (
                  <section className={PANEL}>
                    <h2 className={SUBSECTION_TITLE_CLASS}>Cấu hình thêm</h2>
                    <p className={`mt-1 ${SECTION_LEAD_CLASS}`}>Giá cho {term.months} tháng, đã gồm VAT. Khi chọn nhiều mục, tổng có thể thấp hơn một chút nhờ làm tròn chung.</p>
                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                      {ADDON_FIELDS.map((field) => {
                        const line = lines.find((row) => row.key === field.key);
                        const unit = prices ? `${formatVnd(prices.unit[field.key])} mỗi ${field.unit}` : "";
                        const hint = [unit, field.step > 1 ? `bước ${field.step} GB` : "", line ? `đang chọn ${formatVnd(line.priceVnd)}` : ""].filter(Boolean).join(" · ");
                        return (
                          <AddonStepper
                            key={field.key}
                            id={`cloud-vn-${field.key}`}
                            label={field.label}
                            hint={hint}
                            value={addons[field.key]}
                            step={field.step}
                            max={field.max}
                            onChange={(value) => {
                              setError("");
                              setAddons((current) => ({ ...current, [field.key]: value }));
                            }}
                          />
                        );
                      })}
                    </div>
                    <div className="mt-5 grid gap-2 sm:grid-cols-3">
                      {(["", "7d", "30d"] as const).map((value) => (
                        <button
                          key={value || "none"}
                          type="button"
                          aria-pressed={addons.backup === value}
                          onClick={() => setAddons((current) => ({ ...current, backup: value }))}
                          className={choice(addons.backup === value)}
                        >
                          <span className={`block ${CARD_TITLE_CLASS}`}>{value ? cloudVnBackupLabel(value) : "Không sao lưu thêm"}</span>
                          <span className={`mt-1 block ${CARD_META_CLASS}`}>{value ? cloudVnBackupRetention(value) : "Bạn tự sao lưu dữ liệu"}</span>
                          {value && prices ? <span className={`mt-1 block ${FIELD_VALUE_CLASS}`}>+{formatVnd(prices.backup[value])}</span> : null}
                        </button>
                      ))}
                    </div>
                    <p className={`mt-3 ${BODY_MUTED_CLASS}`}>Sao lưu chạy mỗi ngày trên toàn bộ ổ đĩa của máy. Giá sao lưu tính theo tổng dung lượng ổ đĩa. Bạn xem và khôi phục bản sao lưu trên Cloud Portal.</p>
                  </section>
                ) : null}
              </>
            ) : null}

            {step === 2 ? (
              <section className={PANEL}>
                <h2 className={SUBSECTION_TITLE_CLASS}>Hệ điều hành</h2>
                <p className={`mt-1 ${SECTION_LEAD_CLASS}`}>Chỉ hiển thị các phiên bản phù hợp với gói {plan.key}.</p>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {osGroups.map((group) => {
                    const active = group.items.includes(os);
                    return (
                      <div key={group.group} className={`rounded-xl border p-3 ${TRANSITION_UI} ${active ? "border-accent bg-accent-soft" : "border-border bg-white"}`}>
                        <button type="button" aria-pressed={active} className={`block w-full text-left ${CARD_TITLE_CLASS}`} onClick={() => !active && setOs(group.items[0]!)}>
                          {group.group}
                        </button>
                        <select
                          aria-label={`Phiên bản ${group.group}`}
                          className={`mt-2 block h-10 w-full rounded-lg border border-border bg-white px-2 ${INPUT_TEXT_CLASS}`}
                          value={active ? os : ""}
                          onChange={(event) => event.target.value && setOs(event.target.value)}
                        >
                          {active ? null : <option value="">Chọn phiên bản</option>}
                          {group.items.map((item) => (
                            <option key={item} value={item}>
                              {item}
                            </option>
                          ))}
                        </select>
                      </div>
                    );
                  })}
                </div>
                {desktopUser ? (
                  <p className={`mt-3 ${BODY_MUTED_CLASS}`}>
                    {os} có giao diện đồ họa. Vào Remote Desktop qua cổng 3389 bằng tài khoản {desktopUser}, dùng chung mật khẩu với root. Tài khoản root dùng cho SSH.
                  </p>
                ) : null}
              </section>
            ) : null}

            {step === 3 ? (
              <section className={PANEL}>
                <h2 className={SUBSECTION_TITLE_CLASS}>Xác nhận đơn</h2>
                {data.loggedIn ? (
                  <>
                    <label className={`mt-3 block ${FORM_LABEL_CLASS}`} htmlFor="cloud-vn-email">
                      Email nhận thông tin truy cập
                    </label>
                    <input
                      id="cloud-vn-email"
                      type="email"
                      value={data.defaultEmail}
                      readOnly
                      className={`mt-1 h-11 w-full rounded-xl border border-border px-3 ${INPUT_TEXT_CLASS}`}
                    />
                  </>
                ) : (
                  <div className="mt-3 rounded-xl border border-border bg-surface/40 p-4">
                    <p className={CARD_TITLE_CLASS}>Đăng nhập để đặt máy</p>
                    <p className={`mt-1 ${BODY_MUTED_CLASS}`}>Mật khẩu máy và trang quản lý VPS nằm trong Tài khoản KEYON. Cấu hình bạn đã chọn được giữ lại sau khi đăng nhập.</p>
                    <div className="mt-3 flex flex-wrap gap-4">
                      <Link href={portalAuthHref("/login", returnPath)} onClick={saveDraft} className={LINK_ACCENT_CLASS}>Đăng nhập</Link>
                      <Link href={portalAuthHref("/register", returnPath)} onClick={saveDraft} className={LINK_ACCENT_CLASS}>Tạo tài khoản</Link>
                    </div>
                  </div>
                )}
                <ul className={`mt-4 list-disc space-y-1 pl-5 ${BODY_MUTED_CLASS}`}>
                  <li>Máy được khởi tạo tự động sau khi thanh toán được xác nhận.</li>
                  <li>Máy không tự gia hạn. KEYON nhắc trước khi hết hạn.</li>
                  <li>Khi hết hạn, máy bị tạm ngưng và được giữ 7 ngày trước khi bị xóa.</li>
                </ul>
              </section>
            ) : null}

            {error ? <p className={FORM_ERROR_CLASS} role="alert">{error}</p> : null}
            {failed && hasAddons && step > 0 ? (
              <p className={FORM_ERROR_CLASS} role="alert">
                {error === failed ? null : `${failed} `}
                <button type="button" className="underline" onClick={retryQuote}>Tính lại giá</button>
              </p>
            ) : null}
            <div className="flex flex-wrap gap-2">
              {step > 0 ? (
                <button type="button" onClick={() => go(step - 1)} className={`inline-flex h-11 items-center rounded-xl border border-border bg-white px-4 text-navy ${CTA_COMPACT_CLASS} ${TRANSITION_UI}`}>
                  Quay lại
                </button>
              ) : null}
            </div>
          </div>

          <aside className={`${PANEL} lg:sticky lg:top-24`} aria-label="Tóm tắt đơn">
            <p className={FORM_LABEL_CLASS}>Tóm tắt</p>
            <h2 className={`mt-1 ${SUBSECTION_TITLE_CLASS}`}>{data.name}</h2>
            <dl className="mt-4">
              {summary.map(([label, value]) => (
                <div key={label} className="flex items-start justify-between gap-3 border-b border-border/70 py-1.5">
                  <dt className={FORM_LABEL_CLASS}>{label}</dt>
                  <dd className={`text-right ${FIELD_VALUE_CLASS}`}>{value}</dd>
                </div>
              ))}
            </dl>
            {lines.length ? (
              <dl className="mt-3" aria-label="Chi tiết giá">
                {[{ key: "base", label: `Gói ${plan.key}`, priceVnd: term.priceVnd }, ...lines].map((line) => (
                  <div key={line.key} className="flex items-start justify-between gap-3 py-1">
                    <dt className={CARD_META_CLASS}>{line.label}</dt>
                    <dd className={`text-right ${FIELD_VALUE_CLASS}`}>{formatVnd(line.priceVnd)}</dd>
                  </div>
                ))}
              </dl>
            ) : null}
            <div className="mt-4 flex items-baseline justify-between gap-3">
              <span className={FORM_LABEL_CLASS}>Tổng thanh toán</span>
              <span className={SUMMARY_TOTAL_CLASS}>{totalLabel}</span>
            </div>
            <p className={`mt-1 ${CARD_META_CLASS}`}>Giá đã bao gồm VAT. Mỗi đơn một máy.</p>
            <button
              type="button"
              disabled={loading || blocked}
              onClick={onAction}
              className={`mt-4 hidden h-11 w-full items-center justify-center rounded-xl bg-accent px-4 text-white lg:inline-flex ${CTA_LABEL_CLASS} ${TRANSITION_UI} ${ELEVATION_CTA_HOVER} ${OPACITY_DISABLED}`}
            >
              {action}
            </button>
            {step === 3 && !buyable ? <p className={`mt-2 ${FORM_ERROR_CLASS}`}>{term.canBuy ? "Chọn lại hệ điều hành phù hợp với cấu hình." : "Gói này hiện chưa mở bán."}</p> : null}
          </aside>
        </div>
      </div>

      <div className={`fixed inset-x-0 bottom-0 flex items-center justify-between gap-3 border-t border-border bg-white px-4 py-3 lg:hidden ${Z_STICKY} ${ELEVATION_STICKY_UP}`}>
        <div className="min-w-0">
          <p className={`truncate ${CARD_META_CLASS}`}>{plan.key} · {term.months} tháng</p>
          <p className={CARD_PRICE_CLASS}>{totalLabel}</p>
        </div>
        <button
          type="button"
          disabled={loading || blocked}
          onClick={onAction}
          className={`inline-flex h-11 shrink-0 items-center justify-center rounded-xl bg-accent px-5 text-white ${CTA_LABEL_CLASS} ${TRANSITION_UI} ${OPACITY_DISABLED}`}
        >
          {action}
        </button>
      </div>
    </div>
  );
}

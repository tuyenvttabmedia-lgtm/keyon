"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { CLOUDOPS_VN_OS } from "@/lib/cloudops-vn-public";
import { CLOUD_VN_ADDONS_NONE, cloudVnAddonSummary, type CloudVnAddons } from "@/lib/cloudops-vn-addons";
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

export function CloudVnConfigureView({ data }: { data: CloudVnConfigureData }) {
  const router = useRouter();
  const top = useRef<HTMLDivElement>(null);
  const initial = data.plans.find((plan) => plan.key === data.initialPlan) ?? data.plans[0]!;
  const [step, setStep] = useState(0);
  const [planKey, setPlanKey] = useState(initial.key);
  const [months, setMonths] = useState(initial.terms.find((term) => term.variantId === data.initialVariantId)?.months ?? initial.terms[0]!.months);
  const [os, setOs] = useState(() => defaultOs(initial, data.family));
  const [email, setEmail] = useState(data.defaultEmail);
  const [addons, setAddons] = useState<CloudVnAddons>({ ...CLOUD_VN_ADDONS_NONE });
  const [quote, setQuote] = useState<{ priceVnd: number; osImages: string[]; cpu: number; ramGb: number; diskGb: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const plan = data.plans.find((item) => item.key === planKey) ?? initial;
  const term = plan.terms.find((item) => item.months === months) ?? plan.terms[0]!;
  const monthly = plan.terms.find((item) => item.months === 1);
  const priceVnd = quote?.priceVnd ?? term.priceVnd;
  const osChoices = quote?.osImages ?? osList(plan);
  const osGroups = useMemo(() => {
    const groups = new Map<string, string[]>();
    for (const item of CLOUDOPS_VN_OS) {
      if (!osChoices.includes(item.label)) continue;
      groups.set(item.group, [...(groups.get(item.group) ?? []), item.label]);
    }
    return [...groups].map(([group, items]) => ({ group, items }));
  }, [osChoices]);
  const buyable = term.canBuy && Boolean(os) && osChoices.includes(os);

  useEffect(() => {
    let cancel = false;
    const timer = window.setTimeout(() => {
      void fetch("/api/cloud/vn-price", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sku: term.sku, addons }),
      })
        .then(async (response) => {
          const body = await response.json().catch(() => ({}));
          if (!response.ok) throw new Error(body.error ?? "Chưa tính được giá.");
          if (cancel) return;
          setQuote({
            priceVnd: body.priceVnd,
            osImages: Array.isArray(body.osImages) ? body.osImages : [],
            cpu: body.resources?.vcpu ?? 0,
            ramGb: body.resources?.ramGb ?? 0,
            diskGb: body.resources?.diskGb ?? 0,
          });
        })
        .catch(() => {
          if (!cancel) setQuote(null);
        });
    }, 200);
    return () => {
      cancel = true;
      window.clearTimeout(timer);
    };
  }, [addons, term.sku]);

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
    if (!data.loggedIn && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Vui lòng nhập email hợp lệ để nhận máy.");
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
          email: email.trim(),
          quantity: 1,
          osImage: os,
          datacenter: addons.region,
          addons,
        }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok || !body.orderId) throw new Error(body.error ?? "Không tạo được đơn.");
      router.push(`/checkout/${body.orderId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không tạo được đơn.");
      setLoading(false);
    }
  }

  const action = step < 3 ? "Tiếp tục" : loading ? "Đang tạo đơn…" : "Thanh toán";
  const onAction = () => {
    if (step === 2 && (!os || !osChoices.includes(os))) {
      setError("Chọn hệ điều hành phù hợp với cấu hình.");
      return;
    }
    if (step === 1 && !quote && (addons.addCpu || addons.addRamGb || addons.addDiskGb || addons.addIp || addons.backup || addons.region !== "auto")) {
      setError("Chưa tính được giá cấu hình thêm.");
      return;
    }
    if (step < 3) go(step + 1);
    else void checkout();
  };
  const summary: Array<[string, string]> = [
    ["Gói", plan.key],
    ["Cấu hình", quote ? `${quote.cpu} vCPU · ${quote.ramGb} GB RAM · ${quote.diskGb} GB` : `${plan.cpu} · ${plan.ram} RAM · ${plan.storage}`],
    ["Khu vực", data.regions.find((row) => row.code === addons.region)?.label ?? "Việt Nam"],
    ["Thêm", cloudVnAddonSummary(addons) || "Không"],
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
                      </button>
                    ))}
                  </div>
                </section>
                {data.addonsOpen ? (
                  <section className={PANEL}>
                    <h2 className={SUBSECTION_TITLE_CLASS}>Cấu hình thêm</h2>
                    <p className={`mt-1 ${SECTION_LEAD_CLASS}`}>Giá đã gồm VAT và được cộng vào tổng của thời hạn đã chọn.</p>
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      {(
                        [
                          ["addCpu", "Thêm vCPU", 1, 16],
                          ["addRamGb", "Thêm RAM (GB)", 1, 64],
                          ["addDiskGb", "Thêm ổ cứng (GB)", 10, 500],
                          ["addIp", "Thêm IPv4", 1, 8],
                        ] as const
                      ).map(([key, label, step, max]) => (
                        <label key={key} className={`block ${FORM_LABEL_CLASS}`}>
                          {label}
                          <input
                            type="number"
                            min={0}
                            max={max}
                            step={step}
                            value={addons[key]}
                            onChange={(event) => {
                              const next = Number(event.target.value);
                              if (!Number.isInteger(next)) return;
                              setAddons((current) => ({ ...current, [key]: Math.min(max, Math.max(0, next - (next % step))) }));
                            }}
                            className={`mt-1 h-11 w-full rounded-xl border border-border px-3 ${INPUT_TEXT_CLASS}`}
                          />
                        </label>
                      ))}
                    </div>
                    <div className="mt-4 grid gap-2 sm:grid-cols-3">
                      {(
                        [
                          ["", "Không sao lưu thêm"],
                          ["7d", "Sao lưu 7 ngày"],
                          ["30d", "Sao lưu 30 ngày"],
                        ] as const
                      ).map(([value, label]) => (
                        <button
                          key={value || "none"}
                          type="button"
                          aria-pressed={addons.backup === value}
                          onClick={() => setAddons((current) => ({ ...current, backup: value }))}
                          className={choice(addons.backup === value)}
                        >
                          <span className={`block ${CARD_TITLE_CLASS}`}>{label}</span>
                        </button>
                      ))}
                    </div>
                    <p className={`mt-3 ${BODY_MUTED_CLASS}`}>Sao lưu chạy mỗi ngày trên toàn bộ ổ đĩa của máy.</p>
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
              </section>
            ) : null}

            {step === 3 ? (
              <section className={PANEL}>
                <h2 className={SUBSECTION_TITLE_CLASS}>Xác nhận đơn</h2>
                <label className={`mt-3 block ${FORM_LABEL_CLASS}`} htmlFor="cloud-vn-email">
                  Email nhận thông tin truy cập
                </label>
                <input
                  id="cloud-vn-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  readOnly={data.loggedIn}
                  onChange={(event) => setEmail(event.target.value)}
                  className={`mt-1 h-11 w-full rounded-xl border border-border px-3 ${INPUT_TEXT_CLASS}`}
                />
                <ul className={`mt-4 list-disc space-y-1 pl-5 ${BODY_MUTED_CLASS}`}>
                  <li>Máy được khởi tạo tự động sau khi thanh toán được xác nhận.</li>
                  <li>Máy không tự gia hạn. KEYON nhắc trước khi hết hạn.</li>
                  <li>Khi hết hạn, máy bị tạm ngưng và được giữ 7 ngày trước khi bị xóa.</li>
                </ul>
              </section>
            ) : null}

            {error ? <p className={FORM_ERROR_CLASS} role="alert">{error}</p> : null}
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
            <div className="mt-4 flex items-baseline justify-between gap-3">
              <span className={FORM_LABEL_CLASS}>Tổng thanh toán</span>
              <span className={SUMMARY_TOTAL_CLASS}>{formatVnd(priceVnd)}</span>
            </div>
            <p className={`mt-1 ${CARD_META_CLASS}`}>Giá đã bao gồm VAT. Mỗi đơn một máy.</p>
            <button
              type="button"
              disabled={loading || (step === 3 && !buyable)}
              onClick={onAction}
              className={`mt-4 hidden h-11 w-full items-center justify-center rounded-xl bg-accent px-4 text-white lg:inline-flex ${CTA_LABEL_CLASS} ${TRANSITION_UI} ${ELEVATION_CTA_HOVER} ${OPACITY_DISABLED}`}
            >
              {action}
            </button>
            {step === 3 && !buyable ? <p className={`mt-2 ${FORM_ERROR_CLASS}`}>Gói này hiện chưa mở bán.</p> : null}
          </aside>
        </div>
      </div>

      <div className={`fixed inset-x-0 bottom-0 flex items-center justify-between gap-3 border-t border-border bg-white px-4 py-3 lg:hidden ${Z_STICKY} ${ELEVATION_STICKY_UP}`}>
        <div className="min-w-0">
          <p className={`truncate ${CARD_META_CLASS}`}>{plan.key} · {term.months} tháng</p>
          <p className={CARD_PRICE_CLASS}>{formatVnd(priceVnd)}</p>
        </div>
        <button
          type="button"
          disabled={loading || (step === 3 && !buyable)}
          onClick={onAction}
          className={`inline-flex h-11 shrink-0 items-center justify-center rounded-xl bg-accent px-5 text-white ${CTA_LABEL_CLASS} ${TRANSITION_UI} ${OPACITY_DISABLED}`}
        >
          {action}
        </button>
      </div>
    </div>
  );
}

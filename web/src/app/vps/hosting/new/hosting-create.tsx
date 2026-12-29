"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Check, HardDrive, Scale, ShoppingCart } from "lucide-react";
import type { HostingCatalogPlan, HostingCatalogProduct, HostingCatalogVariant } from "@/server/cloudops/hosting-catalog";
import {
  BADGE_CLASS,
  BREADCRUMB_CLASS,
  BREADCRUMB_CURRENT_CLASS,
  CARD_META_CLASS,
  CARD_PRICE_CLASS,
  CARD_TITLE_CLASS,
  COMPARE_PRICE_CLASS,
  CTA_COMPACT_CLASS,
  CTA_LABEL_CLASS,
  EMPTY_BODY_CLASS,
  EMPTY_TITLE_CLASS,
  FORM_LABEL_CLASS,
  INLINE_PRICE_CLASS,
  INPUT_TEXT_CLASS,
  LINK_ACCENT_CLASS,
  SECTION_LEAD_CLASS,
  SECTION_TITLE_CLASS,
  SUMMARY_TOTAL_CLASS,
  TABLE_CELL_CLASS,
  TABLE_HEADER_CLASS,
} from "@/storefront/typography";
import { CARD_PORTAL, CTA_PRIMARY_EFFECT, ELEVATION_NONE, TRANSITION_COLORS } from "@/storefront/effects";
import { readPortalHostingDraft, writePortalHostingDraft } from "@/lib/portal-hosting-draft";
import { isCloudOpsHostingDomain, normalizeCloudOpsHostingDomain } from "@/lib/cloudops-order";

type PlanChoice = {
  product: HostingCatalogProduct;
  plan: HostingCatalogPlan;
};

function formatVnd(value: number) {
  return `${value.toLocaleString("vi-VN")} ₫`;
}

function listedPrice(plan: HostingCatalogPlan) {
  return plan.variants.find((row) => row.term === "1_MONTH") ?? plan.variants[0] ?? null;
}

function defaultVariant(plan: HostingCatalogPlan) {
  return plan.variants.find((row) => row.term === "1_MONTH") ?? plan.variants[0] ?? null;
}

function discountPercent(variant: HostingCatalogVariant) {
  if (!variant.compareAtPriceVnd || variant.compareAtPriceVnd <= variant.priceVnd) return null;
  return Math.round(((variant.compareAtPriceVnd - variant.priceVnd) / variant.compareAtPriceVnd) * 100);
}

export function HostingCreate({
  catalog,
  storefront,
}: {
  catalog: HostingCatalogProduct[];
  storefront: string;
}) {
  const plans = useMemo<PlanChoice[]>(
    () => catalog.flatMap((product) => product.plans.map((plan) => ({ product, plan }))),
    [catalog],
  );
  const [step, setStep] = useState(1);
  const [planKey, setPlanKey] = useState(plans[0]?.plan.key ?? "");
  const selected = plans.find((row) => row.plan.key === planKey) ?? null;
  const [variantId, setVariantId] = useState(defaultVariant(plans[0]?.plan ?? { key: "", name: "", summary: "", fit: "", specs: [], variants: [] })?.id ?? "");
  const variant = selected?.plan.variants.find((row) => row.id === variantId) ?? (selected ? defaultVariant(selected.plan) : null);
  const [siteName, setSiteName] = useState("");
  const [domain, setDomain] = useState("");
  const [compareOpen, setCompareOpen] = useState(false);
  const [draftReady, setDraftReady] = useState(false);
  const hostingDomain = normalizeCloudOpsHostingDomain(domain);
  const domainValid = isCloudOpsHostingDomain(hostingDomain);
  const canContinue = Boolean(selected && variant) && (step !== 2 || domainValid);

  useEffect(() => {
    const draft = readPortalHostingDraft();
    if (draft?.siteName) setSiteName(draft.siteName);
    if (draft?.domain) setDomain(draft.domain);
    setDraftReady(true);
  }, []);

  useEffect(() => {
    if (!draftReady) return;
    writePortalHostingDraft({ siteName, domain });
  }, [draftReady, siteName, domain]);
  const discount = variant ? discountPercent(variant) : null;
  const savings = variant?.compareAtPriceVnd && discount ? variant.compareAtPriceVnd - variant.priceVnd : 0;

  function choosePlan(next: PlanChoice) {
    setPlanKey(next.plan.key);
    const keep = next.plan.variants.find((row) => row.term === variant?.term);
    setVariantId((keep ?? defaultVariant(next.plan))?.id ?? "");
  }

  function goNext() {
    if (!canContinue) return;
    setStep((value) => Math.min(3, value + 1));
  }

  return (
    <div className="space-y-5">
      <p className={BREADCRUMB_CLASS}>
        <Link href="/hosting" className={LINK_ACCENT_CLASS}>
          Hosting
        </Link>
        <span className="px-2">›</span>
        <span className={BREADCRUMB_CURRENT_CLASS}>Đặt Hosting</span>
      </p>

      <div className="flex items-start gap-3">
        <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-white text-accent ring-1 ring-border">
          <HardDrive className="h-5 w-5" aria-hidden />
        </span>
        <div>
          <h1 className={SECTION_TITLE_CLASS}>Đặt Hosting</h1>
          <p className={`mt-1 ${SECTION_LEAD_CLASS}`}>Chọn gói, nhập tên miền, rồi thanh toán trên KEYON.</p>
        </div>
      </div>

      <ol className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        {[
          [1, "Chọn gói dịch vụ"],
          [2, "Thông tin website"],
          [3, "Xác nhận và đặt hàng"],
        ].map(([id, label], index) => {
          const current = Number(id);
          const done = step > current;
          const active = step === current;
          return (
            <li key={id} className="flex min-w-0 flex-1 items-center gap-3">
              <span
                className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                  active || done ? "bg-accent text-white" : "bg-white text-navy ring-1 ring-border"
                } ${BADGE_CLASS}`}
              >
                {id}
              </span>
              <span className={active ? CARD_TITLE_CLASS : CARD_META_CLASS}>{label}</span>
              {index < 2 ? <span className="hidden h-px flex-1 bg-border md:block" aria-hidden /> : null}
            </li>
          );
        })}
      </ol>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(17rem,0.72fr)]">
        <div className="space-y-4">
          {step === 1 ? (
            <>
              <section className={CARD_PORTAL}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className={CARD_TITLE_CLASS}>
                    <span className={`mr-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-accent text-white ${BADGE_CLASS}`}>1</span>
                    Chọn gói Hosting
                  </h2>
                  {plans.length > 1 ? (
                    <button type="button" onClick={() => setCompareOpen((value) => !value)} className={`inline-flex items-center gap-1 ${LINK_ACCENT_CLASS}`}>
                      <Scale className="h-4 w-4" aria-hidden />
                      {compareOpen ? "Ẩn so sánh" : "So sánh các gói dịch vụ"}
                    </button>
                  ) : null}
                </div>

                {plans.length === 0 ? (
                  <div className="mt-4">
                    <p className={EMPTY_TITLE_CLASS}>Chưa có gói Hosting để đăng ký</p>
                    <p className={`mt-2 ${EMPTY_BODY_CLASS}`}>KEYON chưa mở bán gói Hosting. Khi có gói đang bán, bạn chọn gói và thời hạn ngay trên trang này.</p>
                    <Link href="/support" className={`mt-4 inline-flex ${LINK_ACCENT_CLASS}`}>
                      Liên hệ hỗ trợ
                    </Link>
                  </div>
                ) : (
                  <div className="mt-4 grid gap-3 lg:grid-cols-3">
                    {plans.map((row) => {
                      const price = listedPrice(row.plan);
                      const on = row.plan.key === planKey;
                      return (
                        <article
                          key={row.plan.key}
                          className={`flex flex-col rounded-2xl border p-4 ${TRANSITION_COLORS} ${on ? "border-accent bg-white" : "border-border bg-white"} ${ELEVATION_NONE}`}
                        >
                          <h3 className={CARD_TITLE_CLASS}>{row.plan.name}</h3>
                          {row.plan.fit || row.plan.summary ? (
                            <p className={`mt-1 ${CARD_META_CLASS}`}>{row.plan.fit || row.plan.summary}</p>
                          ) : null}
                          {price?.sku ? <p className={`mt-1 ${CARD_META_CLASS}`}>Mã gói {price.sku}</p> : null}
                          {price ? (
                            <p className={`mt-3 ${CARD_PRICE_CLASS}`}>
                              {formatVnd(price.priceVnd)}
                              <span className={`mt-0.5 block font-normal ${CARD_META_CLASS}`}>12 tháng đầu</span>
                              {price.renewPriceVnd ? (
                                <span className={`block font-normal ${CARD_META_CLASS}`}>Gia hạn {formatVnd(price.renewPriceVnd)} / 12 tháng</span>
                              ) : null}
                            </p>
                          ) : null}
                          <ul className="mt-3 flex-1 space-y-1.5">
                            {row.plan.specs.map((spec) => (
                              <li key={`${row.plan.key}-${spec.label}`} className={`flex gap-2 ${CARD_META_CLASS}`}>
                                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" aria-hidden />
                                <span>
                                  {spec.label}: {spec.value}
                                </span>
                              </li>
                            ))}
                          </ul>
                          <button
                            type="button"
                            onClick={() => choosePlan(row)}
                            className={`mt-4 inline-flex h-10 w-full items-center justify-center rounded-xl ${
                              on ? "bg-accent text-white" : "border border-border text-navy"
                            } ${CTA_COMPACT_CLASS}`}
                          >
                            {on ? "✓ Đã chọn" : "Chọn gói"}
                          </button>
                        </article>
                      );
                    })}
                  </div>
                )}

                {compareOpen && plans.length > 1 ? <CompareTable plans={plans} /> : null}
              </section>

              <section className={CARD_PORTAL}>
                <h2 className={CARD_TITLE_CLASS}>
                  <span className={`mr-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-accent text-white ${BADGE_CLASS}`}>2</span>
                  Thời hạn sử dụng
                </h2>
                {!selected ? (
                  <p className={`mt-3 ${EMPTY_BODY_CLASS}`}>Chọn gói để xem thời hạn đang bán.</p>
                ) : (
                  <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    {selected.plan.variants.map((item) => {
                      const save = discountPercent(item);
                      const on = item.id === variant?.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setVariantId(item.id)}
                          className={`rounded-2xl border px-4 py-3 text-left ${TRANSITION_COLORS} ${on ? "border-accent" : "border-border"} ${ELEVATION_NONE}`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className={CARD_TITLE_CLASS}>{item.termLabel}</p>
                            {save ? <span className={`rounded-full bg-emerald-50 px-2 py-0.5 text-emerald-700 ${BADGE_CLASS}`}>Tiết kiệm {save}%</span> : null}
                          </div>
                          {item.sku ? <p className={`mt-1 ${CARD_META_CLASS}`}>Mã gói {item.sku}</p> : null}
                          <p className={`mt-2 ${CARD_PRICE_CLASS}`}>{formatVnd(item.priceVnd)}</p>
                          <p className={`mt-0.5 ${CARD_META_CLASS}`}>12 tháng đầu</p>
                          {item.renewPriceVnd ? <p className={`mt-0.5 ${CARD_META_CLASS}`}>Gia hạn {formatVnd(item.renewPriceVnd)}</p> : null}
                          {item.compareAtPriceVnd && save ? <p className={`mt-1 ${COMPARE_PRICE_CLASS}`}>{formatVnd(item.compareAtPriceVnd)}</p> : null}
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>
            </>
          ) : null}

          {step === 2 ? (
            <section className={CARD_PORTAL}>
              <h2 className={CARD_TITLE_CLASS}>Thông tin website</h2>
              <p className={`mt-2 ${SECTION_LEAD_CLASS}`}>Nhập tên miền sẽ gắn vào gói Hosting. Tên miền này được chuyển sang bước đặt hàng.</p>
              <label className="mt-4 block">
                <span className={FORM_LABEL_CLASS}>Tên website (không bắt buộc)</span>
                <input
                  value={siteName}
                  onChange={(event) => setSiteName(event.target.value)}
                  placeholder="Tên website của bạn"
                  className={`mt-1 h-10 w-full rounded-xl border border-border px-3 ${INPUT_TEXT_CLASS}`}
                />
              </label>
              <label className="mt-3 block">
                <span className={FORM_LABEL_CLASS}>Tên miền</span>
                <input
                  value={domain}
                  onChange={(event) => setDomain(event.target.value)}
                  placeholder="tenmien.vn"
                  autoCapitalize="none"
                  spellCheck={false}
                  className={`mt-1 h-10 w-full rounded-xl border border-border px-3 ${INPUT_TEXT_CLASS}`}
                />
              </label>
              {hostingDomain && !domainValid ? (
                <p className={`mt-2 ${CARD_META_CLASS}`}>Nhập tên miền hợp lệ, ví dụ tenmien.vn, không kèm http:// hoặc đường dẫn.</p>
              ) : null}
            </section>
          ) : null}

          {step === 3 ? (
            <section className={CARD_PORTAL}>
              <h2 className={CARD_TITLE_CLASS}>Xác nhận và đặt hàng</h2>
              {selected && variant ? (
                <dl className="mt-4 space-y-2">
                  <Row label="Gói dịch vụ" value={selected.plan.name} />
                  <Row label="Mã gói" value={variant.sku || "Chưa có"} />
                  <Row label="Thời hạn" value={variant.termLabel} />
                  <Row label="Giá 12 tháng đầu" value={formatVnd(variant.priceVnd)} price />
                  {variant.renewPriceVnd ? <Row label="Gia hạn 12 tháng tiếp theo" value={formatVnd(variant.renewPriceVnd)} price /> : null}
                  {siteName.trim() ? <Row label="Tên website" value={siteName.trim()} /> : null}
                  <Row label="Tên miền" value={hostingDomain} />
                </dl>
              ) : (
                <p className={`mt-3 ${EMPTY_BODY_CLASS}`}>Chưa có gói Hosting để đặt hàng.</p>
              )}
              <p className={`mt-4 ${SECTION_LEAD_CLASS}`}>
                Xác nhận gói và tên miền trên trang đặt hàng KEYON, sau đó thanh toán. KEYON cấp phát Hosting sau khi nhận thanh toán.
              </p>
            </section>
          ) : null}

          <div className="flex flex-wrap gap-3 xl:hidden">
            {step > 1 ? (
              <button type="button" onClick={() => setStep((value) => value - 1)} className={`inline-flex h-11 items-center rounded-xl border border-border px-4 ${CTA_LABEL_CLASS}`}>
                Quay lại
              </button>
            ) : null}
            <PrimaryAction
              step={step}
              canContinue={canContinue}
              selected={selected}
              variantId={variant?.id ?? ""}
              storefront={storefront}
              domain={hostingDomain}
              onNext={goNext}
            />
          </div>
        </div>

        <aside className="space-y-4">
          <section className={CARD_PORTAL}>
            <h2 className={`flex items-center gap-2 ${CARD_TITLE_CLASS}`}>
              <ShoppingCart className="h-4 w-4 text-accent" aria-hidden />
              Tóm tắt đơn hàng
            </h2>
            <dl className="mt-4 space-y-2">
              <Row label="Gói dịch vụ" value={selected?.plan.name || "Chưa chọn"} />
              <Row label="Mã gói" value={variant?.sku || "Chưa chọn"} />
              <Row label="Thời hạn" value={variant?.termLabel || "Chưa chọn"} />
              <Row
                label="Giá 12 tháng đầu"
                value={variant ? formatVnd(discount && variant.compareAtPriceVnd ? variant.compareAtPriceVnd : variant.priceVnd) : "Chưa có"}
                price={Boolean(variant)}
              />
              {variant?.renewPriceVnd ? <Row label="Gia hạn 12 tháng tiếp theo" value={formatVnd(variant.renewPriceVnd)} price /> : null}
              {discount && savings > 0 ? <Row label={`Giảm giá (${discount}%)`} value={`-${formatVnd(savings)}`} price /> : null}
            </dl>
            <div className="mt-4 border-t border-border pt-3">
              <p className={CARD_META_CLASS}>Tổng thanh toán</p>
              <p className={`mt-1 ${SUMMARY_TOTAL_CLASS}`}>{variant ? formatVnd(variant.priceVnd) : "Chưa có"}</p>
            </div>
            <div className="mt-4 hidden xl:block">
              {step > 1 ? (
                <button
                  type="button"
                  onClick={() => setStep((value) => value - 1)}
                  className={`mb-2 inline-flex h-11 w-full items-center justify-center rounded-xl border border-border ${CTA_LABEL_CLASS}`}
                >
                  Quay lại
                </button>
              ) : null}
              <PrimaryAction
                step={step}
                canContinue={canContinue}
                selected={selected}
                variantId={variant?.id ?? ""}
                storefront={storefront}
                domain={hostingDomain}
                onNext={goNext}
                wide
              />
            </div>
          </section>

          <section className={CARD_PORTAL}>
            <h2 className={CARD_TITLE_CLASS}>Bạn sẽ nhận được</h2>
            <ul className="mt-3 space-y-2">
              {(selected?.plan.specs.length
                ? selected.plan.specs.map((spec) => `${spec.label}: ${spec.value}`)
                : ["Gói Hosting chỉ hiện khi đã mở bán trên KEYON", "Đơn hàng tạo trên trang sản phẩm", "Hỗ trợ tiếng Việt trong giờ làm việc"]
              ).map((item) => (
                <li key={item} className={`flex gap-2 ${CARD_META_CLASS}`}>
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" aria-hidden />
                  {item}
                </li>
              ))}
            </ul>
          </section>

          <section className={CARD_PORTAL}>
            <h2 className={CARD_TITLE_CLASS}>Lưu ý</h2>
            <ul className={`mt-3 list-disc space-y-2 pl-4 ${CARD_META_CLASS}`}>
              <li>Dịch vụ được ghi nhận sau khi thanh toán và KEYON cấp phát.</li>
              <li>Bạn có thể liên hệ hỗ trợ để đổi gói sau khi dịch vụ đã ghi nhận.</li>
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}

function PrimaryAction({
  step,
  canContinue,
  selected,
  variantId,
  storefront,
  domain,
  onNext,
  wide,
}: {
  step: number;
  canContinue: boolean;
  selected: PlanChoice | null;
  variantId: string;
  storefront: string;
  domain: string;
  onNext: () => void;
  wide?: boolean;
}) {
  const width = wide ? "w-full justify-center" : "";
  if (step < 3) {
    return (
      <button
        type="button"
        disabled={!canContinue}
        onClick={onNext}
        className={`inline-flex h-11 items-center rounded-xl bg-accent px-4 text-white disabled:opacity-50 ${width} ${CTA_LABEL_CLASS} ${CTA_PRIMARY_EFFECT}`}
      >
        Tiếp tục →
      </button>
    );
  }
  if (selected) {
    return (
      <a
        href={`${storefront.replace(/\/$/, "")}/products/${selected.product.slug}/configure?plan=${encodeURIComponent(selected.plan.name)}&variant=${encodeURIComponent(variantId)}${domain.trim() ? `&domain=${encodeURIComponent(domain.trim())}` : ""}`}
        className={`inline-flex h-11 items-center rounded-xl bg-accent px-4 text-white ${width} ${CTA_LABEL_CLASS} ${CTA_PRIMARY_EFFECT}`}
      >
        Đặt hàng trên KEYON
      </a>
    );
  }
  return (
    <Link href="/support" className={`inline-flex h-11 items-center rounded-xl bg-navy px-4 text-white ${width} ${CTA_LABEL_CLASS}`}>
      Liên hệ hỗ trợ
    </Link>
  );
}

function CompareTable({ plans }: { plans: PlanChoice[] }) {
  const labels = [...new Set(plans.flatMap((row) => row.plan.specs.map((spec) => spec.label)))];
  return (
    <div className="mt-5 overflow-x-auto">
      <table className="min-w-full text-left">
        <thead>
          <tr>
            <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Thông số</th>
            {plans.map((row) => (
              <th key={row.plan.key} className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>
                {row.plan.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {labels.map((label) => (
            <tr key={label} className="border-t border-border">
              <td className={`py-2 pr-3 ${TABLE_CELL_CLASS}`}>{label}</td>
              {plans.map((row) => (
                <td key={`${row.plan.key}-${label}`} className={`py-2 pr-3 ${TABLE_CELL_CLASS}`}>
                  {row.plan.specs.find((spec) => spec.label === label)?.value || "—"}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Row({ label, value, price }: { label: string; value: string; price?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className={CARD_META_CLASS}>{label}</dt>
      <dd className={price ? INLINE_PRICE_CLASS : CARD_TITLE_CLASS}>{value}</dd>
    </div>
  );
}

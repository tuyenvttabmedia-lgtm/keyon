import Link from "next/link";
import { formatVnd } from "@/storefront/components/shop/shop-utils";
import { LANDING_CRUMB_GAP } from "@/storefront/components/marketing/hero-shell";
import type { HostingCatalogProduct } from "@/server/cloudops/hosting-catalog";
import { hostingCardSpecs } from "@/storefront/lib/cloud-pdp";
import { shopCategoryCopy } from "@/storefront/lib/shop-copy";
import {
  BADGE_CLASS,
  BODY_MUTED_CLASS,
  BREADCRUMB_CLASS,
  BREADCRUMB_CURRENT_CLASS,
  CARD_META_CLASS,
  CARD_PRICE_CLASS,
  CARD_TITLE_CLASS,
  CTA_LABEL_CLASS,
  FIELD_VALUE_CLASS,
  FORM_LABEL_CLASS,
  PAGE_TITLE_CLASS,
  SECTION_LEAD_CLASS,
  SECTION_TITLE_CLASS,
  SUBSECTION_TITLE_CLASS,
} from "@/storefront/typography";
import { ELEVATION_HAIRLINE, HOVER_LIFT_CARD, TRANSITION_PANEL } from "@/storefront/effects";

export function HostingCategoryView({ products }: { products: HostingCatalogProduct[] }) {
  const copy = shopCategoryCopy("hosting");
  const plans = products.flatMap((product) =>
    product.plans.map((plan) => ({ product, plan })),
  );

  return (
    <div className="bg-white">
      <section className="border-b border-border bg-white">
        <div className="home-container home-section">
          <nav className={`${LANDING_CRUMB_GAP} ${BREADCRUMB_CLASS}`} aria-label="Breadcrumb">
            <ol className="flex flex-wrap items-center gap-1.5">
              <li>
                <Link href="/" className="transition hover:text-accent">
                  Trang chủ
                </Link>
              </li>
              <li aria-hidden>›</li>
              <li>
                <Link href="/products" className="transition hover:text-accent">
                  Sản phẩm
                </Link>
              </li>
              <li aria-hidden>›</li>
              <li className={BREADCRUMB_CURRENT_CLASS}>Hosting</li>
            </ol>
          </nav>
          <h1 className={PAGE_TITLE_CLASS}>Hosting</h1>
          <p className={`mt-3 max-w-3xl ${SECTION_LEAD_CLASS}`}>{copy.lead}</p>
          <ol className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { n: "01", title: "Chọn gói", body: "Dung lượng, website và hộp thư theo từng gói." },
              { n: "02", title: "Nhập tên miền", body: "Tên miền được gửi kèm đơn Hosting." },
              { n: "03", title: "Thanh toán", body: "Đơn tự phục vụ theo thời hạn của gói." },
              { n: "04", title: "Bàn giao", body: "Thông tin dịch vụ gửi sau khi đơn được xử lý." },
            ].map((step) => (
              <li key={step.n} className={`rounded-2xl border border-border bg-surface px-4 py-3 ${ELEVATION_HAIRLINE}`}>
                <p className={`${BADGE_CLASS} text-accent`}>{step.n}</p>
                <p className={`mt-1 ${CARD_TITLE_CLASS}`}>{step.title}</p>
                <p className={`mt-1 ${CARD_META_CLASS}`}>{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="home-container py-8 md:py-10">
        <h2 className={SECTION_TITLE_CLASS}>Các gói Hosting</h2>
        <p className={`mt-2 max-w-3xl ${SECTION_LEAD_CLASS}`}>
          Mỗi gói có thông số riêng. Chọn gói, nhập tên miền, rồi thanh toán.
        </p>
        {plans.length === 0 ? (
          <p className={`mt-6 ${BODY_MUTED_CLASS}`}>Chưa có gói Hosting đang mở bán.</p>
        ) : (
          <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {plans.map(({ product, plan }) => {
              const price = plan.variants[0];
              return (
                <article
                  key={plan.key}
                  className={`flex flex-col rounded-2xl border border-border bg-white p-5 ${ELEVATION_HAIRLINE} ${TRANSITION_PANEL} ${HOVER_LIFT_CARD}`}
                >
                  <p className={`${BADGE_CLASS} text-accent`}>{product.name}</p>
                  <h3 className={`mt-1 ${SUBSECTION_TITLE_CLASS}`}>{plan.name}</h3>
                  {plan.summary ? <p className={`mt-2 ${BODY_MUTED_CLASS}`}>{plan.summary}</p> : null}
                  <dl className="mt-3">
                    {hostingCardSpecs(plan.specs).map((row) => (
                      <div key={row.label} className="flex items-start justify-between gap-3 border-b border-border/70 py-1.5">
                        <dt className={FORM_LABEL_CLASS}>{row.label}</dt>
                        <dd className={`text-right ${FIELD_VALUE_CLASS}`}>{row.value}</dd>
                      </div>
                    ))}
                  </dl>
                  {price ? (
                    <p className={`mt-4 ${CARD_PRICE_CLASS}`}>
                      {formatVnd(price.priceVnd)}
                      <span className={`ml-1 ${CARD_META_CLASS}`}> · {price.termLabel}</span>
                    </p>
                  ) : null}
                  <Link
                    href={`/products/${product.slug}/configure?plan=${encodeURIComponent(plan.name)}${price ? `&variant=${price.id}` : ""}`}
                    className={`mt-4 inline-flex h-11 items-center justify-center rounded-xl bg-accent px-4 ${CTA_LABEL_CLASS} text-white`}
                  >
                    Chọn gói
                  </Link>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

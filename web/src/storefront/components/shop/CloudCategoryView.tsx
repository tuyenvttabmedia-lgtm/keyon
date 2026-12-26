import Image from "next/image";
import Link from "next/link";
import { Cloud, Monitor, Server } from "lucide-react";
import { formatVnd } from "@/storefront/components/shop/shop-utils";
import { LANDING_CRUMB_GAP } from "@/storefront/components/marketing/hero-shell";
import type { CloudFamilyCard } from "@/storefront/lib/cloud-families";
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

function familyIcon(slug: string) {
  if (slug.includes("windows")) return Monitor;
  if (slug.includes("dedicated")) return Server;
  return Cloud;
}

export function CloudCategoryView({ families }: { families: CloudFamilyCard[] }) {
  const copy = shopCategoryCopy("cloud");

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
              <li className={BREADCRUMB_CURRENT_CLASS}>VPS & Máy chủ</li>
            </ol>
          </nav>
          <h1 className={PAGE_TITLE_CLASS}>VPS & Máy chủ</h1>
          <p className={`mt-3 max-w-3xl ${SECTION_LEAD_CLASS}`}>{copy.lead}</p>
          <ol className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { n: "01", title: "Chọn dòng máy", body: "VPS Linux, VPS Windows hoặc Dedicated Server." },
              { n: "02", title: "Chọn gói", body: "CPU, RAM và storage ghi trên từng gói." },
              { n: "03", title: "Cấu hình", body: "Thời hạn, khu vực đặt máy và hệ điều hành." },
              { n: "04", title: "Thanh toán", body: "Đơn tự phục vụ hoặc yêu cầu tư vấn theo gói." },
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
        <h2 className={SECTION_TITLE_CLASS}>Chọn dòng máy</h2>
        <p className={`mt-2 max-w-3xl ${SECTION_LEAD_CLASS}`}>
          Mỗi dòng máy có các gói riêng. Chọn dòng máy, rồi chọn gói trước khi cấu hình khu vực và thời hạn.
        </p>
        <div className="mt-6 grid gap-4 lg:grid-cols-3">
          {families.map((family) => {
            const Icon = familyIcon(family.slug);
            const specs = [
              { label: "CPU", value: family.cpu },
              { label: "RAM", value: family.ram },
              { label: "Storage", value: family.storage },
              { label: "Băng thông", value: family.bandwidth },
              { label: "Hệ điều hành", value: family.os },
            ].filter((row) => row.value);
            return (
              <article
                key={family.slug}
                className={`flex flex-col rounded-2xl border border-border bg-white p-5 ${ELEVATION_HAIRLINE} ${TRANSITION_PANEL} ${HOVER_LIFT_CARD}`}
              >
                <div className="flex items-start gap-3">
                  <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-surface">
                    {family.imageUrl ? (
                      <Image src={family.imageUrl} alt="" fill className="object-contain p-1" sizes="56px" />
                    ) : (
                      <Icon className="m-3 h-8 w-8 text-accent" aria-hidden />
                    )}
                  </span>
                  <div className="min-w-0">
                    <h3 className={SUBSECTION_TITLE_CLASS}>{family.name}</h3>
                    <p className={`mt-1 ${BADGE_CLASS} text-accent`}>
                      {family.buyable ? "Đăng ký trực tuyến" : "Tư vấn trước khi đặt"}
                    </p>
                  </div>
                </div>
                {family.shortDescription ? (
                  <p className={`mt-3 ${BODY_MUTED_CLASS}`}>{family.shortDescription}</p>
                ) : null}
                <p className={`mt-3 ${CARD_META_CLASS}`}>
                  {family.planCount} gói · cấu hình từ gói thấp nhất
                </p>
                <dl className="mt-3">
                  {specs.map((row) => (
                    <div key={row.label} className="flex items-start justify-between gap-3 border-b border-border/70 py-1.5">
                      <dt className={FORM_LABEL_CLASS}>{row.label}</dt>
                      <dd className={`text-right ${FIELD_VALUE_CLASS}`}>{row.value}</dd>
                    </div>
                  ))}
                </dl>
                <p className={`mt-4 ${CARD_PRICE_CLASS}`}>
                  Từ {formatVnd(family.priceFromVnd)}
                  {family.termLabel ? <span className={`ml-1 ${CARD_META_CLASS}`}> · {family.termLabel}</span> : null}
                </p>
                <Link
                  href={family.href}
                  className={`mt-4 inline-flex h-11 items-center justify-center rounded-xl bg-accent px-4 ${CTA_LABEL_CLASS} text-white`}
                >
                  Xem các gói
                </Link>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}

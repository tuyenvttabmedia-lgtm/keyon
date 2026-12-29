import Image from "next/image";
import Link from "next/link";
import { BadgeCheck, Check, Globe, Headset, LayoutTemplate, MapPin, Receipt } from "lucide-react";
import { hostingCategoryHref } from "@/lib/cloud-product-pages";
import { formatVnd } from "@/storefront/components/shop/shop-utils";
import { HostingLocationCta, HostingPlanPicker } from "@/storefront/components/shop/HostingPlanPicker";
import type { HostingCatalogProduct } from "@/server/cloudops/hosting-catalog";
import { buildHostingLocations, hostingLocationName, initialHostingLocation, type HostingLocation } from "@/storefront/lib/hosting-buy";
import {
  BADGE_CLASS,
  BODY_CLASS,
  BODY_MUTED_CLASS,
  BREADCRUMB_CLASS,
  BREADCRUMB_CURRENT_CLASS,
  CARD_TITLE_CLASS,
  CTA_LABEL_CLASS,
  HERO_TITLE_CLASS,
  OVERLINE_CLASS,
  PAGE_LEAD_CLASS,
  SECTION_LEAD_CLASS,
  SECTION_TITLE_CLASS,
  SUBSECTION_TITLE_CLASS,
} from "@/storefront/typography";
import {
  CARD_MARKETING,
  ELEVATION_CTA_HOVER,
  HOVER_LINK_ACCENT,
  TRANSITION_UI,
} from "@/storefront/effects";

const HOSTING_CARD_HOVER = `${CARD_MARKETING} hover:border-accent/40`;

function locationCard(location: HostingLocation) {
  const summary =
    location.id === "vn"
      ? "Hosting đặt tại Việt Nam cho website hướng đến người dùng trong nước."
      : "Hosting đặt tại hạ tầng nước ngoài cho website, blog và email theo tên miền.";
  if (!location.plans.length) {
    return { summary, points: [] as string[], cta: `Xem Hosting ${hostingLocationName(location)}` };
  }
  const lowest = location.plans.reduce((min, plan) => (plan.priceVnd < min.priceVnd ? plan : min));
  const points = [
    `${location.plans.length} gói đang bán`,
    `Giá từ ${formatVnd(lowest.priceVnd)} · ${lowest.termLabel}`,
  ];
  if (location.plans.every((plan) => plan.specs.some((row) => row.label === "SSL"))) {
    points.push("SSL có trong các gói");
  }
  return { summary, points, cta: `Chọn Hosting ${hostingLocationName(location)}` };
}

export function HostingCategoryView({
  products,
  initialLocation,
}: {
  products: HostingCatalogProduct[];
  initialLocation?: string;
}) {
  const locations = buildHostingLocations(products);

  return (
    <div className="bg-white">
      <section className="border-b border-border bg-gradient-to-br from-sky-50 via-white to-accent-soft/40">
        <div className="home-container pb-10 pt-6 lg:pb-12">
          <div className="grid items-stretch gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(16rem,0.85fr)]">
            <div className="flex flex-col justify-center">
              <nav className={BREADCRUMB_CLASS} aria-label="Breadcrumb">
                <ol className="flex flex-wrap items-center gap-1.5">
                  <li>
                    <Link href="/" className={HOVER_LINK_ACCENT}>
                      Trang chủ
                    </Link>
                  </li>
                  <li aria-hidden>›</li>
                  <li>
                    <Link href="/products" className={HOVER_LINK_ACCENT}>
                      Sản phẩm
                    </Link>
                  </li>
                  <li aria-hidden>›</li>
                  <li className={BREADCRUMB_CURRENT_CLASS}>Hosting</li>
                </ol>
              </nav>
              <p className={`mt-4 inline-flex w-fit self-start rounded-full bg-accent px-3 py-1 ${OVERLINE_CLASS} text-white`}>Cloud và hạ tầng</p>
              <h1 className={`mt-3 ${HERO_TITLE_CLASS}`}>Web Hosting</h1>
              <p className={`mt-3 max-w-xl ${PAGE_LEAD_CLASS}`}>
                Chọn Web Hosting tại Việt Nam hoặc nước ngoài cho website và email theo tên miền. Bạn chọn gói, thời hạn và nhập tên miền trước khi thanh toán.
              </p>
            </div>
            <div className="relative mx-auto flex h-32 w-full max-w-[11rem] items-center justify-center sm:h-36 lg:h-full lg:max-w-none lg:justify-start">
              <Image
                src="/services/cloud-hero-servers.webp"
                alt="Máy chủ Hosting"
                width={389}
                height={280}
                priority
                className="h-full w-auto max-h-full max-w-full object-contain lg:-translate-x-3"
                sizes="(min-width: 1024px) 320px, 45vw"
              />
            </div>
          </div>
          <ul className="mt-8 grid gap-4 sm:grid-cols-3">
            {[
              { Icon: LayoutTemplate, title: "Thông số hiện trên gói", desc: "Website, email, dung lượng và giá ghi trước khi đặt." },
              { Icon: MapPin, title: "Vị trí chọn trước", desc: "Hosting Việt Nam hoặc Hosting nước ngoài." },
              { Icon: Receipt, title: "Thanh toán trên KEYON", desc: "Thông tin dịch vụ giao khi Hosting đã sẵn sàng." },
            ].map((item) => (
              <li key={item.title} className="flex gap-3">
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-accent ring-1 ring-border">
                  <item.Icon className="h-4 w-4" aria-hidden />
                </span>
                <span>
                  <span className={`block ${CARD_TITLE_CLASS}`}>{item.title}</span>
                  <span className={`mt-0.5 block ${BODY_MUTED_CLASS}`}>{item.desc}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="vi-tri-hosting" className="home-container scroll-mt-24 py-8 md:py-12">
        <h2 className={SECTION_TITLE_CLASS}>Chọn vị trí Hosting phù hợp với nhu cầu của bạn</h2>
        <p className={`mt-2 w-full max-w-none ${SECTION_LEAD_CLASS}`}>
          Hai lựa chọn vị trí: Việt Nam và nước ngoài. Mỗi vị trí có bảng gói và thông số riêng.
        </p>
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {locations.map((location) => {
            const Icon = location.id === "vn" ? MapPin : Globe;
            const card = locationCard(location);
            return (
              <article key={location.id} className={`flex flex-col p-5 ${HOSTING_CARD_HOVER}`}>
                <div className="flex items-center gap-3">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                    <Icon className="h-6 w-6" aria-hidden />
                  </span>
                  <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3 gap-y-1">
                    <h3 className={SUBSECTION_TITLE_CLASS}>Hosting {hostingLocationName(location)}</h3>
                    {location.plans.length ? null : (
                      <span className={`shrink-0 rounded-full bg-surface px-2.5 py-1 ${BADGE_CLASS} text-muted`}>
                        Chưa mở bán
                      </span>
                    )}
                  </div>
                </div>
                <p className={`mt-3 ${BODY_MUTED_CLASS}`}>{card.summary}</p>
                {location.plans.length ? (
                  <ul className="mb-5 mt-4 space-y-2">
                    {card.points.map((point) => (
                      <li key={point} className={`flex items-start gap-2 ${BODY_CLASS}`}>
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className={`mb-5 mt-4 ${BODY_CLASS}`}>
                    Gửi nhu cầu Hosting {hostingLocationName(location)} để KEYON tư vấn phương án phù hợp.
                  </p>
                )}
                <HostingLocationCta
                  location={location.id}
                  href={hostingCategoryHref(location.id)}
                  className={`mt-auto inline-flex h-11 items-center justify-center rounded-xl bg-accent px-4 text-white ${CTA_LABEL_CLASS} ${TRANSITION_UI} ${ELEVATION_CTA_HOVER}`}
                >
                  {card.cta} →
                </HostingLocationCta>
              </article>
            );
          })}
        </div>
      </section>

      <section className="border-y border-accent/25 bg-accent-soft">
        <div className="home-container py-8 md:py-10">
          <h2 className={SECTION_TITLE_CLASS}>Quy trình đặt Hosting</h2>
          <p className={`mt-2 w-full max-w-none ${SECTION_LEAD_CLASS}`}>
            Bốn bước trên KEYON: chọn vị trí, chọn gói, chọn thời hạn và nhập tên miền, rồi thanh toán.
          </p>
          <ol className="mt-5 grid gap-3 md:grid-cols-4">
            {[
              { n: "1", title: "Chọn vị trí", body: "Hosting Việt Nam hoặc Hosting nước ngoài." },
              { n: "2", title: "Chọn gói", body: "So sánh website, hộp thư và dung lượng." },
              { n: "3", title: "Thời hạn và tên miền", body: "Chọn thời hạn và nhập tên miền gắn với gói." },
              { n: "4", title: "Thanh toán", body: "Thanh toán trên KEYON. Hosting khởi tạo sau khi đơn được xác nhận." },
            ].map((step) => (
              <li key={step.n} className={`p-4 ${HOSTING_CARD_HOVER}`}>
                <div className="flex items-center gap-2">
                  <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent ${BADGE_CLASS} text-white`}>
                    {step.n}
                  </span>
                  <p className={CARD_TITLE_CLASS}>{step.title}</p>
                </div>
                <p className={`mt-2 ${BODY_MUTED_CLASS}`}>{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <HostingPlanPicker locations={locations} initialLocation={initialHostingLocation(locations, initialLocation)} />

      <section className="border-t border-border bg-surface">
        <div className="home-container py-8 md:py-12">
          <h2 className={SECTION_TITLE_CLASS}>Vì sao chọn Hosting tại KEYON?</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { Icon: BadgeCheck, title: "Một luồng đặt Hosting", desc: "Chọn vị trí, gói, tên miền rồi thanh toán trên cùng một hành trình." },
              { Icon: Receipt, title: "Giá theo gói", desc: "Giá hiển thị đã gồm VAT. Mỗi đơn một gói Hosting." },
              { Icon: MapPin, title: "Vị trí rõ trước khi đặt", desc: "Bảng gói đổi theo Việt Nam hoặc nước ngoài đã chọn." },
              { Icon: Headset, title: "Hỗ trợ trong Tài khoản", desc: "Gửi yêu cầu hỗ trợ và theo dõi lịch sử ngay trên KEYON." },
            ].map((item) => (
              <article key={item.title} className={`p-4 ${HOSTING_CARD_HOVER}`}>
                <div className="flex items-center gap-2">
                  <item.Icon className="h-5 w-5 shrink-0 text-accent" aria-hidden />
                  <h3 className={CARD_TITLE_CLASS}>{item.title}</h3>
                </div>
                <p className={`mt-2 ${BODY_MUTED_CLASS}`}>{item.desc}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

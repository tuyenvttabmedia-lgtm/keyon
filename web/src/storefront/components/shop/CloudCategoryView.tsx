import Image from "next/image";
import Link from "next/link";
import { Check, Cloud, Monitor, Server } from "lucide-react";
import { CloudPlanPicker } from "@/storefront/components/shop/CloudPlanPicker";
import { LANDING_CRUMB_GAP } from "@/storefront/components/marketing/hero-shell";
import type { CloudBuyService, CloudBuyServiceId } from "@/storefront/lib/cloud-buy-catalog";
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
import { ELEVATION_HAIRLINE, HOVER_LIFT_CARD, TRANSITION_PANEL } from "@/storefront/effects";

function serviceIcon(id: CloudBuyServiceId) {
  if (id === "windows") return Monitor;
  if (id === "dedicated") return Server;
  return Cloud;
}

export function CloudCategoryView({
  services,
  initialService,
  initialLocation,
}: {
  services: CloudBuyService[];
  initialService: CloudBuyServiceId;
  initialLocation: string;
}) {
  return (
    <div className="bg-white">
      <section className="border-b border-border bg-surface">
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
          <p className={`mt-4 ${OVERLINE_CLASS} text-accent`}>Cloud và hạ tầng</p>
          <h1 className={`mt-2 ${HERO_TITLE_CLASS}`}>VPS & Máy chủ</h1>
          <p className={`mt-3 max-w-3xl ${PAGE_LEAD_CLASS}`}>
            Chọn VPS Linux, VPS Windows hoặc Dedicated Server. Sau đó chọn vị trí, cấu hình và hệ điều hành trước khi thanh toán.
          </p>
          <ul className="mt-6 grid gap-3 sm:grid-cols-3">
            {[
              { title: "Cấu hình ghi trên gói", desc: "CPU, RAM, ổ cứng và giá hiện trước khi đặt." },
              { title: "Vị trí chọn trước", desc: "Việt Nam hoặc khu vực quốc tế, tùy dịch vụ." },
              { title: "Thanh toán trên KEYON", desc: "Thông tin truy cập giao khi máy đã sẵn sàng." },
            ].map((item) => (
              <li key={item.title} className={`rounded-2xl border border-border bg-white px-4 py-3 ${ELEVATION_HAIRLINE}`}>
                <p className={CARD_TITLE_CLASS}>{item.title}</p>
                <p className={`mt-1 ${BODY_MUTED_CLASS}`}>{item.desc}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="dich-vu" className="home-container scroll-mt-24 py-8 md:py-10">
        <h2 className={SECTION_TITLE_CLASS}>Chọn dịch vụ phù hợp</h2>
        <p className={`mt-2 max-w-3xl ${SECTION_LEAD_CLASS}`}>
          Ba dòng sản phẩm. VPS chọn tiếp vị trí Việt Nam hoặc quốc tế. Dedicated Server đặt tại khu vực quốc tế.
        </p>
        <div className="mt-6 grid gap-4 lg:grid-cols-3">
          {services.map((service) => {
            const Icon = serviceIcon(service.id);
            return (
              <article
                key={service.id}
                className={`flex flex-col rounded-2xl border border-border bg-white p-5 ${ELEVATION_HAIRLINE} ${TRANSITION_PANEL} ${HOVER_LIFT_CARD}`}
              >
                <span className="relative flex h-14 w-14 items-center justify-center overflow-hidden rounded-xl bg-surface">
                  {service.imageUrl ? (
                    <Image src={service.imageUrl} alt="" fill className="object-contain p-1" sizes="56px" />
                  ) : (
                    <Icon className="h-7 w-7 text-accent" aria-hidden />
                  )}
                </span>
                <h3 className={`mt-4 ${SUBSECTION_TITLE_CLASS}`}>{service.title}</h3>
                <p className={`mt-2 ${BODY_MUTED_CLASS}`}>{service.summary}</p>
                <ul className="mt-4 space-y-2">
                  {service.points.map((point) => (
                    <li key={point} className={`flex items-start gap-2 ${BODY_CLASS}`}>
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
                <Link
                  href={`/categories/cloud?dich-vu=${service.id}#cau-hinh`}
                  className={`mt-5 inline-flex h-11 items-center justify-center rounded-xl bg-accent px-4 text-white ${CTA_LABEL_CLASS}`}
                >
                  {service.cta}
                </Link>
              </article>
            );
          })}
        </div>
      </section>

      <section className="border-y border-border bg-surface">
        <div className="home-container py-8 md:py-10">
          <h2 className={SECTION_TITLE_CLASS}>Quy trình mua đơn giản</h2>
          <ol className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { n: "01", title: "Chọn dịch vụ", body: "VPS Linux, VPS Windows hoặc Dedicated Server." },
              { n: "02", title: "Chọn vị trí", body: "Việt Nam hoặc khu vực quốc tế còn bán." },
              { n: "03", title: "Chọn cấu hình và hệ điều hành", body: "Gói, thời hạn và hệ điều hành theo vị trí đã chọn." },
              { n: "04", title: "Thanh toán", body: "Thanh toán trên KEYON. Máy được khởi tạo sau khi đơn được xác nhận." },
            ].map((step) => (
              <li key={step.n} className={`rounded-2xl border border-border bg-white px-4 py-3 ${ELEVATION_HAIRLINE}`}>
                <p className={`${BADGE_CLASS} text-accent`}>{step.n}</p>
                <p className={`mt-1 ${CARD_TITLE_CLASS}`}>{step.title}</p>
                <p className={`mt-1 ${BODY_MUTED_CLASS}`}>{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <CloudPlanPicker services={services} initialService={initialService} initialLocation={initialLocation} />

      <section className="border-t border-border bg-surface">
        <div className="home-container py-8 md:py-10">
          <h2 className={SECTION_TITLE_CLASS}>Vì sao chọn máy chủ tại KEYON?</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { title: "Một luồng đặt máy", desc: "Chọn dịch vụ, vị trí, cấu hình rồi thanh toán trên cùng một hành trình." },
              { title: "Giá theo gói", desc: "Giá hiển thị đã gồm VAT và đổi theo thời hạn đã chọn." },
              { title: "Bàn giao rõ", desc: "Thông tin truy cập chỉ giao khi máy đã sẵn sàng." },
              { title: "Hỗ trợ trong Tài khoản", desc: "Gửi yêu cầu hỗ trợ và theo dõi lịch sử ngay trên KEYON." },
            ].map((item) => (
              <article key={item.title} className={`rounded-2xl border border-border bg-white p-4 ${ELEVATION_HAIRLINE}`}>
                <h3 className={CARD_TITLE_CLASS}>{item.title}</h3>
                <p className={`mt-2 ${BODY_MUTED_CLASS}`}>{item.desc}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

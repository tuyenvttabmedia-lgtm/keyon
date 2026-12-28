import Image from "next/image";
import Link from "next/link";
import { BadgeCheck, Check, Cloud, Headset, MapPin, Monitor, Receipt, Server, Zap } from "lucide-react";
import { CloudPlanPicker } from "@/storefront/components/shop/CloudPlanPicker";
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
import {
  CARD_MARKETING,
  ELEVATION_CTA_HOVER,
  HOVER_LINK_ACCENT,
  TRANSITION_UI,
} from "@/storefront/effects";

const CLOUD_CARD_HOVER = `${CARD_MARKETING} hover:border-accent/40`;

const SERVICE_ART: Record<CloudBuyServiceId, string> = {
  linux: "/services/cloud-vps-linux.webp",
  windows: "/services/cloud-vps-windows.webp",
  dedicated: "/services/cloud-dedicated.webp",
};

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
                <li className={BREADCRUMB_CURRENT_CLASS}>VPS & Máy chủ</li>
              </ol>
            </nav>
            <p className={`mt-4 inline-flex w-fit self-start rounded-full bg-accent px-3 py-1 ${OVERLINE_CLASS} text-white`}>Cloud và hạ tầng</p>
            <h1 className={`mt-3 ${HERO_TITLE_CLASS}`}>VPS & Máy chủ Cloud</h1>
            <p className={`mt-3 max-w-2xl ${PAGE_LEAD_CLASS}`}>
              Chọn VPS Linux, VPS Windows hoặc Dedicated Server cho website, ứng dụng và hệ thống. Bạn chọn vị trí, cấu hình và hệ điều hành trước khi thanh toán.
            </p>
          </div>
          <div className="relative mx-auto h-32 w-full max-w-[14rem] sm:h-36 lg:h-auto lg:min-h-0 lg:max-w-none lg:self-stretch">
            <Image
              src="/services/cloud-hero.jpg"
              alt="Máy chủ cloud đặt trên nền tảng"
              fill
              priority
              className="object-contain object-center lg:object-right"
              sizes="(min-width: 1024px) 420px, 60vw"
            />
          </div>
          </div>
          <ul className="mt-8 grid gap-4 sm:grid-cols-3">
            {[
              { Icon: Zap, title: "Cấu hình hiện trên gói", desc: "CPU, RAM, ổ cứng và giá ghi trước khi đặt." },
              { Icon: MapPin, title: "Vị trí chọn trước", desc: "Việt Nam hoặc khu vực quốc tế, tùy dịch vụ." },
              { Icon: Receipt, title: "Thanh toán trên KEYON", desc: "Thông tin truy cập giao khi máy đã sẵn sàng." },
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

      <section id="dich-vu" className="home-container scroll-mt-24 py-8 md:py-12">
        <h2 className={SECTION_TITLE_CLASS}>Chọn dịch vụ phù hợp với nhu cầu của bạn</h2>
        <p className={`mt-2 w-full max-w-none ${SECTION_LEAD_CLASS}`}>
          Ba dòng sản phẩm. VPS chọn tiếp vị trí Việt Nam hoặc quốc tế. Dedicated Server đặt tại Mumbai, Singapore hoặc Sydney.
        </p>
        <div className="mt-6 grid gap-4 lg:grid-cols-3">
          {services.map((service) => {
            const Icon = serviceIcon(service.id);
            return (
              <article key={service.id} className={`flex flex-col ${CLOUD_CARD_HOVER}`}>
                <div className="relative flex h-44 items-center justify-center bg-transparent">
                  <Image src={SERVICE_ART[service.id]} alt="" fill className="object-contain p-4" sizes="360px" />
                  <Icon className="sr-only" aria-hidden />
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <h3 className={SUBSECTION_TITLE_CLASS}>{service.title}</h3>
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
                    className={`mt-5 inline-flex h-11 items-center justify-center rounded-xl bg-accent px-4 text-white ${CTA_LABEL_CLASS} ${TRANSITION_UI} ${ELEVATION_CTA_HOVER}`}
                  >
                    {service.cta} →
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="border-y border-accent/25 bg-accent-soft">
        <div className="home-container py-10 md:py-14">
          <h2 className={SECTION_TITLE_CLASS}>Quy trình đặt máy</h2>
          <p className={`mt-2 w-full max-w-none ${SECTION_LEAD_CLASS}`}>
            Bốn bước trên KEYON: chọn dịch vụ, chọn vị trí, chọn cấu hình và hệ điều hành, rồi thanh toán.
          </p>
          <ol className="relative mt-8 grid gap-4 md:grid-cols-4">
            <span className="pointer-events-none absolute left-[12%] right-[12%] top-10 hidden h-0.5 bg-accent/35 md:block" aria-hidden />
            {[
              { n: "1", title: "Chọn dịch vụ", body: "VPS Linux, VPS Windows hoặc Dedicated Server." },
              { n: "2", title: "Chọn vị trí", body: "Việt Nam hoặc khu vực quốc tế, tùy dịch vụ." },
              { n: "3", title: "Chọn cấu hình và hệ điều hành", body: "Chọn gói, thời hạn và hệ điều hành." },
              { n: "4", title: "Thanh toán", body: "Thanh toán trên KEYON. Máy khởi tạo sau khi đơn được xác nhận." },
            ].map((step) => (
              <li key={step.n} className={`relative p-5 ${CLOUD_CARD_HOVER}`}>
                <span className={`relative z-10 flex h-11 w-11 items-center justify-center rounded-full bg-accent ${BADGE_CLASS} text-white`}>
                  {step.n}
                </span>
                <p className={`mt-4 ${SUBSECTION_TITLE_CLASS}`}>{step.title}</p>
                <p className={`mt-2 ${BODY_MUTED_CLASS}`}>{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <CloudPlanPicker services={services} initialService={initialService} initialLocation={initialLocation} />

      <section className="border-t border-border bg-surface">
        <div className="home-container py-8 md:py-12">
          <h2 className={SECTION_TITLE_CLASS}>Vì sao chọn Cloud tại KEYON?</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { Icon: BadgeCheck, title: "Một luồng đặt máy", desc: "Chọn dịch vụ, vị trí, cấu hình rồi thanh toán trên cùng một hành trình." },
              { Icon: Receipt, title: "Giá theo gói", desc: "Giá hiển thị đã gồm VAT và đổi theo thời hạn đã chọn." },
              { Icon: MapPin, title: "Vị trí rõ trước khi đặt", desc: "Bảng gói đổi theo Việt Nam hoặc khu vực quốc tế đã chọn." },
              { Icon: Headset, title: "Hỗ trợ trong Tài khoản", desc: "Gửi yêu cầu hỗ trợ và theo dõi lịch sử ngay trên KEYON." },
            ].map((item) => (
              <article key={item.title} className={`p-4 ${CLOUD_CARD_HOVER}`}>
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

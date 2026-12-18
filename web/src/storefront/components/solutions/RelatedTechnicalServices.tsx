import Link from "next/link";
import {
  BODY_MUTED_CLASS,
  CARD_TITLE_CLASS,
  CTA_COMPACT_CLASS,
  SECTION_LEAD_CLASS,
  SECTION_TITLE_CLASS,
} from "@/storefront/typography";
import {
  ELEVATION_HAIRLINE,
  HOVER_LINK_ACCENT,
  TRANSITION_UI,
} from "@/storefront/effects";

export type RelatedServiceLink = {
  label: string;
  href: string;
  blurb: string;
};

type Props = {
  title?: string;
  lead?: string;
  services: RelatedServiceLink[];
};

/**
 * Cross-link band: Solutions → existing /services/* pages.
 * Copy stays neutral — no SLA / capacity claims.
 */
export function RelatedTechnicalServices({
  title = "Dịch vụ kỹ thuật liên quan",
  lead = "Khi cần triển khai hoặc cấu hình trên hạ tầng của bạn, KEYON có các dịch vụ kỹ thuật tách biệt với việc mua license trên catalog.",
  services,
}: Props) {
  if (!services.length) return null;

  return (
    <section className="border-t border-border bg-[#F7FAFC] home-section">
      <div className="home-container">
        <header className="max-w-2xl">
          <h2 className={SECTION_TITLE_CLASS}>{title}</h2>
          <p className={`mt-2.5 ${SECTION_LEAD_CLASS}`}>{lead}</p>
        </header>
        <ul className="mt-7 grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((s) => (
            <li key={s.href} className="min-w-0">
              <article
                className={`flex h-full min-w-0 flex-col rounded-2xl border border-border bg-white p-4 sm:p-5 ${ELEVATION_HAIRLINE}`}
              >
                <h3 className={`min-w-0 break-words ${CARD_TITLE_CLASS}`}>{s.label}</h3>
                <p className={`mt-2 flex-1 break-words ${BODY_MUTED_CLASS}`}>{s.blurb}</p>
                <Link
                  href={s.href}
                  className={`mt-4 inline-flex h-10 w-full items-center justify-center rounded-xl border border-border px-4 ${CTA_COMPACT_CLASS} text-navy ${TRANSITION_UI} hover:border-accent hover:text-accent sm:w-auto`}
                >
                  Xem dịch vụ →
                </Link>
              </article>
            </li>
          ))}
        </ul>
        <p className={`mt-5 ${BODY_MUTED_CLASS}`}>
          Phạm vi và cách thực hiện được xác nhận khi tư vấn — xem thêm{" "}
          <Link href="/services" className={HOVER_LINK_ACCENT}>
            tất cả dịch vụ
          </Link>
          .
        </p>
      </div>
    </section>
  );
}

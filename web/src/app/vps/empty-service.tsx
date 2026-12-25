import { EMPTY_BODY_CLASS, EMPTY_TITLE_CLASS, LINK_ACCENT_CLASS } from "@/storefront/typography";
import { CARD_PORTAL } from "@/storefront/effects";

export function PortalEmptyService({
  title,
  body,
  href,
  cta,
}: {
  title: string;
  body: string;
  href: string;
  cta: string;
}) {
  return (
    <section className={CARD_PORTAL}>
      <p className={EMPTY_TITLE_CLASS}>{title}</p>
      <p className={`mt-2 ${EMPTY_BODY_CLASS}`}>{body}</p>
      <a href={href} className={`mt-4 inline-flex ${LINK_ACCENT_CLASS}`}>
        {cta}
      </a>
    </section>
  );
}

import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import {
  CARD_META_CLASS,
  CARD_TITLE_CLASS,
  CTA_LABEL_CLASS,
  EMPTY_BODY_CLASS,
  EMPTY_TITLE_CLASS,
  LINK_ACCENT_CLASS,
  SECTION_LEAD_CLASS,
  SECTION_TITLE_CLASS,
  STAT_VALUE_CLASS,
} from "@/storefront/typography";
import { CARD_PORTAL, CTA_PRIMARY_EFFECT, ELEVATION_NONE } from "@/storefront/effects";

export function PortalPageHeader({
  icon: Icon,
  title,
  lead,
  action,
}: {
  icon: LucideIcon;
  title: string;
  lead: string;
  action?: { href: string; label: string; external?: boolean };
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="flex items-start gap-3">
        <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-white text-accent ring-1 ring-border">
          <Icon className="h-5 w-5" aria-hidden />
        </span>
        <div>
          <h1 className={SECTION_TITLE_CLASS}>{title}</h1>
          <p className={`mt-1 ${SECTION_LEAD_CLASS}`}>{lead}</p>
        </div>
      </div>
      {action ? (
        action.external ? (
          <a href={action.href} className={`inline-flex h-11 items-center rounded-xl bg-accent px-4 text-white ${CTA_LABEL_CLASS} ${CTA_PRIMARY_EFFECT}`}>
            {action.label}
          </a>
        ) : (
          <Link href={action.href} className={`inline-flex h-11 items-center rounded-xl bg-accent px-4 text-white ${CTA_LABEL_CLASS} ${CTA_PRIMARY_EFFECT}`}>
            {action.label}
          </Link>
        )
      ) : null}
    </div>
  );
}

export function PortalKpi({
  icon: Icon,
  tone,
  label,
  value,
  href,
}: {
  icon: LucideIcon;
  tone: string;
  label: string;
  value: string | number;
  href?: string;
}) {
  const body = (
    <div className="flex items-center gap-3">
      <span className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${tone}`}>
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <div>
        <p className={CARD_META_CLASS}>{label}</p>
        <p className={`mt-1 ${typeof value === "number" || /^\d/.test(String(value)) ? STAT_VALUE_CLASS : CARD_TITLE_CLASS}`}>{value}</p>
      </div>
    </div>
  );
  if (href) {
    return (
      <Link href={href} className={`${CARD_PORTAL} block`}>
        {body}
      </Link>
    );
  }
  return <section className={CARD_PORTAL}>{body}</section>;
}

export function PortalEmptyPanel({
  title,
  body,
  links,
}: {
  title: string;
  body: string;
  links?: { href: string; label: string; external?: boolean }[];
}) {
  return (
    <section className={CARD_PORTAL}>
      <p className={EMPTY_TITLE_CLASS}>{title}</p>
      <p className={`mt-2 ${EMPTY_BODY_CLASS}`}>{body}</p>
      {links?.length ? (
        <div className="mt-4 flex flex-wrap gap-4">
          {links.map((link) =>
            link.external ? (
              <a key={link.href} href={link.href} className={LINK_ACCENT_CLASS}>
                {link.label}
              </a>
            ) : (
              <Link key={link.href} href={link.href} className={LINK_ACCENT_CLASS}>
                {link.label}
              </Link>
            ),
          )}
        </div>
      ) : null}
    </section>
  );
}

export function PortalQuickGrid({
  title,
  items,
}: {
  title: string;
  items: { href: string; label: string; icon: LucideIcon; external?: boolean }[];
}) {
  return (
    <section className={CARD_PORTAL}>
      <h2 className={CARD_TITLE_CLASS}>{title}</h2>
      <div className="mt-4 grid grid-cols-2 gap-2">
        {items.map((item) => {
          const Icon = item.icon;
          const className = `rounded-xl border border-border px-3 py-3 ${CARD_TITLE_CLASS} ${ELEVATION_NONE}`;
          const content = (
            <>
              <Icon className="mb-2 h-4 w-4 text-accent" aria-hidden />
              {item.label}
            </>
          );
          return item.external ? (
            <a key={item.href + item.label} href={item.href} className={className}>
              {content}
            </a>
          ) : (
            <Link key={item.href + item.label} href={item.href} className={className}>
              {content}
            </Link>
          );
        })}
      </div>
    </section>
  );
}

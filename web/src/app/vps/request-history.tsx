import { CARD_META_CLASS, CARD_TITLE_CLASS, SECTION_LEAD_CLASS } from "@/storefront/typography";
import { CARD_PORTAL } from "@/storefront/effects";
import type { PortalTicketRow } from "@/server/cloudops/portal-account";

export function PortalRequestHistory({
  title,
  tickets,
}: {
  title: string;
  tickets: PortalTicketRow[];
}) {
  if (tickets.length === 0) return null;
  return (
    <section className={CARD_PORTAL}>
      <h2 className={CARD_TITLE_CLASS}>{title}</h2>
      <ul className="mt-4 space-y-4">
        {tickets.map((ticket) => (
          <li key={ticket.id} className="border-b border-border/70 pb-4 last:border-0 last:pb-0">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <p className={CARD_TITLE_CLASS}>{ticket.subject}</p>
              <p className={CARD_META_CLASS}>{ticket.statusLabel}</p>
            </div>
            <p className={`mt-2 whitespace-pre-wrap ${SECTION_LEAD_CLASS}`}>{ticket.body}</p>
            <p className={`mt-2 ${CARD_META_CLASS}`}>{ticket.createdLabel}</p>
            {ticket.adminNote ? <p className={`mt-2 ${CARD_META_CLASS}`}>Phản hồi KEYON: {ticket.adminNote}</p> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

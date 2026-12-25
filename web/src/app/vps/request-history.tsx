import { CARD_META_CLASS, CARD_TITLE_CLASS, LINK_ACCENT_CLASS, SECTION_LEAD_CLASS } from "@/storefront/typography";
import { CARD_PORTAL } from "@/storefront/effects";
import type { PortalTicketRow } from "@/server/cloudops/portal-account";

export function PortalRequestHistory({
  title,
  tickets,
  storefront,
  orders = [],
}: {
  title: string;
  tickets: PortalTicketRow[];
  storefront?: string;
  orders?: { id: string; code: string; paid: boolean }[];
}) {
  if (tickets.length === 0) return null;
  const orderMap = new Map(orders.map((order) => [order.id, order]));
  return (
    <section className={CARD_PORTAL}>
      <h2 className={CARD_TITLE_CLASS}>{title}</h2>
      <ul className="mt-4 space-y-4">
        {tickets.map((ticket) => {
          const order = ticket.orderId ? orderMap.get(ticket.orderId) : undefined;
          return (
            <li key={ticket.id} className="border-b border-border/70 pb-4 last:border-0 last:pb-0">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className={CARD_TITLE_CLASS}>{ticket.subject}</p>
                <p className={CARD_META_CLASS}>{ticket.statusLabel}</p>
              </div>
              <p className={`mt-2 whitespace-pre-wrap ${SECTION_LEAD_CLASS}`}>{ticket.body}</p>
              <p className={`mt-2 ${CARD_META_CLASS}`}>
                {ticket.createdLabel}
                {ticket.updated ? ` · Cập nhật ${ticket.updatedLabel}` : ""}
                {order && storefront ? (
                  <>
                    {" · Đơn "}
                    <a
                      href={order.paid ? `${storefront}/account/orders/${order.id}` : `${storefront}/checkout/${order.id}`}
                      className={LINK_ACCENT_CLASS}
                    >
                      {order.code}
                    </a>
                  </>
                ) : ticket.orderId ? (
                  " · Đơn liên quan đã ghi nhận"
                ) : null}
              </p>
              {ticket.adminNote ? <p className={`mt-2 ${CARD_META_CLASS}`}>Phản hồi KEYON: {ticket.adminNote}</p> : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

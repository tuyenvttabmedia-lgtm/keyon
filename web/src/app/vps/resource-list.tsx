import Link from "next/link";
import type { PortalMachineRow } from "@/server/cloudops/portal-dashboard";
import { CARD_META_CLASS, EMPTY_BODY_CLASS, EMPTY_TITLE_CLASS, LINK_ACCENT_CLASS, TABLE_CELL_CLASS, TABLE_HEADER_CLASS } from "@/storefront/typography";
import { CARD_PORTAL } from "@/storefront/effects";

export function PortalResourceList({
  machines,
  emptyTitle,
  emptyBody,
  actionLabel,
  hash,
  emptyLinks,
  listCapped = false,
}: {
  machines: PortalMachineRow[];
  emptyTitle: string;
  emptyBody: string;
  actionLabel: string;
  hash: string;
  emptyLinks?: { href: string; label: string }[];
  listCapped?: boolean;
}) {
  return (
    <section className={CARD_PORTAL}>
      {machines.length === 0 ? (
        <>
          <p className={EMPTY_TITLE_CLASS}>{emptyTitle}</p>
          <p className={`mt-2 ${EMPTY_BODY_CLASS}`}>{emptyBody}</p>
          {emptyLinks && emptyLinks.length > 0 ? (
            <div className="mt-4 flex flex-wrap gap-4">
              {emptyLinks.map((link) => (
                <Link key={link.href} href={link.href} className={LINK_ACCENT_CLASS}>
                  {link.label}
                </Link>
              ))}
            </div>
          ) : null}
        </>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full text-left">
            <thead>
              <tr className="border-b border-border">
                <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Máy chủ</th>
                <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>IP</th>
                <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Trạng thái</th>
                <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Hạn dùng</th>
                <th className={`py-2 ${TABLE_HEADER_CLASS}`}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {machines.map((machine) => (
                <tr key={machine.id} className="border-b border-border/70">
                  <td className="py-3 pr-3">
                    <p className={TABLE_CELL_CLASS}>{machine.name}</p>
                    <p className={CARD_META_CLASS}>{machine.plan}</p>
                    <p className={CARD_META_CLASS}>Mã gói {machine.sku}</p>
                    <p className={CARD_META_CLASS}>Đơn {machine.orderCode}</p>
                    <p className={CARD_META_CLASS}>{machine.osImage}</p>
                    <p className={CARD_META_CLASS}>{machine.datacenterLabel}</p>
                    <p className={CARD_META_CLASS}>Đồng bộ {machine.lastSyncedLabel}</p>
                  </td>
                  <td className={`py-3 pr-3 ${TABLE_CELL_CLASS}`}>{machine.ipv4}</td>
                  <td className="py-3 pr-3">
                    <p className={TABLE_CELL_CLASS}>{machine.stateLabel}</p>
                    <p className={CARD_META_CLASS}>{machine.lifecycleLabel}</p>
                  </td>
                  <td className="py-3 pr-3">
                    <p className={TABLE_CELL_CLASS}>{machine.expiresLabel}</p>
                    <p className={CARD_META_CLASS}>{machine.daysLeft >= 0 ? `Còn ${machine.daysLeft} ngày` : "Đã tới hạn"}</p>
                  </td>
                  <td className="py-3">
                    <div className="flex flex-wrap gap-3">
                      <Link href={`/${machine.id}#${hash}`} className={LINK_ACCENT_CLASS}>
                        {actionLabel}
                      </Link>
                      <Link href={`/${machine.id}#power`} className={LINK_ACCENT_CLASS}>
                        Điều khiển
                      </Link>
                      <Link href={`/${machine.id}#request`} className={LINK_ACCENT_CLASS}>
                        Gửi yêu cầu
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {listCapped && machines.length > 0 ? (
        <p className={`mt-3 ${CARD_META_CLASS}`}>Đang hiện các máy VPS mới nhất.</p>
      ) : null}
    </section>
  );
}

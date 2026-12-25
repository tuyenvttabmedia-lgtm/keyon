import Link from "next/link";
import type { PortalMachineRow } from "@/server/cloudops/portal-dashboard";
import { CARD_META_CLASS, LINK_ACCENT_CLASS, TABLE_CELL_CLASS, TABLE_HEADER_CLASS } from "@/storefront/typography";
import { CARD_PORTAL } from "@/storefront/effects";
import { PortalEmptyPanel } from "./portal-ui";

export function PortalFamilyBoard({
  machines,
  emptyTitle,
  emptyBody,
  supportHref,
  listHref,
  listCapped = false,
}: {
  machines: PortalMachineRow[];
  emptyTitle: string;
  emptyBody: string;
  supportHref: string;
  listHref?: string;
  listCapped?: boolean;
}) {
  if (machines.length === 0) {
    return (
      <PortalEmptyPanel
        title={emptyTitle}
        body={emptyBody}
        links={[
          { href: supportHref, label: "Liên hệ hỗ trợ", external: supportHref.startsWith("http") },
          ...(listHref ? [{ href: listHref, label: "Xem toàn bộ danh sách" }] : [{ href: "/servers", label: "Xem máy chủ VPS" }]),
        ]}
      />
    );
  }
  return (
    <section className={CARD_PORTAL}>
      <div className="overflow-x-auto">
        <table className="min-w-full text-left">
          <thead>
            <tr className="border-b border-border">
              <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Dịch vụ</th>
              <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Cấu hình</th>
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
                  <p className={CARD_META_CLASS}>{machine.datacenterLabel}</p>
                  <p className={CARD_META_CLASS}>Đồng bộ {machine.lastSyncedLabel}</p>
                </td>
                <td className={`py-3 pr-3 ${CARD_META_CLASS}`}>{machine.spec}</td>
                <td className={`py-3 pr-3 ${TABLE_CELL_CLASS}`}>{machine.ipv4}</td>
                <td className="py-3 pr-3">
                  <p className={TABLE_CELL_CLASS}>{machine.lifecycleLabel}</p>
                  {machine.stateLabel !== machine.lifecycleLabel ? <p className={CARD_META_CLASS}>{machine.stateLabel}</p> : null}
                </td>
                <td className="py-3 pr-3">
                  <p className={TABLE_CELL_CLASS}>{machine.expiresLabel}</p>
                  <p className={CARD_META_CLASS}>{machine.daysLeft >= 0 ? `Còn ${machine.daysLeft} ngày` : "Đã tới hạn"}</p>
                </td>
                <td className="py-3">
                  <div className="flex flex-wrap gap-3">
                    <Link href={`/${machine.id}`} className={LINK_ACCENT_CLASS}>
                      Xem chi tiết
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
      {listCapped ? <p className={`mt-3 ${CARD_META_CLASS}`}>Đang hiện các dịch vụ cloud mới nhất.</p> : null}
    </section>
  );
}

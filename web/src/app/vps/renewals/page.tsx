import Link from "next/link";
import { requirePortalPage } from "../portal-gate";
import { loadPortalDashboard } from "@/server/cloudops/portal-dashboard";
import { CARD_META_CLASS, EMPTY_BODY_CLASS, EMPTY_TITLE_CLASS, LINK_ACCENT_CLASS, SECTION_LEAD_CLASS, SECTION_TITLE_CLASS, TABLE_CELL_CLASS, TABLE_HEADER_CLASS } from "@/storefront/typography";
import { CARD_PORTAL } from "@/storefront/effects";

export const dynamic = "force-dynamic";

export default async function VpsRenewalsPage() {
  const { session } = await requirePortalPage();
  const data = await loadPortalDashboard({ id: session.id, email: session.email });
  const rows = data.machines.filter((machine) => machine.family === "VPS");

  return (
    <div className="space-y-6">
      <div>
        <h1 className={SECTION_TITLE_CLASS}>Gia hạn dịch vụ</h1>
        <p className={`mt-2 ${SECTION_LEAD_CLASS}`}>Theo dõi hạn dùng VPS và mở trang máy để tạo đơn gia hạn.</p>
      </div>
      <section className={CARD_PORTAL}>
        {rows.length === 0 ? (
          <>
            <p className={EMPTY_TITLE_CLASS}>Chưa có VPS để gia hạn</p>
            <p className={`mt-2 ${EMPTY_BODY_CLASS}`}>Khi tài khoản có VPS đã ghi nhận, hạn dùng sẽ hiện tại đây.</p>
          </>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left">
              <thead>
                <tr className="border-b border-border">
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Máy chủ</th>
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Hạn dùng</th>
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Còn lại</th>
                  <th className={`py-2 ${TABLE_HEADER_CLASS}`}>Gia hạn</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((machine) => (
                  <tr key={machine.id} className="border-b border-border/70">
                    <td className="py-3 pr-3">
                      <p className={TABLE_CELL_CLASS}>{machine.name}</p>
                      <p className={CARD_META_CLASS}>{machine.plan}</p>
                    </td>
                    <td className={`py-3 pr-3 ${TABLE_CELL_CLASS}`}>{machine.expiresLabel}</td>
                    <td className={`py-3 pr-3 ${CARD_META_CLASS}`}>{machine.daysLeft >= 0 ? `${machine.daysLeft} ngày` : "Đã tới hạn"}</td>
                    <td className="py-3">
                      <Link href={`/${machine.id}#renew`} className={LINK_ACCENT_CLASS}>
                        Gia hạn
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

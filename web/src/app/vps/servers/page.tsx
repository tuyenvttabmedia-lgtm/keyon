import Link from "next/link";
import { redirect } from "next/navigation";
import { cloudOpsStorefrontOrigin } from "@/lib/cloudops-portal";
import { readPortalSession } from "@/server/cloudops/portal-session";
import { loadPortalDashboard } from "@/server/cloudops/portal-dashboard";
import {
  BADGE_CLASS,
  CARD_META_CLASS,
  CARD_TITLE_CLASS,
  EMPTY_BODY_CLASS,
  EMPTY_TITLE_CLASS,
  LINK_ACCENT_CLASS,
  SECTION_TITLE_CLASS,
  TABLE_CELL_CLASS,
  TABLE_HEADER_CLASS,
} from "@/storefront/typography";
import { CARD_PORTAL } from "@/storefront/effects";

export const dynamic = "force-dynamic";

export default async function VpsServersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const session = await readPortalSession();
  if (!session) {
    redirect(`${cloudOpsStorefrontOrigin()}/login?next=${encodeURIComponent("/portal/vps")}`);
  }
  const { q } = await searchParams;
  const query = (q ?? "").trim().toLowerCase();
  const data = await loadPortalDashboard({ id: session.id, email: session.email });
  const machines = query
    ? data.machines.filter((machine) =>
        [machine.name, machine.ipv4, machine.spec, machine.stateLabel].join(" ").toLowerCase().includes(query),
      )
    : data.machines;
  const orders = query ? data.orders.filter((order) => order.code.toLowerCase().includes(query)) : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className={SECTION_TITLE_CLASS}>Máy chủ VPS</h1>
        <p className={`mt-2 ${CARD_META_CLASS}`}>Danh sách máy thuộc tài khoản đang đăng nhập.</p>
      </div>
      <section className={CARD_PORTAL}>
        <h2 className={CARD_TITLE_CLASS}>Danh sách máy chủ</h2>
        {machines.length === 0 ? (
          <div className="mt-6">
            <p className={EMPTY_TITLE_CLASS}>{query ? "Không có máy khớp tìm kiếm" : "Chưa có dịch vụ cloud"}</p>
            <p className={`mt-2 ${EMPTY_BODY_CLASS}`}>
              {query ? "Thử tên máy, IP hoặc mã đơn khác." : "Dịch vụ hiện ở đây sau khi đơn đã được cấp phát và ghi nhận."}
            </p>
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full text-left">
              <thead>
                <tr className="border-b border-border">
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Tên máy chủ</th>
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Cấu hình</th>
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>IP công cộng</th>
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Trạng thái</th>
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Hết hạn</th>
                  <th className={`py-2 ${TABLE_HEADER_CLASS}`}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {machines.map((machine) => (
                  <tr key={machine.id} className="border-b border-border/70">
                    <td className="py-3 pr-3">
                      <p className={TABLE_CELL_CLASS}>{machine.name}</p>
                      <p className={CARD_META_CLASS}>{machine.plan}</p>
                    </td>
                    <td className={`py-3 pr-3 ${CARD_META_CLASS}`}>{machine.spec}</td>
                    <td className={`py-3 pr-3 ${TABLE_CELL_CLASS}`}>{machine.ipv4}</td>
                    <td className={`py-3 pr-3 ${TABLE_CELL_CLASS}`}>
                      <span className={BADGE_CLASS}>{machine.stateLabel}</span>
                    </td>
                    <td className={`py-3 pr-3 ${CARD_META_CLASS}`}>{machine.expiresLabel}</td>
                    <td className="py-3">
                      <Link href={`/${machine.id}`} className={LINK_ACCENT_CLASS}>
                        Quản lý
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {query && orders.length > 0 ? (
        <section className={CARD_PORTAL}>
          <h2 className={CARD_TITLE_CLASS}>Hóa đơn khớp tìm kiếm</h2>
          <ul className="mt-3 space-y-2">
            {orders.map((order) => (
              <li key={order.id}>
                <a href={`${cloudOpsStorefrontOrigin()}/account/orders/${order.id}`} className={LINK_ACCENT_CLASS}>
                  {order.code}
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

import { Database, Globe, HardDrive, Mail } from "lucide-react";
import { requirePortalPage } from "../../portal-gate";
import { countPortalHostingPurchases, loadPortalHostingPurchases } from "@/server/cloudops/portal-account";
import { CARD_META_CLASS, LINK_ACCENT_CLASS, TABLE_CELL_CLASS, TABLE_HEADER_CLASS } from "@/storefront/typography";
import { CARD_PORTAL } from "@/storefront/effects";
import { PORTAL_PURCHASE_TAKE, portalListCapped, portalQueryMatch } from "@/lib/portal-copy";
import { PortalEmptyPanel, PortalKpi, PortalPageHeader, PortalQuickGrid } from "../../portal-ui";

export const dynamic = "force-dynamic";

export default async function VpsHostingWebsitesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { session, storefront } = await requirePortalPage();
  const query = ((await searchParams).q ?? "").trim();
  const actor = { id: session.id, email: session.email };
  const [hosting, hostingTotal, hostingPaid] = await Promise.all([
    loadPortalHostingPurchases(actor),
    countPortalHostingPurchases(actor),
    countPortalHostingPurchases(actor, true),
  ]);
  const recorded = hosting.filter((row) => row.paid);
  const websites = recorded.filter((row) => portalQueryMatch(query, row.name, row.plan, row.orderCode, row.sku));
  return (
    <div className="space-y-5">
      <PortalPageHeader
        icon={Globe}
        title="Website của tôi"
        lead="Website đi cùng đơn Hosting đã ghi nhận. Thông tin cơ sở dữ liệu và hộp thư hiện khi dịch vụ được cấp phát."
        action={{ href: "/hosting", label: "Về danh sách Hosting" }}
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <PortalKpi icon={Globe} tone="bg-sky-50 text-sky-700" label="Website đã ghi nhận" value={hostingPaid} />
        <PortalKpi icon={Database} tone="bg-emerald-50 text-emerald-700" label="Cơ sở dữ liệu" value="Chưa có số liệu" />
        <PortalKpi icon={Mail} tone="bg-amber-50 text-amber-700" label="Hộp thư" value="Chưa có số liệu" />
        <PortalKpi icon={HardDrive} tone="bg-violet-50 text-violet-700" label="Đơn Hosting" value={hostingTotal} />
      </div>
      {hostingPaid === 0 ? (
        <PortalEmptyPanel
          title="Chưa có website Hosting"
          body={
            hostingTotal > 0
              ? "Website hiện khi đơn Hosting đã thanh toán. Đơn chờ thanh toán nằm ở danh sách Hosting."
              : "Khi đơn Hosting đã thanh toán được ghi nhận, website sẽ hiện tại đây."
          }
          links={[
            { href: "/hosting", label: "Về danh sách Hosting" },
            { href: "/hosting/new", label: "Tạo Hosting mới" },
            { href: "/support", label: "Hỗ trợ kỹ thuật" },
          ]}
        />
      ) : websites.length === 0 ? (
        <PortalEmptyPanel
          title="Không có website khớp từ khóa"
          body="Thử lại với tên gói, mã gói hoặc mã đơn khác."
          links={[{ href: "/hosting/websites", label: "Xem tất cả website" }]}
        />
      ) : (
        <section className={CARD_PORTAL}>
          <div className="overflow-x-auto">
            <table className="min-w-full text-left">
              <thead>
                <tr className="border-b border-border">
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Dịch vụ</th>
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Gói</th>
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Đơn</th>
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Tên miền</th>
                  <th className={`py-2 ${TABLE_HEADER_CLASS}`}>Chi tiết</th>
                </tr>
              </thead>
              <tbody>
                {websites.map((row) => (
                  <tr key={row.id} className="border-b border-border/70">
                    <td className={`py-3 pr-3 ${TABLE_CELL_CLASS}`}>{row.name}</td>
                    <td className={`py-3 pr-3 ${CARD_META_CLASS}`}>
                      {row.plan}
                      <span className="mt-1 block">Mã gói {row.sku}</span>
                    </td>
                    <td className={`py-3 pr-3 ${TABLE_CELL_CLASS}`}>{row.orderCode}</td>
                    <td className={`py-3 pr-3 ${CARD_META_CLASS}`}>Thông tin tên miền hiện sau khi cấp phát</td>
                    <td className="py-3">
                      <a href={`${storefront}/account/orders/${row.orderId}`} className={LINK_ACCENT_CLASS}>
                        Xem đơn
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {portalListCapped(hosting.length, PORTAL_PURCHASE_TAKE) ? (
            <p className={`mt-3 ${CARD_META_CLASS}`}>Đang hiện các website từ đơn Hosting mới nhất.</p>
          ) : null}
        </section>
      )}
      <PortalQuickGrid
        title="Thao tác nhanh"
        items={[
          { href: "/hosting", label: "Danh sách Hosting", icon: HardDrive },
          { href: "/hosting/new", label: "Tạo Hosting mới", icon: Globe },
          { href: "/domains", label: "Tên miền", icon: Globe },
          { href: "/support", label: "Hỗ trợ website", icon: Mail },
        ]}
      />
    </div>
  );
}

import { Database, Globe, HardDrive, Mail } from "lucide-react";
import { requirePortalPage } from "../../portal-gate";
import { PortalEmptyPanel, PortalKpi, PortalPageHeader, PortalQuickGrid } from "../../portal-ui";

export const dynamic = "force-dynamic";

export default async function VpsHostingWebsitesPage() {
  const { storefront } = await requirePortalPage();
  return (
    <div className="space-y-5">
      <PortalPageHeader
        icon={Globe}
        title="Website của tôi"
        lead="Website, cơ sở dữ liệu và email đi cùng dịch vụ Hosting đã ghi nhận trên tài khoản."
        action={{ href: "/hosting", label: "Về danh sách Hosting" }}
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <PortalKpi icon={Globe} tone="bg-sky-50 text-sky-700" label="Website" value={0} />
        <PortalKpi icon={Database} tone="bg-emerald-50 text-emerald-700" label="Cơ sở dữ liệu" value={0} />
        <PortalKpi icon={Mail} tone="bg-amber-50 text-amber-700" label="Hộp thư" value={0} />
        <PortalKpi icon={HardDrive} tone="bg-violet-50 text-violet-700" label="Dịch vụ Hosting" value={0} />
      </div>
      <PortalEmptyPanel
        title="Chưa có website Hosting"
        body="Khi tài khoản có dịch vụ Hosting, danh sách website sẽ hiện tại đây."
        links={[
          { href: "/hosting", label: "Về danh sách Hosting" },
          { href: "/hosting/new", label: "Tạo Hosting mới" },
          { href: `${storefront}/support`, label: "Liên hệ hỗ trợ", external: true },
        ]}
      />
      <PortalQuickGrid
        title="Thao tác nhanh"
        items={[
          { href: "/hosting", label: "Danh sách Hosting", icon: HardDrive },
          { href: "/hosting/new", label: "Tạo Hosting mới", icon: Globe },
          { href: "/domains", label: "Tên miền", icon: Globe },
          { href: `${storefront}/support`, label: "Hỗ trợ website", icon: Mail, external: true },
        ]}
      />
    </div>
  );
}

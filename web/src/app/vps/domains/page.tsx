import { CalendarClock, Globe, Shield } from "lucide-react";
import { requirePortalPage } from "../portal-gate";
import { PortalEmptyPanel, PortalKpi, PortalPageHeader, PortalQuickGrid } from "../portal-ui";
import { Headphones, Lock } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function VpsDomainsPage() {
  const { storefront } = await requirePortalPage();
  return (
    <div className="space-y-5">
      <PortalPageHeader
        icon={Globe}
        title="Tên miền"
        lead="Danh sách tên miền thuộc tài khoản sẽ hiện tại đây khi dịch vụ được ghi nhận."
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <PortalKpi icon={Globe} tone="bg-sky-50 text-sky-700" label="Tên miền đã ghi nhận" value={0} />
        <PortalKpi icon={Shield} tone="bg-emerald-50 text-emerald-700" label="Đang sử dụng" value={0} />
        <PortalKpi icon={CalendarClock} tone="bg-amber-50 text-amber-700" label="Sắp hết hạn" value={0} />
        <PortalKpi icon={Lock} tone="bg-violet-50 text-violet-700" label="Trạng thái quản lý" value="Chưa mở" />
      </div>
      <PortalEmptyPanel
        title="Chưa có tên miền"
        body="KEYON chưa mở quản lý tên miền trên portal. Khi tên miền được ghi nhận, danh sách sẽ hiện tại đây."
        links={[
          { href: `${storefront}/support`, label: "Liên hệ hỗ trợ", external: true },
          { href: "/hosting", label: "Xem Web Hosting" },
        ]}
      />
      <PortalQuickGrid
        title="Liên quan"
        items={[
          { href: "/hosting", label: "Web Hosting", icon: Globe },
          { href: "/ssl", label: "Chứng chỉ SSL", icon: Lock },
          { href: "/support", label: "Hỗ trợ kỹ thuật", icon: Headphones },
        ]}
      />
    </div>
  );
}

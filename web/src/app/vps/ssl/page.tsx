import { CalendarClock, Lock, ShieldCheck } from "lucide-react";
import { requirePortalPage } from "../portal-gate";
import { PortalEmptyPanel, PortalKpi, PortalPageHeader, PortalQuickGrid } from "../portal-ui";
import { Globe, Headphones } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function VpsSslPage() {
  const { storefront } = await requirePortalPage();
  return (
    <div className="space-y-5">
      <PortalPageHeader
        icon={Lock}
        title="Chứng chỉ SSL"
        lead="Danh sách chứng chỉ SSL thuộc tài khoản sẽ hiện tại đây khi dịch vụ được ghi nhận."
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <PortalKpi icon={Lock} tone="bg-sky-50 text-sky-700" label="Chứng chỉ đã ghi nhận" value={0} />
        <PortalKpi icon={ShieldCheck} tone="bg-emerald-50 text-emerald-700" label="Đang hiệu lực" value={0} />
        <PortalKpi icon={CalendarClock} tone="bg-amber-50 text-amber-700" label="Sắp hết hạn" value={0} />
        <PortalKpi icon={Lock} tone="bg-violet-50 text-violet-700" label="Trạng thái quản lý" value="Chưa mở" />
      </div>
      <PortalEmptyPanel
        title="Chưa có chứng chỉ SSL"
        body="KEYON chưa mở quản lý chứng chỉ SSL trên portal. Khi chứng chỉ được ghi nhận, danh sách sẽ hiện tại đây."
        links={[
          { href: `${storefront}/support`, label: "Liên hệ hỗ trợ", external: true },
          { href: "/domains", label: "Xem tên miền" },
        ]}
      />
      <PortalQuickGrid
        title="Liên quan"
        items={[
          { href: "/domains", label: "Tên miền", icon: Globe },
          { href: "/hosting", label: "Web Hosting", icon: ShieldCheck },
          { href: "/support", label: "Hỗ trợ kỹ thuật", icon: Headphones },
        ]}
      />
    </div>
  );
}

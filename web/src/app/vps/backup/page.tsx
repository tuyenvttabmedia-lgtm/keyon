import { CalendarClock, LifeBuoy, Server } from "lucide-react";
import { requirePortalPage } from "../portal-gate";
import { loadPortalDashboard } from "@/server/cloudops/portal-dashboard";
import { PortalResourceList } from "../resource-list";
import { PortalKpi, PortalPageHeader, PortalQuickGrid } from "../portal-ui";
import { Camera } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function VpsBackupPage() {
  const { session } = await requirePortalPage();
  const data = await loadPortalDashboard({ id: session.id, email: session.email });
  const machines = data.machines.filter((machine) => machine.family === "VPS");
  return (
    <div className="space-y-5">
      <PortalPageHeader
        icon={LifeBuoy}
        title="Sao lưu & khôi phục"
        lead="Xem điểm sao lưu và khôi phục dữ liệu trên từng VPS khi máy có bản sao lưu. Phí sao lưu chỉ hiện khi đã có số liệu xác minh."
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <PortalKpi icon={Server} tone="bg-sky-50 text-sky-700" label="VPS đã ghi nhận" value={machines.length} />
        <PortalKpi icon={LifeBuoy} tone="bg-emerald-50 text-emerald-700" label="Máy còn hạn" value={machines.filter((row) => row.active).length} />
        <PortalKpi icon={CalendarClock} tone="bg-amber-50 text-amber-700" label="Sắp hết hạn" value={machines.filter((row) => row.active && row.daysLeft <= 7).length} />
        <PortalKpi icon={Camera} tone="bg-violet-50 text-violet-700" label="Ảnh chụp" value="Theo từng máy" />
      </div>
      <PortalResourceList
        machines={machines}
        emptyTitle="Chưa có VPS để quản lý sao lưu"
        emptyBody="Sao lưu hiện khi tài khoản đã có VPS được ghi nhận."
        actionLabel="Quản lý sao lưu"
        hash="backup"
      />
      <PortalQuickGrid
        title="Thao tác liên quan"
        items={[
          { href: "/servers", label: "Danh sách VPS", icon: Server },
          { href: "/snapshots", label: "Ảnh chụp máy chủ", icon: Camera },
          { href: "/renewals", label: "Gia hạn dịch vụ", icon: CalendarClock },
          { href: "/activity", label: "Lịch sử hoạt động", icon: LifeBuoy },
        ]}
      />
    </div>
  );
}

import { CalendarClock, HardDrive, Server } from "lucide-react";
import { requirePortalPage } from "../portal-gate";
import { loadPortalDashboard } from "@/server/cloudops/portal-dashboard";
import { PortalFamilyBoard } from "../family-board";
import { PortalKpi, PortalPageHeader } from "../portal-ui";

export const dynamic = "force-dynamic";

export default async function VpsDedicatedPage() {
  const { session, storefront } = await requirePortalPage();
  const data = await loadPortalDashboard({ id: session.id, email: session.email });
  const machines = data.machines.filter((machine) => machine.family === "DEDICATED");
  return (
    <div className="space-y-5">
      <PortalPageHeader
        icon={HardDrive}
        title="Dedicated Server"
        lead="Quản lý máy chủ riêng khi dịch vụ được ghi nhận trên tài khoản."
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <PortalKpi icon={HardDrive} tone="bg-sky-50 text-sky-700" label="Máy đã ghi nhận" value={machines.length} />
        <PortalKpi icon={Server} tone="bg-emerald-50 text-emerald-700" label="Đang hoạt động" value={machines.filter((row) => row.active).length} />
        <PortalKpi icon={CalendarClock} tone="bg-amber-50 text-amber-700" label="Sắp hết hạn" value={machines.filter((row) => row.active && row.daysLeft <= 7).length} />
        <PortalKpi icon={HardDrive} tone="bg-violet-50 text-violet-700" label="Quản lý trên portal" value="Chưa khả dụng" />
      </div>
      <PortalFamilyBoard
        machines={machines}
        emptyTitle="Chưa có Dedicated Server"
        emptyBody="Quản lý Dedicated Server trên portal chưa khả dụng. Khi máy được ghi nhận, danh sách sẽ hiện tại đây."
        supportHref={`${storefront}/support`}
      />
    </div>
  );
}

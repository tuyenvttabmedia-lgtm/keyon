import { CalendarClock, HardDrive, Server } from "lucide-react";
import { requirePortalPage } from "../portal-gate";
import { loadPortalDashboard } from "@/server/cloudops/portal-dashboard";
import { PortalFamilyBoard } from "../family-board";
import { PortalKpi, PortalPageHeader } from "../portal-ui";
import { PORTAL_SERVICE_TAKE, portalListCapped, portalQueryMatch } from "@/lib/portal-copy";

export const dynamic = "force-dynamic";

export default async function VpsDedicatedPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { session } = await requirePortalPage();
  const query = ((await searchParams).q ?? "").trim();
  const data = await loadPortalDashboard({ id: session.id, email: session.email });
  const recorded = data.machines.filter((machine) => machine.family === "DEDICATED");
  const machines = recorded.filter((machine) =>
    portalQueryMatch(query, machine.name, machine.ipv4, machine.plan, machine.sku, machine.orderCode),
  );
  return (
    <div className="space-y-5">
      <PortalPageHeader
        icon={HardDrive}
        title="Dedicated Server"
        lead="Theo dõi máy chủ riêng khi dịch vụ được ghi nhận trên tài khoản. Quản lý Dedicated Server trên portal chưa khả dụng."
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <PortalKpi icon={HardDrive} tone="bg-sky-50 text-sky-700" label="Máy đã ghi nhận" value={recorded.length} />
        <PortalKpi icon={Server} tone="bg-emerald-50 text-emerald-700" label="Đang hoạt động" value={recorded.filter((row) => row.active).length} />
        <PortalKpi icon={CalendarClock} tone="bg-amber-50 text-amber-700" label="Sắp hết hạn" value={recorded.filter((row) => row.active && row.daysLeft <= 7).length} />
        <PortalKpi icon={HardDrive} tone="bg-violet-50 text-violet-700" label="Quản lý trên portal" value="Chưa khả dụng" />
      </div>
      <PortalFamilyBoard
        machines={machines}
        emptyTitle={recorded.length === 0 ? "Chưa có Dedicated Server" : "Không có máy khớp từ khóa"}
        emptyBody={
          recorded.length === 0
            ? "Quản lý Dedicated Server trên portal chưa khả dụng. Khi máy được ghi nhận, danh sách sẽ hiện tại đây."
            : "Thử lại với tên máy, mã gói hoặc mã đơn khác."
        }
        supportHref="/support"
        listHref={recorded.length === 0 ? undefined : "/dedicated"}
        listCapped={portalListCapped(data.services.length, PORTAL_SERVICE_TAKE)}
      />
    </div>
  );
}

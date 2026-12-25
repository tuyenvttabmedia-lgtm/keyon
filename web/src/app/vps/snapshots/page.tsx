import { Camera, CalendarClock, Server } from "lucide-react";
import { requirePortalPage } from "../portal-gate";
import { loadPortalDashboard } from "@/server/cloudops/portal-dashboard";
import { PortalResourceList } from "../resource-list";
import { PortalKpi, PortalPageHeader, PortalQuickGrid } from "../portal-ui";
import { LifeBuoy, Monitor } from "lucide-react";
import { portalQueryMatch } from "@/lib/portal-copy";

export const dynamic = "force-dynamic";

export default async function VpsSnapshotsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { session } = await requirePortalPage();
  const query = ((await searchParams).q ?? "").trim();
  const data = await loadPortalDashboard({ id: session.id, email: session.email });
  const recorded = data.machines.filter((machine) => machine.family === "VPS");
  const machines = recorded.filter((machine) =>
    portalQueryMatch(query, machine.name, machine.ipv4, machine.plan, machine.sku, machine.orderCode),
  );
  return (
    <div className="space-y-5">
      <PortalPageHeader
        icon={Camera}
        title="Ảnh chụp máy chủ"
        lead="Tạo, khôi phục hoặc xóa ảnh chụp trên từng VPS. Mỗi máy giữ một ảnh chụp theo dịch vụ hiện tại."
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <PortalKpi icon={Server} tone="bg-sky-50 text-sky-700" label="VPS đã ghi nhận" value={recorded.length} />
        <PortalKpi icon={Camera} tone="bg-emerald-50 text-emerald-700" label="Máy còn hạn" value={recorded.filter((row) => row.active).length} />
        <PortalKpi icon={CalendarClock} tone="bg-amber-50 text-amber-700" label="Sắp hết hạn" value={recorded.filter((row) => row.active && row.daysLeft <= 7).length} />
        <PortalKpi icon={LifeBuoy} tone="bg-violet-50 text-violet-700" label="Sao lưu" value="Theo từng máy" />
      </div>
      <PortalResourceList
        machines={machines}
        emptyTitle={recorded.length === 0 ? "Chưa có VPS để quản lý ảnh chụp" : "Không có máy khớp từ khóa"}
        emptyBody={recorded.length === 0 ? "Ảnh chụp hiện khi tài khoản đã có VPS được ghi nhận." : "Thử lại với tên máy, IP hoặc mã đơn khác."}
        actionLabel="Quản lý ảnh chụp"
        hash="snapshot"
      />
      <PortalQuickGrid
        title="Thao tác liên quan"
        items={[
          { href: "/servers", label: "Danh sách VPS", icon: Server },
          { href: "/backup", label: "Sao lưu & khôi phục", icon: LifeBuoy },
          { href: "/console", label: "Console", icon: Monitor },
          { href: "/activity", label: "Lịch sử hoạt động", icon: CalendarClock },
        ]}
      />
    </div>
  );
}

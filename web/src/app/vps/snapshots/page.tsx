import { isCloudOpsVnSku } from "@/lib/cloudops-vn";
import { Camera, CalendarClock, Server } from "lucide-react";
import { requirePortalPage } from "../portal-gate";
import { loadPortalDashboard } from "@/server/cloudops/portal-dashboard";
import { PortalResourceList } from "../resource-list";
import { PortalKpi, PortalPageHeader, PortalQuickGrid } from "../portal-ui";
import { Headphones, LifeBuoy, Monitor } from "lucide-react";
import { countCustomerCloudServices } from "@/server/cloudops/access";
import { PORTAL_SERVICE_TAKE, portalListCapped, portalQueryMatch } from "@/lib/portal-copy";

export const dynamic = "force-dynamic";

export default async function VpsSnapshotsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { session } = await requirePortalPage();
  const query = ((await searchParams).q ?? "").trim();
  const actor = { id: session.id, email: session.email };
  const [data, vpsTotal, activeVps, expiringVps] = await Promise.all([
    loadPortalDashboard(actor),
    countCustomerCloudServices(actor, { family: "VPS" }),
    countCustomerCloudServices(actor, { family: "VPS", active: true }),
    countCustomerCloudServices(actor, { family: "VPS", expiringDays: 7 }),
  ]);
  const recorded = data.machines.filter((machine) => machine.family === "VPS" && !isCloudOpsVnSku(machine.sku));
  const none = vpsTotal > 0 && recorded.length === 0;
  const machines = recorded.filter((machine) =>
    portalQueryMatch(query, machine.name, machine.ipv4, machine.plan, machine.sku, machine.orderCode),
  );
  return (
    <div className="space-y-5">
      <PortalPageHeader
        icon={Camera}
        title="Ảnh chụp máy chủ"
        lead="Chọn máy để tạo, khôi phục hoặc xóa ảnh chụp trên trang chi tiết. Mỗi máy giữ một ảnh chụp. Khôi phục ảnh chụp sẽ ghi đè dữ liệu hiện tại."
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <PortalKpi icon={Server} tone="bg-sky-50 text-sky-700" label="VPS đã ghi nhận" value={vpsTotal} />
        <PortalKpi icon={Camera} tone="bg-emerald-50 text-emerald-700" label="Máy còn hạn" value={activeVps} />
        <PortalKpi icon={CalendarClock} tone="bg-amber-50 text-amber-700" label="Sắp hết hạn" value={expiringVps} />
        <PortalKpi icon={LifeBuoy} tone="bg-violet-50 text-violet-700" label="Sao lưu" value="Theo từng máy" />
      </div>
      <PortalResourceList
        machines={machines}
        emptyTitle={vpsTotal === 0 ? "Chưa có VPS để quản lý ảnh chụp" : none ? "VPS Việt Nam dùng sao lưu tự động" : "Không có máy khớp từ khóa"}
        emptyBody={vpsTotal === 0 ? "Ảnh chụp hiện khi tài khoản đã có VPS được ghi nhận." : none ? "Ảnh chụp thủ công chưa áp dụng cho VPS Việt Nam. Bạn xem và khôi phục dữ liệu ở mục Sao lưu & khôi phục." : "Thử lại với tên máy, IP, mã gói hoặc mã đơn khác."}
        actionLabel="Quản lý ảnh chụp"
        hash="snapshot"
        emptyLinks={vpsTotal === 0 ? [{ href: "/buy", label: "Đặt mua dịch vụ" }, { href: "/support?topic=vps", label: "Hỗ trợ kỹ thuật" }] : none ? [{ href: "/backup", label: "Mở Sao lưu & khôi phục" }] : [{ href: "/snapshots", label: "Xem tất cả máy" }]}
        listCapped={portalListCapped(data.services.length, PORTAL_SERVICE_TAKE)}
      />
      <PortalQuickGrid
        title="Thao tác liên quan"
        items={[
          { href: "/servers", label: "Danh sách VPS", icon: Server },
          { href: "/backup", label: "Sao lưu & khôi phục", icon: LifeBuoy },
          { href: "/console", label: "Console", icon: Monitor },
          { href: "/support?topic=vps", label: "Hỗ trợ kỹ thuật", icon: Headphones },
        ]}
      />
    </div>
  );
}

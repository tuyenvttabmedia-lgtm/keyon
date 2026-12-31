import { CalendarClock, LifeBuoy, Server } from "lucide-react";
import { requirePortalPage } from "../portal-gate";
import { loadPortalDashboard } from "@/server/cloudops/portal-dashboard";
import { PortalResourceList } from "../resource-list";
import { PortalKpi, PortalPageHeader, PortalQuickGrid } from "../portal-ui";
import { Camera, Headphones } from "lucide-react";
import { countCustomerCloudServices } from "@/server/cloudops/access";
import { PORTAL_SERVICE_TAKE, portalListCapped, portalQueryMatch } from "@/lib/portal-copy";

export const dynamic = "force-dynamic";

export default async function VpsBackupPage({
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
  const recorded = data.machines.filter((machine) => machine.family === "VPS" && machine.hasBackup);
  const none = vpsTotal > 0 && recorded.length === 0;
  const machines = recorded.filter((machine) =>
    portalQueryMatch(query, machine.name, machine.ipv4, machine.plan, machine.sku, machine.orderCode),
  );
  return (
    <div className="space-y-5">
      <PortalPageHeader
        icon={LifeBuoy}
        title="Sao lưu & khôi phục"
        lead="Chọn máy để xem điểm sao lưu tự động và khôi phục dữ liệu trên trang chi tiết. Khôi phục sao lưu sẽ ghi đè dữ liệu hiện tại."
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <PortalKpi icon={Server} tone="bg-sky-50 text-sky-700" label="VPS đã ghi nhận" value={vpsTotal} />
        <PortalKpi icon={LifeBuoy} tone="bg-emerald-50 text-emerald-700" label="Máy còn hạn" value={activeVps} />
        <PortalKpi icon={CalendarClock} tone="bg-amber-50 text-amber-700" label="Sắp hết hạn" value={expiringVps} />
        <PortalKpi icon={Camera} tone="bg-violet-50 text-violet-700" label="Ảnh chụp" value="Theo từng máy" />
      </div>
      <PortalResourceList
        machines={machines}
        emptyTitle={vpsTotal === 0 ? "Chưa có VPS để quản lý sao lưu" : none ? "Chưa có VPS kèm gói sao lưu" : "Không có máy khớp từ khóa"}
        emptyBody={vpsTotal === 0 ? "Sao lưu hiện khi tài khoản đã có VPS được ghi nhận." : none ? "Gói sao lưu tự động được chọn khi đặt VPS Việt Nam. Gửi yêu cầu hỗ trợ nếu bạn muốn thêm sao lưu cho máy đang dùng." : "Thử lại với tên máy, IP, mã gói hoặc mã đơn khác."}
        actionLabel="Quản lý sao lưu"
        hash="backup"
        emptyLinks={vpsTotal === 0 ? [{ href: "/buy", label: "Đặt mua dịch vụ" }, { href: "/support?topic=vps", label: "Hỗ trợ kỹ thuật" }] : none ? [{ href: "/servers", label: "Xem danh sách VPS" }, { href: "/support?topic=vps", label: "Hỗ trợ kỹ thuật" }] : [{ href: "/backup", label: "Xem tất cả máy" }]}
        listCapped={portalListCapped(data.services.length, PORTAL_SERVICE_TAKE)}
      />
      <PortalQuickGrid
        title="Thao tác liên quan"
        items={[
          { href: "/servers", label: "Danh sách VPS", icon: Server },
          { href: "/snapshots", label: "Ảnh chụp máy chủ", icon: Camera },
          { href: "/renewals", label: "Gia hạn dịch vụ", icon: CalendarClock },
          { href: "/support?topic=vps", label: "Hỗ trợ kỹ thuật", icon: Headphones },
        ]}
      />
    </div>
  );
}

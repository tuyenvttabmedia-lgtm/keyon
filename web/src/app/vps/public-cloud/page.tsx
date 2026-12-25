import { Cloud, Layers, Server } from "lucide-react";
import { requirePortalPage } from "../portal-gate";
import { loadPortalDashboard } from "@/server/cloudops/portal-dashboard";
import { countCustomerCloudServices, countCustomerPublicCloudResources } from "@/server/cloudops/access";
import { PortalFamilyBoard } from "../family-board";
import { PortalKpi, PortalPageHeader } from "../portal-ui";
import { PORTAL_SERVICE_TAKE, portalListCapped, portalQueryMatch } from "@/lib/portal-copy";

export const dynamic = "force-dynamic";

export default async function VpsPublicCloudPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { session } = await requirePortalPage();
  const query = ((await searchParams).q ?? "").trim();
  const actor = { id: session.id, email: session.email };
  const [data, publicTotal, publicActive, resourceCount] = await Promise.all([
    loadPortalDashboard(actor),
    countCustomerCloudServices(actor, { family: "PUBLIC_CLOUD" }),
    countCustomerCloudServices(actor, { family: "PUBLIC_CLOUD", active: true }),
    countCustomerPublicCloudResources(actor),
  ]);
  const recorded = data.machines.filter((machine) => machine.family === "PUBLIC_CLOUD");
  const machines = recorded.filter((machine) =>
    portalQueryMatch(query, machine.name, machine.ipv4, machine.plan, machine.sku, machine.orderCode),
  );
  return (
    <div className="space-y-5">
      <PortalPageHeader
        icon={Cloud}
        title="Public Cloud"
        lead="Theo dõi dự án và tài nguyên Public Cloud khi dịch vụ được ghi nhận trên tài khoản. Quản lý Public Cloud trên portal chưa khả dụng."
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <PortalKpi icon={Cloud} tone="bg-sky-50 text-sky-700" label="Dịch vụ đã ghi nhận" value={publicTotal} />
        <PortalKpi icon={Server} tone="bg-emerald-50 text-emerald-700" label="Đang hoạt động" value={publicActive} />
        <PortalKpi icon={Layers} tone="bg-violet-50 text-violet-700" label="Tài nguyên" value={publicTotal === 0 ? "Chưa có" : resourceCount} />
        <PortalKpi icon={Cloud} tone="bg-amber-50 text-amber-700" label="Quản lý trên portal" value="Chưa khả dụng" />
      </div>
      <PortalFamilyBoard
        machines={machines}
        emptyTitle={publicTotal === 0 ? "Chưa có dịch vụ Public Cloud" : "Không có dịch vụ khớp từ khóa"}
        emptyBody={
          publicTotal === 0
            ? "Quản lý Public Cloud trên portal chưa khả dụng. Khi dịch vụ được ghi nhận, danh sách sẽ hiện tại đây."
            : "Thử lại với tên dịch vụ, mã gói hoặc mã đơn khác."
        }
        supportHref="/support"
        listHref={publicTotal === 0 ? undefined : "/public-cloud"}
        listCapped={portalListCapped(data.services.length, PORTAL_SERVICE_TAKE)}
      />
    </div>
  );
}

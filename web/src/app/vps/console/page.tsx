import { Monitor, Server, ShieldCheck } from "lucide-react";
import { requirePortalPage } from "../portal-gate";
import { loadPortalDashboard } from "@/server/cloudops/portal-dashboard";
import { PortalResourceList } from "../resource-list";
import { PortalKpi, PortalPageHeader, PortalQuickGrid } from "../portal-ui";
import { Headphones, KeyRound } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function VpsConsolePage() {
  const { session, storefront } = await requirePortalPage();
  const data = await loadPortalDashboard({ id: session.id, email: session.email });
  const machines = data.machines.filter((machine) => machine.family === "VPS");
  return (
    <div className="space-y-5">
      <PortalPageHeader
        icon={Monitor}
        title="Console & truy cập"
        lead="Mở console VPS và xem nơi lấy thông tin đăng nhập. Mật khẩu không hiện trên portal."
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <PortalKpi icon={Server} tone="bg-sky-50 text-sky-700" label="VPS đã ghi nhận" value={machines.length} />
        <PortalKpi icon={Monitor} tone="bg-emerald-50 text-emerald-700" label="Máy đang chạy" value={machines.filter((row) => row.providerState === "running").length} />
        <PortalKpi icon={ShieldCheck} tone="bg-amber-50 text-amber-700" label="Máy còn hạn" value={machines.filter((row) => row.active).length} />
        <PortalKpi icon={KeyRound} tone="bg-violet-50 text-violet-700" label="Thông tin đăng nhập" value="Tài khoản KEYON" />
      </div>
      <PortalResourceList
        machines={machines}
        emptyTitle="Chưa có VPS để mở console"
        emptyBody="Console hiện khi tài khoản đã có VPS được ghi nhận."
        actionLabel="Mở console"
        hash="console"
      />
      <PortalQuickGrid
        title="Truy cập máy"
        items={[
          { href: "/servers", label: "Danh sách VPS", icon: Server },
          { href: `${storefront}/account/assets`, label: "Thông tin đăng nhập", icon: KeyRound, external: true },
          { href: `${storefront}/account/security`, label: "Xác thực email", icon: ShieldCheck, external: true },
          { href: "/support", label: "Hỗ trợ kỹ thuật", icon: Headphones },
        ]}
      />
    </div>
  );
}

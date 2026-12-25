import { Monitor, Server, ShieldCheck } from "lucide-react";
import { requirePortalPage } from "../portal-gate";
import { loadPortalDashboard } from "@/server/cloudops/portal-dashboard";
import { PortalResourceList } from "../resource-list";
import { PortalKpi, PortalPageHeader, PortalQuickGrid } from "../portal-ui";
import { Headphones, KeyRound } from "lucide-react";
import { portalQueryMatch } from "@/lib/portal-copy";

export const dynamic = "force-dynamic";

export default async function VpsConsolePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { session, storefront } = await requirePortalPage();
  const query = ((await searchParams).q ?? "").trim();
  const data = await loadPortalDashboard({ id: session.id, email: session.email });
  const recorded = data.machines.filter((machine) => machine.family === "VPS");
  const machines = recorded.filter((machine) =>
    portalQueryMatch(query, machine.name, machine.ipv4, machine.plan, machine.sku, machine.orderCode),
  );
  return (
    <div className="space-y-5">
      <PortalPageHeader
        icon={Monitor}
        title="Console & truy cập"
        lead="Mở console VPS và xem nơi lấy thông tin đăng nhập. Mật khẩu không hiện trên portal."
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <PortalKpi icon={Server} tone="bg-sky-50 text-sky-700" label="VPS đã ghi nhận" value={recorded.length} />
        <PortalKpi icon={Monitor} tone="bg-emerald-50 text-emerald-700" label="Máy đang chạy" value={recorded.filter((row) => row.providerState === "running").length} />
        <PortalKpi icon={ShieldCheck} tone="bg-amber-50 text-amber-700" label="Máy còn hạn" value={recorded.filter((row) => row.active).length} />
        <PortalKpi icon={KeyRound} tone="bg-violet-50 text-violet-700" label="Thông tin đăng nhập" value="Tài khoản KEYON" />
      </div>
      <PortalResourceList
        machines={machines}
        emptyTitle={recorded.length === 0 ? "Chưa có VPS để mở console" : "Không có máy khớp từ khóa"}
        emptyBody={recorded.length === 0 ? "Console hiện khi tài khoản đã có VPS được ghi nhận." : "Thử lại với tên máy, IP hoặc mã đơn khác."}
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

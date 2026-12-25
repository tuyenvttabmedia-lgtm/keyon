import { requirePortalPage } from "../portal-gate";
import { loadPortalDashboard } from "@/server/cloudops/portal-dashboard";
import { PortalResourceList } from "../resource-list";
import { SECTION_LEAD_CLASS, SECTION_TITLE_CLASS } from "@/storefront/typography";

export const dynamic = "force-dynamic";

export default async function VpsConsolePage() {
  const { session } = await requirePortalPage();
  const data = await loadPortalDashboard({ id: session.id, email: session.email });
  return (
    <div className="space-y-6">
      <div>
        <h1 className={SECTION_TITLE_CLASS}>Console & truy cập</h1>
        <p className={`mt-2 ${SECTION_LEAD_CLASS}`}>Mở console máy và xem hướng dẫn truy cập. Tài khoản đăng nhập VPS nằm trong Tài khoản KEYON sau khi email đã xác thực.</p>
      </div>
      <PortalResourceList
        machines={data.machines.filter((machine) => machine.family === "VPS")}
        emptyTitle="Chưa có VPS để mở console"
        emptyBody="Console hiện khi tài khoản đã có VPS được ghi nhận."
        actionLabel="Mở console"
        hash="console"
      />
    </div>
  );
}

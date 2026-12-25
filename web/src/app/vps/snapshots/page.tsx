import { requirePortalPage } from "../portal-gate";
import { loadPortalDashboard } from "@/server/cloudops/portal-dashboard";
import { PortalResourceList } from "../resource-list";
import { SECTION_LEAD_CLASS, SECTION_TITLE_CLASS } from "@/storefront/typography";

export const dynamic = "force-dynamic";

export default async function VpsSnapshotsPage() {
  const { session } = await requirePortalPage();
  const data = await loadPortalDashboard({ id: session.id, email: session.email });
  return (
    <div className="space-y-6">
      <div>
        <h1 className={SECTION_TITLE_CLASS}>Ảnh chụp máy chủ</h1>
        <p className={`mt-2 ${SECTION_LEAD_CLASS}`}>Tạo, khôi phục hoặc xóa ảnh chụp trên từng VPS.</p>
      </div>
      <PortalResourceList
        machines={data.machines.filter((machine) => machine.family === "VPS")}
        emptyTitle="Chưa có VPS để quản lý ảnh chụp"
        emptyBody="Ảnh chụp hiện khi tài khoản đã có VPS được ghi nhận."
        actionLabel="Quản lý ảnh chụp"
        hash="snapshot"
      />
    </div>
  );
}

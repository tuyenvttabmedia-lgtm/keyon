import { requirePortalPage } from "../portal-gate";
import { loadPortalDashboard } from "@/server/cloudops/portal-dashboard";
import { PortalResourceList } from "../resource-list";
import { SECTION_LEAD_CLASS, SECTION_TITLE_CLASS } from "@/storefront/typography";

export const dynamic = "force-dynamic";

export default async function VpsBackupPage() {
  const { session } = await requirePortalPage();
  const data = await loadPortalDashboard({ id: session.id, email: session.email });
  return (
    <div className="space-y-6">
      <div>
        <h1 className={SECTION_TITLE_CLASS}>Sao lưu & khôi phục</h1>
        <p className={`mt-2 ${SECTION_LEAD_CLASS}`}>Xem điểm sao lưu và khôi phục dữ liệu trên từng VPS khi máy có bản sao lưu.</p>
      </div>
      <PortalResourceList
        machines={data.machines.filter((machine) => machine.family === "VPS")}
        emptyTitle="Chưa có VPS để quản lý sao lưu"
        emptyBody="Sao lưu hiện khi tài khoản đã có VPS được ghi nhận."
        actionLabel="Quản lý sao lưu"
        hash="backup"
      />
    </div>
  );
}

import { PortalEmptyService } from "../empty-service";
import { requirePortalPage } from "../portal-gate";
import { SECTION_LEAD_CLASS, SECTION_TITLE_CLASS } from "@/storefront/typography";

export const dynamic = "force-dynamic";

export default async function VpsDedicatedPage() {
  const { storefront } = await requirePortalPage();
  return (
    <div className="space-y-6">
      <div>
        <h1 className={SECTION_TITLE_CLASS}>Dedicated Server</h1>
        <p className={`mt-2 ${SECTION_LEAD_CLASS}`}>Quản lý máy chủ riêng khi dịch vụ được mở trên portal.</p>
      </div>
      <PortalEmptyService
        title="Dedicated Server chưa mở"
        body="KEYON chưa mở quản lý Dedicated Server trên portal. Khi máy được ghi nhận, danh sách sẽ hiện tại đây."
        href={`${storefront}/support`}
        cta="Liên hệ hỗ trợ"
      />
    </div>
  );
}

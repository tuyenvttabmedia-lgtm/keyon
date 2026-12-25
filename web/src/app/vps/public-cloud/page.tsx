import { PortalEmptyService } from "../empty-service";
import { requirePortalPage } from "../portal-gate";
import { SECTION_LEAD_CLASS, SECTION_TITLE_CLASS } from "@/storefront/typography";

export const dynamic = "force-dynamic";

export default async function VpsPublicCloudPage() {
  const { storefront } = await requirePortalPage();
  return (
    <div className="space-y-6">
      <div>
        <h1 className={SECTION_TITLE_CLASS}>Public Cloud</h1>
        <p className={`mt-2 ${SECTION_LEAD_CLASS}`}>Quản lý project, instance và tài nguyên Public Cloud khi dịch vụ được mở.</p>
      </div>
      <PortalEmptyService
        title="Public Cloud chưa mở"
        body="KEYON chưa mở quản lý Public Cloud trên portal. Khi dịch vụ được ghi nhận, danh sách sẽ hiện tại đây."
        href={`${storefront}/support`}
        cta="Liên hệ hỗ trợ"
      />
    </div>
  );
}

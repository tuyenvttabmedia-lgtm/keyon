import { redirect } from "next/navigation";
import { cloudOpsStorefrontOrigin } from "@/lib/cloudops-portal";
import { readPortalSession } from "@/server/cloudops/portal-session";
import { SECTION_TITLE_CLASS } from "@/storefront/typography";
import { PortalEmptyService } from "../empty-service";

export const dynamic = "force-dynamic";

export default async function VpsSslPage() {
  const session = await readPortalSession();
  const storefront = cloudOpsStorefrontOrigin();
  if (!session) redirect(`${storefront}/login?next=${encodeURIComponent("/portal/vps")}`);
  return (
    <div className="space-y-6">
      <h1 className={SECTION_TITLE_CLASS}>SSL</h1>
      <PortalEmptyService
        title="Chưa có chứng chỉ SSL"
        body="KEYON chưa mở quản lý chứng chỉ SSL trên portal. Khi chứng chỉ được ghi nhận, danh sách sẽ hiện tại đây."
        href={`${storefront}/support`}
        cta="Liên hệ hỗ trợ"
      />
    </div>
  );
}

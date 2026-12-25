import { redirect } from "next/navigation";
import { cloudOpsStorefrontOrigin } from "@/lib/cloudops-portal";
import { readPortalSession } from "@/server/cloudops/portal-session";
import { SECTION_TITLE_CLASS } from "@/storefront/typography";
import { PortalEmptyService } from "../empty-service";

export const dynamic = "force-dynamic";

export default async function VpsHostingPage() {
  const session = await readPortalSession();
  const storefront = cloudOpsStorefrontOrigin();
  if (!session) redirect(`${storefront}/login?next=${encodeURIComponent("/portal/vps")}`);
  return (
    <div className="space-y-6">
      <h1 className={SECTION_TITLE_CLASS}>Hosting</h1>
      <PortalEmptyService
        title="Chưa có dịch vụ hosting"
        body="Portal hiện chỉ ghi nhận dịch vụ cloud đã cấp phát. Hosting chưa có trên tài khoản này."
        href={`${storefront}/services/cloud-server`}
        cta="Xem Cloud Server"
      />
    </div>
  );
}

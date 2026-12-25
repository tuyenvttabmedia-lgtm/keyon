import { redirect } from "next/navigation";
import { cloudOpsStorefrontOrigin } from "@/lib/cloudops-portal";
import { readPortalSession } from "@/server/cloudops/portal-session";
import { BODY_CLASS, LINK_ACCENT_CLASS, SECTION_LEAD_CLASS, SECTION_TITLE_CLASS } from "@/storefront/typography";
import { CARD_PORTAL } from "@/storefront/effects";

export const dynamic = "force-dynamic";

export default async function VpsSupportPage() {
  const session = await readPortalSession();
  const storefront = cloudOpsStorefrontOrigin();
  if (!session) redirect(`${storefront}/login?next=${encodeURIComponent("/portal/vps")}`);
  return (
    <div className="space-y-6">
      <h1 className={SECTION_TITLE_CLASS}>Hỗ trợ kỹ thuật</h1>
      <section className={CARD_PORTAL}>
        <p className={SECTION_LEAD_CLASS}>Gửi yêu cầu hỗ trợ hoặc theo dõi ticket trong Tài khoản KEYON.</p>
        <div className="mt-4 flex flex-wrap gap-4">
          <a href={`${storefront}/support`} className={LINK_ACCENT_CLASS}>
            Trung tâm hỗ trợ
          </a>
          <a href={`${storefront}/account/tickets`} className={LINK_ACCENT_CLASS}>
            Ticket của tôi
          </a>
        </div>
        <p className={`mt-4 ${BODY_CLASS}`}>Thông tin truy cập máy nằm trong Tài khoản KEYON sau khi email đã xác thực.</p>
      </section>
    </div>
  );
}

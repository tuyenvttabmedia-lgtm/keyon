import Link from "next/link";
import { redirect } from "next/navigation";
import { cloudOpsStorefrontOrigin } from "@/lib/cloudops-portal";
import { readPortalSession } from "@/server/cloudops/portal-session";
import { EMPTY_BODY_CLASS, EMPTY_TITLE_CLASS, LINK_ACCENT_CLASS, SECTION_LEAD_CLASS, SECTION_TITLE_CLASS } from "@/storefront/typography";
import { CARD_PORTAL } from "@/storefront/effects";

export const dynamic = "force-dynamic";

export default async function VpsHostingWebsitesPage() {
  const session = await readPortalSession();
  const storefront = cloudOpsStorefrontOrigin();
  if (!session) redirect(`${storefront}/login?next=${encodeURIComponent("/portal/vps")}`);
  return (
    <div className="space-y-6">
      <div>
        <h1 className={SECTION_TITLE_CLASS}>Quản lý website</h1>
        <p className={`mt-2 ${SECTION_LEAD_CLASS}`}>Website, cơ sở dữ liệu và email đi cùng dịch vụ Hosting đã ghi nhận.</p>
      </div>
      <section className={CARD_PORTAL}>
        <p className={EMPTY_TITLE_CLASS}>Chưa có website Hosting</p>
        <p className={`mt-2 ${EMPTY_BODY_CLASS}`}>Khi tài khoản có dịch vụ Hosting, danh sách website sẽ hiện tại đây.</p>
        <div className="mt-4 flex flex-wrap gap-4">
          <Link href="/hosting" className={LINK_ACCENT_CLASS}>
            Về danh sách Hosting
          </Link>
          <a href={`${storefront}/support`} className={LINK_ACCENT_CLASS}>
            Liên hệ hỗ trợ
          </a>
        </div>
      </section>
    </div>
  );
}

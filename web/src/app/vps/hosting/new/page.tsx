import Link from "next/link";
import { redirect } from "next/navigation";
import { cloudOpsStorefrontOrigin } from "@/lib/cloudops-portal";
import { readPortalSession } from "@/server/cloudops/portal-session";
import { EMPTY_BODY_CLASS, EMPTY_TITLE_CLASS, LINK_ACCENT_CLASS, SECTION_LEAD_CLASS, SECTION_TITLE_CLASS } from "@/storefront/typography";
import { CARD_PORTAL } from "@/storefront/effects";

export const dynamic = "force-dynamic";

export default async function VpsHostingNewPage() {
  const session = await readPortalSession();
  const storefront = cloudOpsStorefrontOrigin();
  if (!session) redirect(`${storefront}/login?next=${encodeURIComponent("/portal/vps")}`);
  return (
    <div className="space-y-6">
      <div>
        <h1 className={SECTION_TITLE_CLASS}>Tạo Hosting mới</h1>
        <p className={`mt-2 ${SECTION_LEAD_CLASS}`}>Đăng ký Hosting trên portal khi tài khoản đã có gói được KEYON mở bán.</p>
      </div>
      <section className={CARD_PORTAL}>
        <p className={EMPTY_TITLE_CLASS}>Chưa có gói Hosting để đăng ký</p>
        <p className={`mt-2 ${EMPTY_BODY_CLASS}`}>Portal hiện quản lý máy chủ VPS đã cấp phát. Gửi yêu cầu nếu bạn cần Hosting cho website.</p>
        <div className="mt-4 flex flex-wrap gap-4">
          <a href={`${storefront}/support`} className={LINK_ACCENT_CLASS}>
            Liên hệ hỗ trợ
          </a>
          <Link href="/hosting" className={LINK_ACCENT_CLASS}>
            Về danh sách Hosting
          </Link>
        </div>
      </section>
    </div>
  );
}

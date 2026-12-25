import { requirePortalPage } from "../portal-gate";
import { CARD_TITLE_CLASS, LINK_ACCENT_CLASS, SECTION_LEAD_CLASS, SECTION_TITLE_CLASS } from "@/storefront/typography";
import { CARD_PORTAL } from "@/storefront/effects";

export const dynamic = "force-dynamic";

export default async function VpsAccountPage() {
  const { session, storefront } = await requirePortalPage();
  return (
    <div className="space-y-6">
      <div>
        <h1 className={SECTION_TITLE_CLASS}>Tài khoản & bảo mật</h1>
        <p className={`mt-2 ${SECTION_LEAD_CLASS}`}>Thông tin đăng nhập và bảo mật được quản lý trên Tài khoản KEYON.</p>
      </div>
      <section className={CARD_PORTAL}>
        <h2 className={CARD_TITLE_CLASS}>{session.name?.trim() || session.email}</h2>
        <p className={`mt-1 ${SECTION_LEAD_CLASS}`}>{session.email}</p>
        <div className="mt-4 flex flex-wrap gap-4">
          <a href={`${storefront}/account/profile`} className={LINK_ACCENT_CLASS}>
            Thông tin cá nhân
          </a>
          <a href={`${storefront}/account/security`} className={LINK_ACCENT_CLASS}>
            Đổi mật khẩu và bảo mật
          </a>
        </div>
      </section>
    </div>
  );
}

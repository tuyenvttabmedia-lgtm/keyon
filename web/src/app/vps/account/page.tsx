import { KeyRound, Shield, UserRound } from "lucide-react";
import { requirePortalPage } from "../portal-gate";
import { CARD_TITLE_CLASS, LINK_ACCENT_CLASS, SECTION_LEAD_CLASS } from "@/storefront/typography";
import { CARD_PORTAL } from "@/storefront/effects";
import { PortalKpi, PortalPageHeader, PortalQuickGrid } from "../portal-ui";

export const dynamic = "force-dynamic";

export default async function VpsAccountPage() {
  const { session, storefront } = await requirePortalPage();
  const displayName = session.name?.trim() || session.email;
  return (
    <div className="space-y-5">
      <PortalPageHeader
        icon={Shield}
        title="Tài khoản & bảo mật"
        lead="Thông tin cá nhân, mật khẩu và phiên đăng nhập được quản lý trên Tài khoản KEYON."
        action={{ href: `${storefront}/account/profile`, label: "Mở hồ sơ KEYON", external: true }}
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <PortalKpi icon={UserRound} tone="bg-sky-50 text-sky-700" label="Tài khoản" value={displayName} />
        <PortalKpi icon={KeyRound} tone="bg-emerald-50 text-emerald-700" label="Email" value={session.email} />
        <PortalKpi icon={Shield} tone="bg-violet-50 text-violet-700" label="Bảo mật" value="Trên KEYON" />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className={CARD_PORTAL}>
          <h2 className={CARD_TITLE_CLASS}>Thông tin cá nhân</h2>
          <p className={`mt-2 ${SECTION_LEAD_CLASS}`}>Cập nhật họ tên và thông tin liên hệ của tài khoản đang đăng nhập.</p>
          <a href={`${storefront}/account/profile`} className={`mt-4 inline-flex ${LINK_ACCENT_CLASS}`}>
            Mở hồ sơ
          </a>
        </section>
        <section className={CARD_PORTAL}>
          <h2 className={CARD_TITLE_CLASS}>Mật khẩu và bảo mật</h2>
          <p className={`mt-2 ${SECTION_LEAD_CLASS}`}>Đổi mật khẩu, xác thực email và quản lý bảo mật đăng nhập.</p>
          <a href={`${storefront}/account/security`} className={`mt-4 inline-flex ${LINK_ACCENT_CLASS}`}>
            Mở bảo mật
          </a>
        </section>
      </div>
      <PortalQuickGrid
        title="Liên quan"
        items={[
          { href: `${storefront}/account/assets`, label: "Tài sản đã giao", icon: KeyRound, external: true },
          { href: `${storefront}/account/orders`, label: "Đơn hàng", icon: Shield, external: true },
          { href: "/billing", label: "Đơn cloud", icon: UserRound },
          { href: "/support", label: "Hỗ trợ kỹ thuật", icon: Shield },
        ]}
      />
    </div>
  );
}

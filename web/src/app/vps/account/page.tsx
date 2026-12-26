import { Bell, Headphones, KeyRound, MessageSquare, Shield } from "lucide-react";
import { requirePortalPage } from "../portal-gate";
import { countPortalOpenTickets, countPortalTickets, countPortalUnreadNotifications } from "@/server/cloudops/portal-account";
import { CARD_TITLE_CLASS, FIELD_VALUE_CLASS, FORM_LABEL_CLASS, LINK_ACCENT_CLASS, SECTION_LEAD_CLASS } from "@/storefront/typography";
import { CARD_PORTAL } from "@/storefront/effects";
import { PortalKpi, PortalPageHeader, PortalQuickGrid } from "../portal-ui";

export const dynamic = "force-dynamic";

export default async function VpsAccountPage() {
  const { session, storefront } = await requirePortalPage();
  const displayName = session.name?.trim() || session.email;
  const [openTickets, unread, ticketTotal] = await Promise.all([
    countPortalOpenTickets(session.id),
    countPortalUnreadNotifications(session.id),
    countPortalTickets(session.id),
  ]);
  return (
    <div className="space-y-5">
      <PortalPageHeader
        icon={Shield}
        title="Tài khoản & bảo mật"
        lead="Thông tin cá nhân, mật khẩu và phiên đăng nhập được quản lý trên Tài khoản KEYON."
        action={{ href: `${storefront}/account/profile`, label: "Mở hồ sơ KEYON", external: true }}
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <PortalKpi icon={Headphones} tone="bg-sky-50 text-sky-700" label="Yêu cầu hỗ trợ đang mở" value={openTickets} href="/support?view=open" />
        <PortalKpi icon={Bell} tone="bg-emerald-50 text-emerald-700" label="Thông báo chưa đọc" value={unread} href="/notifications?view=unread" />
        <PortalKpi icon={MessageSquare} tone="bg-violet-50 text-violet-700" label="Yêu cầu đã gửi" value={ticketTotal} href="/support" />
      </div>
      <section className={CARD_PORTAL}>
        <h2 className={CARD_TITLE_CLASS}>Tài khoản đang đăng nhập</h2>
        <dl className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <dt className={FORM_LABEL_CLASS}>Họ tên</dt>
            <dd className={FIELD_VALUE_CLASS}>{displayName}</dd>
          </div>
          <div>
            <dt className={FORM_LABEL_CLASS}>Email</dt>
            <dd className={FIELD_VALUE_CLASS}>{session.email}</dd>
          </div>
        </dl>
      </section>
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
          { href: "/billing", label: "Đơn cloud", icon: Shield },
          { href: "/notifications?view=unread", label: "Thông báo chưa đọc", icon: Bell },
          { href: "/support", label: "Hỗ trợ kỹ thuật", icon: Headphones },
        ]}
      />
    </div>
  );
}

import { Headphones, LifeBuoy, MessageSquare } from "lucide-react";
import { requirePortalPage } from "../portal-gate";
import { CARD_TITLE_CLASS, LINK_ACCENT_CLASS, SECTION_LEAD_CLASS } from "@/storefront/typography";
import { CARD_PORTAL } from "@/storefront/effects";
import { PortalKpi, PortalPageHeader, PortalQuickGrid } from "../portal-ui";

export const dynamic = "force-dynamic";

export default async function VpsSupportPage() {
  const { storefront } = await requirePortalPage();
  return (
    <div className="space-y-5">
      <PortalPageHeader
        icon={Headphones}
        title="Hỗ trợ kỹ thuật"
        lead="Gửi yêu cầu hỗ trợ hoặc theo dõi ticket trong Tài khoản KEYON. Đội ngũ KEYON phản hồi trong giờ làm việc."
        action={{ href: `${storefront}/support`, label: "Gửi yêu cầu hỗ trợ", external: true }}
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <PortalKpi icon={Headphones} tone="bg-sky-50 text-sky-700" label="Kênh hỗ trợ" value="Ticket KEYON" />
        <PortalKpi icon={LifeBuoy} tone="bg-emerald-50 text-emerald-700" label="Thời gian phản hồi" value="Giờ làm việc" />
        <PortalKpi icon={MessageSquare} tone="bg-violet-50 text-violet-700" label="Theo dõi yêu cầu" value="Tài khoản KEYON" />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className={CARD_PORTAL}>
          <h2 className={CARD_TITLE_CLASS}>Tạo yêu cầu</h2>
          <p className={`mt-2 ${SECTION_LEAD_CLASS}`}>Mô tả máy chủ, tên miền hoặc lỗi đang gặp để KEYON kiểm tra.</p>
          <a href={`${storefront}/support`} className={`mt-4 inline-flex ${LINK_ACCENT_CLASS}`}>
            Trung tâm hỗ trợ
          </a>
        </section>
        <section className={CARD_PORTAL}>
          <h2 className={CARD_TITLE_CLASS}>Ticket của tôi</h2>
          <p className={`mt-2 ${SECTION_LEAD_CLASS}`}>Xem trao đổi và trạng thái các yêu cầu đã gửi.</p>
          <a href={`${storefront}/account/tickets`} className={`mt-4 inline-flex ${LINK_ACCENT_CLASS}`}>
            Mở ticket
          </a>
        </section>
      </div>
      <PortalQuickGrid
        title="Hỗ trợ theo dịch vụ"
        items={[
          { href: "/servers", label: "Máy chủ VPS", icon: LifeBuoy },
          { href: "/hosting", label: "Web Hosting", icon: Headphones },
          { href: "/console", label: "Console & truy cập", icon: MessageSquare },
          { href: "/renewals", label: "Gia hạn dịch vụ", icon: LifeBuoy },
        ]}
      />
    </div>
  );
}

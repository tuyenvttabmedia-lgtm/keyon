import {
  BODY_CLASS,
  CARD_META_CLASS,
  CARD_TITLE_CLASS,
  LINK_ACCENT_CLASS,
  SECTION_LEAD_CLASS,
} from "@/storefront/typography";
import { CARD_PORTAL } from "@/storefront/effects";

export type CloudServiceCard = {
  id: string;
  familyLabel: string;
  title: string;
  resourceLabel: string;
  lifecycleLabel: string;
  startedLabel: string;
  expiresLabel: string;
  cycleLabel: string;
  renewalLabel: string;
  paymentLabel: string;
  expiryNotice: string | null;
  operations: string[];
  renewals: string[];
};

export function CloudServicesPanel({ services }: { services: CloudServiceCard[] }) {
  return (
    <section className="space-y-3">
      <div className={CARD_PORTAL}>
        <h2 className={BODY_CLASS}>Quản lý dịch vụ cloud</h2>
        <p className={`mt-1 ${SECTION_LEAD_CLASS}`}>
          VPS, Dedicated Server và Web Hosting của tài khoản được theo dõi trên trang quản lý. Ở đó bạn xem dịch vụ, hạn dùng và các thao tác quản lý.
        </p>
        <p className="mt-3">
          <a href="/portal/vps" className={LINK_ACCENT_CLASS}>
            Mở Cloud Portal
          </a>
        </p>
      </div>
      {services.length > 0 ? (
      <ul className="space-y-3">
        {services.map((service) => (
          <li key={service.id} className={CARD_PORTAL}>
            <p className={CARD_TITLE_CLASS}>
              {service.familyLabel} · {service.title}
            </p>
            <p className={`mt-1 ${CARD_META_CLASS}`}>
              {service.lifecycleLabel} · tài nguyên {service.resourceLabel}
            </p>
            <p className={CARD_META_CLASS}>
              Bắt đầu {service.startedLabel} · hạn dùng {service.expiresLabel} · chu kỳ {service.cycleLabel}
            </p>
            <p className={CARD_META_CLASS}>
              Gia hạn: {service.renewalLabel} · Thanh toán: {service.paymentLabel}
            </p>
            {service.expiryNotice ? <p className={`mt-1 ${CARD_META_CLASS}`}>{service.expiryNotice}</p> : null}
            {service.operations.length > 0 ? (
              <ul className="mt-2 space-y-1">
                {service.operations.map((row) => (
                  <li key={row} className={CARD_META_CLASS}>
                    {row}
                  </li>
                ))}
              </ul>
            ) : (
              <p className={`mt-2 ${CARD_META_CLASS}`}>Chưa có thao tác trên dịch vụ này.</p>
            )}
            {service.renewals.length > 0 ? (
              <ul className="mt-2 space-y-1">
                {service.renewals.map((row) => (
                  <li key={row} className={CARD_META_CLASS}>
                    {row}
                  </li>
                ))}
              </ul>
            ) : null}
            <p className="mt-3">
              <a href={`/portal/vps?to=${encodeURIComponent(`/${service.id}`)}`} className={LINK_ACCENT_CLASS}>
                Mở trên Cloud Portal
              </a>
            </p>
          </li>
        ))}
      </ul>
      ) : (
        <p className={SECTION_LEAD_CLASS}>
          Chưa có máy được ghi nhận trên tài khoản. Sau khi đơn VPS, Dedicated Server hoặc Hosting hoàn tất, dịch vụ sẽ hiện tại đây và trên trang quản lý.
        </p>
      )}
    </section>
  );
}

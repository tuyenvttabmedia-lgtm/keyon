import { requirePortalPage } from "../portal-gate";
import { CARD_TITLE_CLASS, CTA_LABEL_CLASS, SECTION_LEAD_CLASS, SECTION_TITLE_CLASS } from "@/storefront/typography";
import { CARD_PORTAL, CTA_PRIMARY_EFFECT } from "@/storefront/effects";

export const dynamic = "force-dynamic";

export default async function VpsBuyPage() {
  const { storefront } = await requirePortalPage();
  return (
    <div className="space-y-6">
      <div>
        <h1 className={SECTION_TITLE_CLASS}>Đặt mua dịch vụ</h1>
        <p className={`mt-2 ${SECTION_LEAD_CLASS}`}>Chọn gói VPS, hệ điều hành và thời hạn trên KEYON. Thanh toán thực hiện trên trang đặt hàng.</p>
      </div>
      <section className={CARD_PORTAL}>
        <h2 className={CARD_TITLE_CLASS}>VPS Linux</h2>
        <p className={`mt-2 ${SECTION_LEAD_CLASS}`}>Gói đang mở bán gồm khu vực, hệ điều hành và thời hạn. Portal không tạo đơn riêng.</p>
        <a
          href={`${storefront}/products/cloud-server`}
          className={`mt-4 inline-flex h-11 items-center rounded-xl bg-accent px-4 text-white ${CTA_LABEL_CLASS} ${CTA_PRIMARY_EFFECT}`}
        >
          Chọn gói VPS
        </a>
      </section>
    </div>
  );
}

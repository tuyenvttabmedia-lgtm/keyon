import { EMPTY_BODY_CLASS, EMPTY_TITLE_CLASS } from "@/storefront/typography";
import { CARD_PORTAL } from "@/storefront/effects";

export default function VpsPortalLoading() {
  return (
    <section className={CARD_PORTAL}>
      <p className={EMPTY_TITLE_CLASS}>Đang tải dữ liệu</p>
      <p className={`mt-2 ${EMPTY_BODY_CLASS}`}>Cloud Portal đang lấy thông tin dịch vụ của tài khoản.</p>
    </section>
  );
}

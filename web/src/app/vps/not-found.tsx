import Link from "next/link";
import { EMPTY_BODY_CLASS, EMPTY_TITLE_CLASS, LINK_ACCENT_CLASS } from "@/storefront/typography";
import { CARD_PORTAL } from "@/storefront/effects";

export default function VpsPortalNotFound() {
  return (
    <section className={CARD_PORTAL}>
      <p className={EMPTY_TITLE_CLASS}>Không tìm thấy trang hoặc dịch vụ</p>
      <p className={`mt-2 ${EMPTY_BODY_CLASS}`}>Đường dẫn không còn dùng được, hoặc dịch vụ không thuộc tài khoản đang đăng nhập.</p>
      <div className="mt-4 flex flex-wrap gap-4">
        <Link href="/" className={LINK_ACCENT_CLASS}>
          Về tổng quan
        </Link>
        <Link href="/servers" className={LINK_ACCENT_CLASS}>
          Máy chủ VPS
        </Link>
        <Link href="/support" className={LINK_ACCENT_CLASS}>
          Hỗ trợ kỹ thuật
        </Link>
      </div>
    </section>
  );
}

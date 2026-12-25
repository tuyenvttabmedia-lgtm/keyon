"use client";

import { EMPTY_BODY_CLASS, EMPTY_TITLE_CLASS, LINK_ACCENT_CLASS } from "@/storefront/typography";
import { CARD_PORTAL } from "@/storefront/effects";

export default function VpsPortalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <section className={CARD_PORTAL}>
      <p className={EMPTY_TITLE_CLASS}>Chưa tải được trang</p>
      <p className={`mt-2 ${EMPTY_BODY_CLASS}`}>Thử lại sau ít phút. Nếu vẫn chưa xem được, gửi yêu cầu hỗ trợ.</p>
      <div className="mt-4 flex flex-wrap gap-4">
        <button type="button" onClick={() => reset()} className={LINK_ACCENT_CLASS}>
          Thử lại
        </button>
        <a href="/support" className={LINK_ACCENT_CLASS}>
          Hỗ trợ kỹ thuật
        </a>
      </div>
    </section>
  );
}

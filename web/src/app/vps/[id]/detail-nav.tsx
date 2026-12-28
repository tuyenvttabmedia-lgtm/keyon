import { LINK_ACCENT_CLASS } from "@/storefront/typography";
import { CARD_PORTAL } from "@/storefront/effects";

const ITEMS = [
  ["#overview", "Tổng quan & trạng thái"],
  ["#network", "Mạng & IP"],
  ["#power", "Điều khiển máy chủ"],
  ["#console", "Console"],
  ["#snapshot", "Ảnh chụp"],
  ["#backup", "Sao lưu"],
  ["#reinstall", "Cài lại máy"],
  ["#renew", "Gia hạn & thời hạn"],
  ["#request", "Yêu cầu hỗ trợ"],
] as const;

export function VpsDetailNav({ items = ITEMS }: { items?: ReadonlyArray<readonly [string, string]> }) {
  return (
    <nav className={`${CARD_PORTAL} flex flex-wrap gap-4`}>
      {items.map(([href, label]) => (
        <a key={href} href={href} className={LINK_ACCENT_CLASS}>
          {label}
        </a>
      ))}
    </nav>
  );
}

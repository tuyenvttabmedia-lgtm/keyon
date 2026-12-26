"use client";

import { Suspense, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Bell, CircleHelp, Headset, Search } from "lucide-react";
import { PortalNav, type PortalNavCounts } from "./portal-nav";
import { PortalHashScroll } from "./portal-hash-scroll";
import {
  BADGE_CLASS,
  BODY_CLASS,
  BODY_MUTED_CLASS,
  CTA_COMPACT_CLASS,
  INPUT_TEXT_CLASS,
  LINK_ACCENT_CLASS,
  NAV_ITEM_CLASS,
} from "@/storefront/typography";
import { ELEVATION_NONE, TRANSITION_UI } from "@/storefront/effects";

function portalSearchTarget(path: string) {
  if (path === "/hosting/websites") {
    return { action: "/hosting/websites", placeholder: "Tìm website, mã gói hoặc mã đơn Hosting..." };
  }
  if (path === "/hosting" || path.startsWith("/hosting/")) {
    return { action: path === "/hosting/new" ? "/buy" : path === "/hosting/websites" ? "/hosting/websites" : "/hosting", placeholder: path === "/hosting/new" ? "Tìm gói đang bán hoặc mã gói..." : "Tìm hosting, gói, mã gói hoặc mã đơn..." };
  }
  if (path === "/billing") return { action: "/billing", placeholder: "Tìm theo mã đơn, tên dịch vụ, mã gói hoặc thanh toán..." };
  if (path === "/domains") return { action: "/domains", placeholder: "Tìm tên miền, mã gói hoặc mã đơn..." };
  if (path === "/dns") return { action: "/dns", placeholder: "Tìm yêu cầu DNS hoặc tên miền..." };
  if (path === "/ssl") return { action: "/ssl", placeholder: "Tìm chứng chỉ SSL, mã gói hoặc mã đơn..." };
  if (path === "/renewals") return { action: "/renewals", placeholder: "Tìm máy, mã gói hoặc mã đơn cần gia hạn..." };
  if (path === "/console") return { action: "/console", placeholder: "Tìm VPS, IP, mã gói hoặc mã đơn để mở console..." };
  if (path === "/snapshots") return { action: "/snapshots", placeholder: "Tìm VPS, IP, mã gói hoặc mã đơn để quản lý ảnh chụp..." };
  if (path === "/backup") return { action: "/backup", placeholder: "Tìm VPS, IP, mã gói hoặc mã đơn để quản lý sao lưu..." };
  if (path === "/buy") return { action: "/buy", placeholder: "Tìm gói đang bán hoặc mã gói..." };
  if (path === "/support") return { action: "/support", placeholder: "Tìm yêu cầu hỗ trợ hoặc mã đơn..." };
  if (path === "/notifications") return { action: "/notifications", placeholder: "Tìm thông báo..." };
  if (path === "/activity") return { action: "/activity", placeholder: "Tìm thao tác, yêu cầu hỗ trợ, tên máy, mã gói hoặc mã đơn..." };
  if (path === "/public-cloud") return { action: "/public-cloud", placeholder: "Tìm Public Cloud, IP, mã gói hoặc mã đơn..." };
  if (path === "/dedicated") return { action: "/dedicated", placeholder: "Tìm Dedicated Server, IP, mã gói hoặc mã đơn..." };
  if (path === "/account") return { action: "/support", placeholder: "Tìm yêu cầu hỗ trợ..." };
  if (path === "/") return { action: "/servers", placeholder: "Tìm kiếm VPS, IP, mã gói hoặc mã đơn..." };
  return { action: "/servers", placeholder: "Tìm kiếm VPS, IP, mã gói hoặc mã đơn..." };
}

function portalDocumentTitle(path: string) {
  if (path === "/") return "Tổng quan";
  if (path === "/servers") return "Máy chủ VPS";
  if (path === "/hosting") return "Web Hosting";
  if (path === "/hosting/new") return "Tạo Hosting mới";
  if (path === "/hosting/websites") return "Website của tôi";
  if (path === "/public-cloud") return "Public Cloud";
  if (path === "/dedicated") return "Dedicated Server";
  if (path === "/domains") return "Tên miền";
  if (path === "/dns") return "Quản lý DNS";
  if (path === "/ssl") return "Chứng chỉ SSL";
  if (path === "/console") return "Console & truy cập";
  if (path === "/snapshots") return "Ảnh chụp máy chủ";
  if (path === "/backup") return "Sao lưu & khôi phục";
  if (path === "/buy") return "Đặt mua dịch vụ";
  if (path === "/billing") return "Đơn hàng & thanh toán";
  if (path === "/renewals") return "Gia hạn dịch vụ";
  if (path === "/support") return "Hỗ trợ kỹ thuật";
  if (path === "/activity") return "Lịch sử hoạt động";
  if (path === "/account") return "Tài khoản & bảo mật";
  if (path === "/notifications") return "Thông báo";
  return "Chi tiết dịch vụ";
}

export function PortalChrome({
  displayName,
  storefront,
  counts,
  unreadNotifications,
  children,
}: {
  displayName: string;
  storefront: string;
  counts: PortalNavCounts;
  unreadNotifications: number;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname() || "/";
  const path = pathname.startsWith("/vps/") ? pathname.slice(4) : pathname === "/vps" ? "/" : pathname;
  const search = portalSearchTarget(path);
  const initial = displayName.trim().slice(0, 1).toUpperCase() || "K";

  useEffect(() => {
    document.title = `${portalDocumentTitle(path)} · Cloud Portal KEYON`;
  }, [path]);

  return (
    <div className="min-h-screen bg-navy-soft">
      <PortalHashScroll />
      <div className="flex min-h-screen">
        <aside className="hidden w-72 shrink-0 flex-col bg-navy px-4 py-5 text-white lg:flex">
          <Link href="/" className="flex items-center gap-2 px-2">
            <Image src="/brand/keyon-logo-light.png" alt="KEYON" width={120} height={32} className="h-8 w-auto" />
            <span className={`${NAV_ITEM_CLASS} !text-white`}>Cloud Portal</span>
          </Link>
          <div className="mt-8 min-h-0 flex-1 overflow-y-auto">
            <Suspense fallback={null}>
              <PortalNav counts={counts} />
            </Suspense>
          </div>
          <div className={`rounded-2xl border border-white/10 p-4 ${ELEVATION_NONE}`}>
            <div className="flex items-center gap-2">
              <Headset className="h-4 w-4 text-white" aria-hidden />
              <p className={`${BODY_CLASS} !text-white`}>Cần hỗ trợ?</p>
            </div>
            <p className={`mt-2 ${BODY_MUTED_CLASS} !text-white/70`}>Đội ngũ KEYON hỗ trợ trong giờ làm việc.</p>
            <Link
              href="/support"
              className={`mt-3 inline-flex h-9 items-center rounded-xl bg-accent px-3 text-white ${CTA_COMPACT_CLASS} ${TRANSITION_UI}`}
            >
              Gửi yêu cầu hỗ trợ
            </Link>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="border-b border-border bg-white">
            <div className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
              <button
                type="button"
                className={`lg:hidden ${NAV_ITEM_CLASS}`}
                onClick={() => setOpen((value) => !value)}
              >
                Menu
              </button>
              <Suspense fallback={<div className="relative min-w-[12rem] flex-1" />}>
                <PortalSearch
                  action={search.action}
                  placeholder={search.placeholder}
                  keepView={
                    path === "/servers" ||
                    path === "/hosting" ||
                    path === "/billing" ||
                    path === "/renewals" ||
                    path === "/activity" ||
                    path === "/support" ||
                    path === "/notifications"
                  }
                  keepSupportContext={path === "/support"}
                  keepOrder={
                    path === "/billing" ||
                    path === "/dns" ||
                    path === "/ssl" ||
                    path === "/hosting/websites" ||
                    path === "/dedicated" ||
                    path === "/public-cloud"
                  }
                />
              </Suspense>
              <Link
                href="/notifications"
                className={`relative inline-flex h-10 w-10 items-center justify-center rounded-full text-navy ${TRANSITION_UI}`}
                aria-label={unreadNotifications > 0 ? `Thông báo, ${unreadNotifications} chưa đọc` : "Thông báo"}
              >
                <Bell className="h-5 w-5" aria-hidden />
                {unreadNotifications > 0 ? (
                  <span className={`absolute right-1 top-1 inline-flex min-w-4 items-center justify-center rounded-full bg-accent px-1 text-white ${BADGE_CLASS}`}>
                    {unreadNotifications > 9 ? "9+" : unreadNotifications}
                  </span>
                ) : null}
              </Link>
              <Link
                href="/support"
                className={`inline-flex h-10 w-10 items-center justify-center rounded-full text-navy ${TRANSITION_UI}`}
                aria-label="Trợ giúp"
              >
                <CircleHelp className="h-5 w-5" aria-hidden />
              </Link>
              <Link href="/account" className="flex items-center gap-2">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-accent text-sm font-semibold text-white">
                  {initial}
                </span>
                <span className={`hidden sm:inline ${NAV_ITEM_CLASS}`}>{displayName}</span>
              </Link>
              <form action="/api/vps/logout" method="post">
                <button type="submit" className={LINK_ACCENT_CLASS}>
                  Đăng xuất
                </button>
              </form>
            </div>
            {open ? (
              <div className="border-t border-border bg-navy px-4 py-3 lg:hidden">
                <Suspense fallback={null}>
                  <PortalNav counts={counts} onNavigate={() => setOpen(false)} />
                </Suspense>
                <div className={`mt-4 rounded-2xl border border-white/10 p-4 ${ELEVATION_NONE}`}>
                  <p className={`${BODY_CLASS} !text-white`}>Cần hỗ trợ?</p>
                  <p className={`mt-2 ${BODY_MUTED_CLASS} !text-white/70`}>Đội ngũ KEYON hỗ trợ trong giờ làm việc.</p>
                  <Link
                    href="/support"
                    onClick={() => setOpen(false)}
                    className={`mt-3 inline-flex h-9 items-center rounded-xl bg-accent px-3 text-white ${CTA_COMPACT_CLASS} ${TRANSITION_UI}`}
                  >
                    Gửi yêu cầu hỗ trợ
                  </Link>
                </div>
              </div>
            ) : null}
          </header>
          <main className="flex-1 px-4 py-6 sm:px-6">{children}</main>
          <footer className="border-t border-border bg-white px-4 py-4 sm:px-6">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <p className={BODY_MUTED_CLASS}>Cloud Portal KEYON · Hỗ trợ trong giờ làm việc</p>
              <a href={storefront} className={LINK_ACCENT_CLASS}>
                keyon.vn
              </a>
              <Link href="/support" className={LINK_ACCENT_CLASS}>
                Hỗ trợ kỹ thuật
              </Link>
              <a href={`${storefront}/policy`} className={LINK_ACCENT_CLASS}>
                Chính sách
              </a>
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
}

function PortalSearch({
  action,
  placeholder,
  keepView,
  keepSupportContext = false,
  keepOrder = false,
}: {
  action: string;
  placeholder: string;
  keepView: boolean;
  keepSupportContext?: boolean;
  keepOrder?: boolean;
}) {
  const params = useSearchParams();
  const query = params.get("q") ?? "";
  const view = params.get("view");
  const topic = params.get("topic") ?? "";
  const order = params.get("order") ?? "";
  return (
    <form action={action} method="get" className="relative min-w-[12rem] flex-1">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
      {keepView && view && ["active", "expiring", "expired", "open", "failed", "paid", "pending", "unpaid", "unread", "read", "done"].includes(view) ? (
        <input type="hidden" name="view" value={view} />
      ) : null}
      {keepSupportContext && ["dns", "ssl", "hosting", "reinstall", "vps", "dedicated", "public-cloud"].includes(topic) ? (
        <input type="hidden" name="topic" value={topic} />
      ) : null}
      {(keepSupportContext || keepOrder) && /^[a-z0-9_-]{8,64}$/i.test(order) ? <input type="hidden" name="order" value={order} /> : null}
      <input
        key={`${action}:${query}`}
        name="q"
        defaultValue={query}
        placeholder={placeholder}
        aria-label="Tìm kiếm trên Cloud Portal"
        className={`h-10 w-full rounded-xl border border-border bg-navy-soft pl-9 pr-3 ${INPUT_TEXT_CLASS}`}
      />
    </form>
  );
}

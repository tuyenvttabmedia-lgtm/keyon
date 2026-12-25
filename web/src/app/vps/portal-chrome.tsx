"use client";

import { Suspense, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Bell, CircleHelp, Headset, Search } from "lucide-react";
import { PortalNav, type PortalNavCounts } from "./portal-nav";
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

export function PortalChrome({
  displayName,
  counts,
  unreadNotifications,
  children,
}: {
  displayName: string;
  counts: PortalNavCounts;
  unreadNotifications: number;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname() || "/";
  const path = pathname.startsWith("/vps/") ? pathname.slice(4) : pathname === "/vps" ? "/" : pathname;
  const hostingSearch = path === "/hosting" || path.startsWith("/hosting/");
  const billingSearch = path === "/billing";
  const searchAction = hostingSearch ? "/hosting" : billingSearch ? "/billing" : "/servers";
  const searchPlaceholder = hostingSearch
    ? "Tìm kiếm hosting, tên miền hoặc mã dịch vụ..."
    : billingSearch
      ? "Tìm theo mã đơn..."
      : "Tìm kiếm VPS, IP, mã dịch vụ...";
  const initial = displayName.trim().slice(0, 1).toUpperCase() || "K";

  return (
    <div className="min-h-screen bg-navy-soft">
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
                <PortalSearch action={searchAction} placeholder={searchPlaceholder} keepView={path === "/servers"} />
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
                <span className={NAV_ITEM_CLASS}>{displayName}</span>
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
        </div>
      </div>
    </div>
  );
}

function PortalSearch({
  action,
  placeholder,
  keepView,
}: {
  action: string;
  placeholder: string;
  keepView: boolean;
}) {
  const params = useSearchParams();
  const query = params.get("q") ?? "";
  const view = params.get("view");
  return (
    <form action={action} method="get" className="relative min-w-[12rem] flex-1">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
      {keepView && (view === "active" || view === "expiring") ? <input type="hidden" name="view" value={view} /> : null}
      <input
        name="q"
        defaultValue={query}
        placeholder={placeholder}
        className={`h-10 w-full rounded-xl border border-border bg-navy-soft pl-9 pr-3 ${INPUT_TEXT_CLASS}`}
      />
    </form>
  );
}

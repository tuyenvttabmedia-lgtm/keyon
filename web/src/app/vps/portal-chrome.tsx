"use client";

import { Suspense, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, CircleHelp, Headset, Search } from "lucide-react";
import { PortalNav, type PortalNavCounts } from "./portal-nav";
import {
  BODY_CLASS,
  BODY_MUTED_CLASS,
  CTA_COMPACT_CLASS,
  INPUT_TEXT_CLASS,
  LINK_ACCENT_CLASS,
  NAV_ITEM_CLASS,
} from "@/storefront/typography";
import { ELEVATION_NONE, TRANSITION_UI } from "@/storefront/effects";

export function PortalChrome({
  storefront,
  displayName,
  counts,
  children,
}: {
  storefront: string;
  displayName: string;
  counts: PortalNavCounts;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname() || "/";
  const path = pathname.startsWith("/vps/") ? pathname.slice(4) : pathname;
  const hostingSearch = path === "/hosting" || path.startsWith("/hosting/");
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
            <a
              href={`${storefront}/support`}
              className={`mt-3 inline-flex h-9 items-center rounded-xl bg-accent px-3 text-white ${CTA_COMPACT_CLASS} ${TRANSITION_UI}`}
            >
              Gửi yêu cầu hỗ trợ
            </a>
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
              <form action={hostingSearch ? "/hosting" : "/servers"} method="get" className="relative min-w-[12rem] flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
                <input
                  name="q"
                  placeholder={hostingSearch ? "Tìm kiếm hosting, tên miền hoặc mã dịch vụ..." : "Tìm kiếm VPS, IP, mã dịch vụ..."}
                  className={`h-10 w-full rounded-xl border border-border bg-navy-soft pl-9 pr-3 ${INPUT_TEXT_CLASS}`}
                />
              </form>
              <a
                href={`${storefront}/account/notifications`}
                className={`inline-flex h-10 w-10 items-center justify-center rounded-full text-navy ${TRANSITION_UI}`}
                aria-label="Thông báo"
              >
                <Bell className="h-5 w-5" aria-hidden />
              </a>
              <a
                href={`${storefront}/support`}
                className={`inline-flex h-10 w-10 items-center justify-center rounded-full text-navy ${TRANSITION_UI}`}
                aria-label="Trợ giúp"
              >
                <CircleHelp className="h-5 w-5" aria-hidden />
              </a>
              <div className="flex items-center gap-2">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-accent text-sm font-semibold text-white">
                  {initial}
                </span>
                <span className={NAV_ITEM_CLASS}>{displayName}</span>
              </div>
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
              </div>
            ) : null}
          </header>
          <main className="flex-1 px-4 py-6 sm:px-6">{children}</main>
        </div>
      </div>
    </div>
  );
}

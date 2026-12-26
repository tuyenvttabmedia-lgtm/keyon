"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  Activity,
  Camera,
  CreditCard,
  Bell,
  HardDrive,
  Headphones,
  LayoutDashboard,
  LifeBuoy,
  Monitor,
  RefreshCw,
  Server,
  Shield,
  ShoppingCart,
} from "lucide-react";
import { BADGE_CLASS, NAV_ITEM_ACTIVE_CLASS, NAV_ITEM_CLASS, SIDEBAR_SECTION_CLASS } from "@/storefront/typography";
import { TRANSITION_COLORS } from "@/storefront/effects";

export type PortalNavCounts = {
  all: number;
  active: number;
  expiring: number;
  expired: number;
  dedicated: number;
  hosting: number;
  notifications: number;
};

function currentPath(pathname: string) {
  if (pathname === "/vps" || pathname === "/vps/") return "/";
  if (pathname.startsWith("/vps/")) return pathname.slice(4) || "/";
  return pathname || "/";
}

export function PortalNav({
  counts,
  onNavigate,
}: {
  counts: PortalNavCounts;
  onNavigate?: () => void;
}) {
  const path = currentPath(usePathname() || "/");
  const params = useSearchParams();
  const view = params.get("view") || "all";
  const query = (params.get("q") ?? "").trim();
  const serversHref = (nextView?: "active" | "expiring" | "expired") => {
    const search = new URLSearchParams();
    if (nextView) search.set("view", nextView);
    if (query && (path === "/servers" || path.startsWith("/servers"))) search.set("q", query);
    const suffix = search.toString();
    return suffix ? `/servers?${suffix}` : "/servers";
  };
  const vpsOn = path === "/servers" || path.startsWith("/servers/");
  const dedicatedOn = path === "/dedicated" || path.startsWith("/dedicated/");
  const hostingOn = path === "/hosting" || path.startsWith("/hosting/");

  return (
    <nav className="space-y-5">
      <NavLink href="/" label="Tổng quan" icon={LayoutDashboard} active={path === "/"} onNavigate={onNavigate} />

      <Group title="Dịch vụ">
        <NavLink href="/servers" label="VPS Linux & Windows" icon={Server} active={vpsOn} onNavigate={onNavigate} />
        <div className="space-y-1 pl-4">
          <Child href={serversHref()} label="Tất cả VPS" count={counts.all} active={vpsOn && view === "all" && path === "/servers"} onNavigate={onNavigate} />
          <Child href={serversHref("active")} label="Đang hoạt động" count={counts.active} active={path === "/servers" && view === "active"} onNavigate={onNavigate} />
          <Child href={serversHref("expiring")} label="Sắp hết hạn" count={counts.expiring} active={path === "/servers" && view === "expiring"} onNavigate={onNavigate} />
          <Child href={serversHref("expired")} label="Hết hạn" count={counts.expired} active={path === "/servers" && view === "expired"} onNavigate={onNavigate} />
        </div>
        <NavLink
          href="/dedicated"
          label="Dedicated Server"
          icon={Server}
          active={dedicatedOn}
          badge={counts.dedicated > 0 ? String(counts.dedicated) : undefined}
          onNavigate={onNavigate}
        />
        <NavLink href="/hosting" label="Web Hosting" icon={HardDrive} active={hostingOn} onNavigate={onNavigate} />
        <div className="space-y-1 pl-4">
          <Child href="/hosting" label="Danh sách Hosting" count={counts.hosting} active={path === "/hosting"} onNavigate={onNavigate} />
          <Child href="/hosting/new" label="Đặt Hosting" active={path === "/hosting/new"} onNavigate={onNavigate} />
          <Child href="/hosting/websites" label="Website của tôi" active={path === "/hosting/websites"} onNavigate={onNavigate} />
        </div>
      </Group>

      <Group title="Quản lý VPS">
        <NavLink href="/console" label="Console" icon={Monitor} active={path === "/console"} onNavigate={onNavigate} />
        <NavLink href="/snapshots" label="Ảnh chụp" icon={Camera} active={path === "/snapshots"} onNavigate={onNavigate} />
        <NavLink href="/backup" label="Sao lưu" icon={LifeBuoy} active={path === "/backup"} onNavigate={onNavigate} />
      </Group>

      <Group title="Tài khoản">
        <NavLink href="/buy" label="Mua thêm dịch vụ" icon={ShoppingCart} active={path === "/buy"} onNavigate={onNavigate} />
        <NavLink href="/billing" label="Đơn hàng & thanh toán" icon={CreditCard} active={path === "/billing"} onNavigate={onNavigate} />
        <NavLink href="/renewals" label="Gia hạn VPS" icon={RefreshCw} active={path === "/renewals"} onNavigate={onNavigate} />
        <NavLink href="/support" label="Hỗ trợ kỹ thuật" icon={Headphones} active={path === "/support"} onNavigate={onNavigate} />
        <NavLink href="/activity" label="Lịch sử hoạt động" icon={Activity} active={path === "/activity"} onNavigate={onNavigate} />
        <NavLink href="/notifications" label="Thông báo" icon={Bell} active={path === "/notifications"} badge={counts.notifications > 0 ? (counts.notifications > 9 ? "9+" : String(counts.notifications)) : undefined} onNavigate={onNavigate} />
        <NavLink href="/account" label="Tài khoản & bảo mật" icon={Shield} active={path === "/account"} onNavigate={onNavigate} />
      </Group>
    </nav>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <p className={`px-3 ${SIDEBAR_SECTION_CLASS} !text-white/45`}>{title}</p>
      {children}
    </div>
  );
}

function NavLink({
  href,
  label,
  icon: Icon,
  active,
  badge,
  onNavigate,
}: {
  href: string;
  label: string;
  icon: typeof Server;
  active: boolean;
  badge?: string;
  onNavigate?: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      className={`flex items-center gap-3 rounded-xl px-3 py-2.5 ${TRANSITION_COLORS} ${
        active ? `${NAV_ITEM_ACTIVE_CLASS} bg-white/10 !text-white` : `${NAV_ITEM_CLASS} !text-white/80 hover:bg-white/10 hover:!text-white`
      }`}
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden />
      <span className="min-w-0 flex-1">{label}</span>
      {badge ? <span className={`${BADGE_CLASS} ${active ? "text-white/80" : "text-white/45"}`}>{badge}</span> : null}
    </Link>
  );
}

function Child({
  href,
  label,
  count,
  active,
  onNavigate,
}: {
  href: string;
  label: string;
  count?: number;
  active: boolean;
  onNavigate?: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      className={`flex items-center justify-between rounded-xl px-3 py-2 ${TRANSITION_COLORS} ${
        active ? `${NAV_ITEM_ACTIVE_CLASS} bg-accent !text-white` : `${NAV_ITEM_CLASS} !text-white/75 hover:bg-white/10 hover:!text-white`
      }`}
    >
      <span>{label}</span>
      {typeof count === "number" ? <span className={BADGE_CLASS}>{count}</span> : null}
    </Link>
  );
}

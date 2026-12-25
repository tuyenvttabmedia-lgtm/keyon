"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, CreditCard, Globe, HardDrive, Headphones, LayoutDashboard, Lock, Server } from "lucide-react";
import { NAV_ITEM_ACTIVE_CLASS, NAV_ITEM_CLASS } from "@/storefront/typography";
import { TRANSITION_COLORS } from "@/storefront/effects";

const ITEMS = [
  { href: "/", label: "Tổng quan", icon: LayoutDashboard },
  { href: "/servers", label: "Máy chủ VPS", icon: Server },
  {
    href: "/hosting",
    label: "Hosting",
    icon: HardDrive,
    children: [
      { href: "/hosting", label: "Danh sách Hosting" },
      { href: "/hosting/new", label: "Tạo Hosting mới" },
      { href: "/hosting/websites", label: "Quản lý website" },
    ],
  },
  { href: "/domains", label: "Tên miền", icon: Globe },
  { href: "/ssl", label: "SSL", icon: Lock },
  { href: "/billing", label: "Hóa đơn & Thanh toán", icon: CreditCard },
  { href: "/support", label: "Hỗ trợ", icon: Headphones },
] as const;

function currentPath(pathname: string) {
  if (pathname === "/vps" || pathname === "/vps/") return "/";
  if (pathname.startsWith("/vps/")) return pathname.slice(4) || "/";
  return pathname || "/";
}

export function PortalNav({ onNavigate }: { onNavigate?: () => void }) {
  const path = currentPath(usePathname() || "/");
  return (
    <nav className="space-y-1">
      {ITEMS.map((item) => {
        const Icon = item.icon;
        const active = item.href === "/" ? path === "/" : path === item.href || path.startsWith(`${item.href}/`);
        const serviceDetail =
          item.href === "/servers" &&
          path !== "/" &&
          !ITEMS.some((row) => row.href !== "/" && (path === row.href || path.startsWith(`${row.href}/`)));
        const on = active || serviceDetail;
        return (
          <div key={item.href}>
            <Link
              href={item.href}
              onClick={onNavigate}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 ${TRANSITION_COLORS} ${
                on ? `${NAV_ITEM_ACTIVE_CLASS} bg-white/10 !text-white` : `${NAV_ITEM_CLASS} !text-white/80 hover:bg-white/10 hover:!text-white`
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden />
              <span className="flex-1">{item.label}</span>
              {"children" in item ? <ChevronDown className={`h-4 w-4 ${on ? "rotate-180" : ""}`} aria-hidden /> : null}
            </Link>
            {"children" in item && on ? (
              <div className="mt-1 space-y-1 pl-4">
                {item.children.map((child) => {
                  const childOn = path === child.href;
                  return (
                    <Link
                      key={child.href}
                      href={child.href}
                      onClick={onNavigate}
                      className={`block rounded-xl px-3 py-2 ${TRANSITION_COLORS} ${
                        childOn ? `${NAV_ITEM_ACTIVE_CLASS} bg-accent !text-white` : `${NAV_ITEM_CLASS} !text-white/75 hover:bg-white/10 hover:!text-white`
                      }`}
                    >
                      {child.label}
                    </Link>
                  );
                })}
              </div>
            ) : null}
          </div>
        );
      })}
    </nav>
  );
}

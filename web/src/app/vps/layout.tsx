import type { Metadata } from "next";
import Link from "next/link";
import { noindexMetadata } from "@/server/seo/noindex";
import { cloudOpsStorefrontOrigin } from "@/lib/cloudops-portal";
import {
  BODY_CLASS,
  LINK_ACCENT_CLASS,
  NAV_ITEM_CLASS,
} from "@/storefront/typography";

export const dynamic = "force-dynamic";

export const metadata: Metadata = noindexMetadata("VPS KEYON");

export default function VpsPortalLayout({ children }: { children: React.ReactNode }) {
  const storefront = cloudOpsStorefrontOrigin();
  return (
    <div className="min-h-screen bg-white">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <Link href="/" className={NAV_ITEM_CLASS}>
            Cloud KEYON
          </Link>
          <div className="flex flex-wrap items-center gap-4">
            <a href={`${storefront}/account/assets`} className={LINK_ACCENT_CLASS}>
              Tài khoản KEYON
            </a>
            <form action="/api/vps/logout" method="post">
              <button type="submit" className={LINK_ACCENT_CLASS}>
                Đăng xuất
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8">{children}</main>
      <footer className="mx-auto max-w-5xl px-4 pb-8">
        <p className={BODY_CLASS}>Thông tin truy cập máy nằm trong Tài khoản KEYON.</p>
      </footer>
    </div>
  );
}

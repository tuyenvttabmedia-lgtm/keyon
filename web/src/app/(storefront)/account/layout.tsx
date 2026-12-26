import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { readSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AccountShell } from "@/storefront/components/account/AccountShell";
import { noindexMetadata } from "@/server/seo/noindex";
import { customerHasCloudPortalAccess } from "@/server/cloudops/access";

export const dynamic = "force-dynamic";

export const metadata: Metadata = noindexMetadata("Tài khoản");

export default async function AccountLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await readSession();
  if (!session) redirect("/login");

  let unread = 0;
  try {
    unread = await prisma.userNotification.count({
      where: { userId: session.id, readAt: null },
    });
  } catch {
    unread = 0;
  }

  const cloudPortal = await customerHasCloudPortalAccess({
    id: session.id,
    email: session.email,
  });

  return (
    <AccountShell unreadNotifications={unread} cloudPortal={cloudPortal}>
      {children}
    </AccountShell>
  );
}

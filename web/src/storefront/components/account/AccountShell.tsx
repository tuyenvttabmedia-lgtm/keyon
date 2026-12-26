"use client";

import { createContext, useContext } from "react";
import { usePathname } from "next/navigation";
import { AccountNav } from "./AccountNav";

const AccountCloudPortalContext = createContext(false);

export function useAccountCloudPortal() {
  return useContext(AccountCloudPortalContext);
}

export function AccountShell({
  children,
  unreadNotifications = 0,
  cloudPortal = false,
}: {
  children: React.ReactNode;
  unreadNotifications?: number;
  cloudPortal?: boolean;
}) {
  const pathname = usePathname();
  return (
    <AccountCloudPortalContext.Provider value={cloudPortal}>
      <div className="home-container flex min-w-0 flex-col gap-5 overflow-x-hidden py-5 md:flex-row md:items-start md:gap-5 md:overflow-visible md:py-10 lg:gap-6">
        <AccountNav
          pathname={pathname}
          unreadNotifications={unreadNotifications}
          cloudPortal={cloudPortal}
        />
        <div className="min-w-0 flex-1 md:min-h-[60vh]">{children}</div>
      </div>
    </AccountCloudPortalContext.Provider>
  );
}

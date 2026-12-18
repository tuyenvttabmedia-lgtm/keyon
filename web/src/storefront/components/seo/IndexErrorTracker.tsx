"use client";

import { useEffect } from "react";
import { claimPageNotFound, trackPageNotFound } from "@/storefront/lib/analytics";

export function IndexErrorTracker() {
  useEffect(() => {
    const pagePath = window.location.pathname;
    if (!claimPageNotFound(pagePath)) return;
    trackPageNotFound({ pagePath });
  }, []);
  return null;
}

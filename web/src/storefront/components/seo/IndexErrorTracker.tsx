"use client";

import { useEffect } from "react";
import { trackPageNotFound } from "@/storefront/lib/analytics";

export function IndexErrorTracker() {
  useEffect(() => {
    trackPageNotFound({ pagePath: window.location.pathname });
  }, []);
  return null;
}

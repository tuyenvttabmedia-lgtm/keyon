"use client";

import { useEffect } from "react";
import {
  ensureSessionStartedAt,
  isOrganicReferrer,
  trackOrganicLanding,
} from "@/storefront/lib/analytics";

/** Session clock + organic landing. No PII. */
export function MeasurementBeacon() {
  useEffect(() => {
    ensureSessionStartedAt();
    const host = isOrganicReferrer(document.referrer);
    if (host) {
      trackOrganicLanding({
        referrerHost: host,
        landingPath: window.location.pathname,
      });
    }
  }, []);
  return null;
}

export const PORTAL_HOSTING_DRAFT_KEY = "keyon-hosting-draft";

export type PortalHostingDraft = {
  siteName: string;
  domain: string;
};

export function readPortalHostingDraft(): PortalHostingDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(PORTAL_HOSTING_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PortalHostingDraft>;
    const siteName = typeof parsed.siteName === "string" ? parsed.siteName.trim().slice(0, 200) : "";
    const domain = typeof parsed.domain === "string" ? parsed.domain.trim().slice(0, 200) : "";
    if (!siteName && !domain) return null;
    return { siteName, domain };
  } catch {
    return null;
  }
}

export function writePortalHostingDraft(draft: PortalHostingDraft) {
  if (typeof window === "undefined") return;
  const siteName = draft.siteName.trim().slice(0, 200);
  const domain = draft.domain.trim().slice(0, 200);
  if (!siteName && !domain) {
    window.sessionStorage.removeItem(PORTAL_HOSTING_DRAFT_KEY);
    return;
  }
  window.sessionStorage.setItem(PORTAL_HOSTING_DRAFT_KEY, JSON.stringify({ siteName, domain }));
}

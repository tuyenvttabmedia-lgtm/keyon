"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CTA_COMPACT_CLASS, FORM_ERROR_CLASS } from "@/storefront/typography";
import { HOVER_OUTLINE_FILL, OPACITY_DISABLED } from "@/storefront/effects";
import { redirectPortalLoginIfUnauthorized } from "@/lib/portal-session-client";

export function NotificationActions({ id, all }: { id?: string; all?: boolean }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function mark() {
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/vps/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(all ? { all: true } : { id }),
      });
      const payload = (await response.json().catch(() => null)) as { error?: string } | null;
      if (redirectPortalLoginIfUnauthorized(response.status)) return;
      if (!response.ok) {
        setError(payload?.error || "Chưa cập nhật được thông báo");
        return;
      }
      router.refresh();
    } catch {
      setError("Chưa cập nhật được thông báo");
    } finally {
      setPending(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        disabled={pending}
        onClick={() => void mark()}
        className={`inline-flex h-9 items-center rounded-xl border border-border px-3 ${CTA_COMPACT_CLASS} ${HOVER_OUTLINE_FILL} ${OPACITY_DISABLED}`}
      >
        {all ? "Đánh dấu đã đọc" : "Đã đọc"}
      </button>
      {error ? <p className={`mt-2 ${FORM_ERROR_CLASS}`}>{error}</p> : null}
    </div>
  );
}

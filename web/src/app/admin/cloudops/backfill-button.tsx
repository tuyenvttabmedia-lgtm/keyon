"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CTA_COMPACT_CLASS } from "@/storefront/typography";

export function CloudOpsBackfillButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  async function run() {
    if (!window.confirm("Ghi lại máy VPS từ bản giao đã lưu? Lệnh này không gọi OVHcloud.")) return;
    setLoading(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/cloudops/backfill", { method: "POST" });
      const body = (await response.json()) as { error?: string };
      setMessage(response.ok ? "Đã ghi lại máy từ bản giao." : body.error || "Không ghi lại được.");
      router.refresh();
    } catch {
      setMessage("Không ghi lại được.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-1">
      <button
        type="button"
        disabled={loading}
        onClick={() => void run()}
        className={`rounded-xl border border-border bg-white px-3 py-2 text-navy disabled:opacity-50 ${CTA_COMPACT_CLASS}`}
      >
        {loading ? "Đang ghi lại…" : "Ghi lại máy từ bản giao"}
      </button>
      {message ? <p className="text-sm text-muted">{message}</p> : null}
    </div>
  );
}

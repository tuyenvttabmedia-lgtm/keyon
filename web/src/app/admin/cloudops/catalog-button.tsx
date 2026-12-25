"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CTA_COMPACT_CLASS } from "@/storefront/typography";

export function CloudOpsCatalogButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  async function syncCatalog() {
    setLoading(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/cloudops/catalog", { method: "POST" });
      const body = (await response.json()) as { error?: string; note?: string };
      setMessage(response.ok ? body.note || "Đã đồng bộ catalog." : body.error || "Không đồng bộ được catalog.");
      router.refresh();
    } catch {
      setMessage("Không đồng bộ được catalog.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-1">
      <button
        type="button"
        disabled={loading}
        onClick={() => void syncCatalog()}
        className={`rounded-xl border border-border bg-white px-3 py-2 text-navy disabled:opacity-50 ${CTA_COMPACT_CLASS}`}
      >
        {loading ? "Đang đọc catalog…" : "Đồng bộ catalog"}
      </button>
      {message ? <p className="text-sm text-muted">{message}</p> : null}
    </div>
  );
}

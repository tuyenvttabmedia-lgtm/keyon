"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CTA_COMPACT_CLASS } from "@/storefront/typography";

export function CloudOpsSyncButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  async function syncNow() {
    setLoading(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/cloudops/sync", { method: "POST" });
      const body = (await response.json()) as {
        error?: string;
        configured?: boolean;
        reachable?: boolean;
        providerMachineCount?: number;
        synced?: number;
      };
      if (!response.ok) {
        setMessage(body.error || "Không đồng bộ được.");
        return;
      }
      if (!body.configured) {
        setMessage("Chưa cấu hình kết nối OVHcloud.");
      } else if (!body.reachable) {
        setMessage("Chưa đọc được tài khoản OVHcloud.");
      } else {
        setMessage(
          `Đã đồng bộ ${body.synced ?? 0} máy. Tài khoản OVHcloud có ${body.providerMachineCount ?? 0} máy.`,
        );
      }
      router.refresh();
    } catch {
      setMessage("Không đồng bộ được.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        disabled={loading}
        onClick={() => void syncNow()}
        className={`rounded-xl border border-border bg-white px-3 py-2 text-navy disabled:opacity-50 ${CTA_COMPACT_CLASS}`}
      >
        {loading ? "Đang đồng bộ…" : "Đồng bộ trạng thái"}
      </button>
      {message ? <p className="text-sm text-muted">{message}</p> : null}
    </div>
  );
}

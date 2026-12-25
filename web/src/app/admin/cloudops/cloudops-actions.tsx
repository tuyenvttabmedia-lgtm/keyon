"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CTA_COMPACT_CLASS } from "@/storefront/typography";

export function CloudOpsReconcileButton({ operationId }: { operationId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  async function reconcile() {
    const confirmed = window.confirm(
      "Đối soát thao tác này với OVHcloud? Hệ thống chỉ đọc trạng thái, không gửi lại lệnh.",
    );
    if (!confirmed) return;
    setLoading(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/cloudops/operations/reconcile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: operationId, confirm: true }),
      });
      const body = (await response.json()) as {
        error?: string;
        status?: string;
        reconciliationNote?: string | null;
      };
      if (!response.ok) {
        setMessage(body.error || "Không đối soát được.");
        return;
      }
      setMessage(body.reconciliationNote || body.status || "Đã đối soát.");
      router.refresh();
    } catch {
      setMessage("Không đối soát được.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-1">
      <button
        type="button"
        disabled={loading}
        onClick={() => void reconcile()}
        className={`rounded-xl border border-border bg-white px-3 py-2 text-navy disabled:opacity-50 ${CTA_COMPACT_CLASS}`}
      >
        {loading ? "Đang đối soát…" : "Đối soát"}
      </button>
      {message ? <p className="text-sm text-muted">{message}</p> : null}
    </div>
  );
}

export function CloudOpsAlertAckButton({ alertId }: { alertId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  async function acknowledge() {
    setLoading(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/cloudops/alerts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: alertId }),
      });
      const body = (await response.json()) as { error?: string; ok?: boolean };
      if (!response.ok || !body.ok) {
        setMessage(body.error || "Không ghi nhận được cảnh báo.");
        return;
      }
      router.refresh();
    } catch {
      setMessage("Không ghi nhận được cảnh báo.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-1">
      <button
        type="button"
        disabled={loading}
        onClick={() => void acknowledge()}
        className={`rounded-xl border border-border bg-white px-3 py-2 text-navy disabled:opacity-50 ${CTA_COMPACT_CLASS}`}
      >
        {loading ? "Đang ghi nhận…" : "Đã xem"}
      </button>
      {message ? <p className="text-sm text-muted">{message}</p> : null}
    </div>
  );
}

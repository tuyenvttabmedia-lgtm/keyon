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

export function CloudOpsRenewalActionButton({
  renewalId,
  action,
}: {
  renewalId: string;
  action: "reconcile" | "retry";
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  async function run() {
    const confirmed = window.confirm(
      action === "reconcile"
        ? "Đối soát lần gia hạn này với OVHcloud? Hệ thống chỉ đọc hạn máy, không gửi lại lệnh gia hạn."
        : "Gửi lại lệnh gia hạn nhà cung cấp? Chỉ thực hiện khi đơn KEYON đã thanh toán hợp lệ và lần trước chưa bắt đầu gọi nhà cung cấp.",
    );
    if (!confirmed) return;
    setLoading(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/cloudops/renewals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: renewalId, action, confirm: true }),
      });
      const body = (await response.json()) as { error?: string; status?: string; errorNote?: string | null };
      if (!response.ok) {
        setMessage(body.error || "Không xử lý được lần gia hạn.");
        return;
      }
      setMessage(body.errorNote || body.status || "Đã xử lý.");
      router.refresh();
    } catch {
      setMessage("Không xử lý được lần gia hạn.");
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
        {loading ? "Đang xử lý…" : action === "reconcile" ? "Đối soát gia hạn" : "Gửi lại gia hạn"}
      </button>
      {message ? <p className="text-sm text-muted">{message}</p> : null}
    </div>
  );
}

export function CloudOpsProvisionReconcileButton({ jobId }: { jobId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  async function reconcile() {
    const confirmed = window.confirm(
      "Đối soát lần cấp phát này với OVHcloud? Hệ thống chỉ đọc trạng thái, không đặt máy lại.",
    );
    if (!confirmed) return;
    setLoading(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/cloudops/provision/reconcile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId, confirm: true }),
      });
      const body = (await response.json()) as { error?: string; status?: string; note?: string | null };
      if (!response.ok) {
        setMessage(body.error || "Không đối soát được.");
        return;
      }
      setMessage(body.note || body.status || "Đã đối soát.");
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
        {loading ? "Đang đối soát…" : "Đối soát cấp phát"}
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

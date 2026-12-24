"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CTA_COMPACT_CLASS } from "@/storefront/typography";

export function CloudOpsProvisionButton({ jobId }: { jobId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  async function provisionNow() {
    setLoading(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/cloudops/provision", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId }),
      });
      const body = (await response.json()) as {
        error?: string;
        status?: string;
        note?: string | null;
        ipv4?: string | null;
        serviceName?: string | null;
      };
      if (!response.ok) {
        setMessage(body.error || "Không cấp phát được.");
        return;
      }
      if (body.status === "SUCCEEDED") {
        setMessage(`Máy ${body.serviceName ?? ""} đã có IP ${body.ipv4 ?? ""}. Ghi mật khẩu trên Inbox để giao khách.`);
      } else {
        setMessage(body.note || body.status || "Đã nhận yêu cầu cấp phát.");
      }
      router.refresh();
    } catch {
      setMessage("Không cấp phát được.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-1">
      <button
        type="button"
        disabled={loading}
        onClick={() => void provisionNow()}
        className={`rounded-xl border border-border bg-white px-3 py-2 text-navy disabled:opacity-50 ${CTA_COMPACT_CLASS}`}
      >
        {loading ? "Đang cấp phát…" : "Cấp phát máy"}
      </button>
      {message ? <p className="text-sm text-muted">{message}</p> : null}
    </div>
  );
}

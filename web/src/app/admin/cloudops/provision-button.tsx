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
      const previewResponse = await fetch(`/api/admin/cloudops/provision?jobId=${encodeURIComponent(jobId)}`);
      const preview = (await previewResponse.json()) as {
        error?: string;
        orderCode?: string;
        customerEmail?: string;
        sku?: string;
        os?: string;
        region?: string;
        quantity?: number;
        providerChargeKnown?: boolean;
        providerCharge?: { priceText?: string } | null;
        recordedCostVnd?: number;
      };
      if (!previewResponse.ok) {
        setMessage(preview.error || "Không đọc được thông tin cấp phát.");
        return;
      }
      const charge = preview.providerChargeKnown
        ? preview.providerCharge?.priceText || "đã có báo giá"
        : "chưa có báo giá OVHcloud";
      const confirmed = window.confirm(
        [
          `Cấp phát máy cho đơn ${preview.orderCode ?? ""}?`,
          `Khách: ${preview.customerEmail ?? ""}`,
          `SKU: ${preview.sku ?? ""}`,
          `Hệ điều hành: ${preview.os ?? ""}`,
          `Region: ${preview.region ?? ""}`,
          `Số lượng: ${preview.quantity ?? 1}`,
          `Phí OVHcloud: ${charge}`,
          "Phí Backup Standard: chưa xác minh.",
          "Lệnh này có thể phát sinh phí trên tài khoản OVHcloud.",
        ].join("\n"),
      );
      if (!confirmed) {
        setMessage("Đã hủy cấp phát.");
        return;
      }
      const response = await fetch("/api/admin/cloudops/provision", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId, confirm: true }),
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

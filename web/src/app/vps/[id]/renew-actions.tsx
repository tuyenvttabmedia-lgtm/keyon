"use client";

import { useState } from "react";
import { CLOUDOPS_PILOT_SKUS } from "@/lib/cloudops-pilot";
import {
  CTA_COMPACT_CLASS,
  FORM_ERROR_CLASS,
  FORM_LABEL_CLASS,
  INPUT_TEXT_CLASS,
  LINK_ACCENT_CLASS,
} from "@/storefront/typography";
import { OPACITY_DISABLED, TRANSITION_UI } from "@/storefront/effects";
import { redirectPortalLoginIfUnauthorized } from "@/lib/portal-session-client";

const TERM_LABEL: Record<(typeof CLOUDOPS_PILOT_SKUS)[number], string> = {
  "KYN-CS-VPS2-1M": "1 tháng",
  "KYN-CS-VPS2-6M": "6 tháng",
  "KYN-CS-VPS2-1Y": "12 tháng",
};

export function VpsRenewActions({
  serviceId,
  prices,
  supportHref = "/support",
}: {
  serviceId: string;
  prices?: Partial<Record<(typeof CLOUDOPS_PILOT_SKUS)[number], number>>;
  supportHref?: string;
}) {
  const [sku, setSku] = useState<(typeof CLOUDOPS_PILOT_SKUS)[number]>("KYN-CS-VPS2-1M");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function renew() {
    setPending(true);
    setError("");
    try {
      const response = await fetch(`/api/vps/services/${serviceId}/renew`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sku }),
      });
      const body = (await response.json()) as { checkoutUrl?: string; error?: string };
      if (redirectPortalLoginIfUnauthorized(response.status)) return;
      if (!response.ok || !body.checkoutUrl) {
        setError(body.error || "Chưa tạo được đơn gia hạn");
        return;
      }
      window.location.href = body.checkoutUrl;
    } catch {
      setError("Chưa tạo được đơn gia hạn");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-end gap-2">
        <label className={FORM_LABEL_CLASS}>
          Thời hạn gia hạn
          <select
            className={`mt-1 block rounded-xl border border-border bg-white px-3 py-2 ${INPUT_TEXT_CLASS}`}
            value={sku}
            onChange={(event) => setSku(event.target.value as (typeof CLOUDOPS_PILOT_SKUS)[number])}
          >
            {CLOUDOPS_PILOT_SKUS.map((item) => (
              <option key={item} value={item}>
                {TERM_LABEL[item]}
                {typeof prices?.[item] === "number" ? ` · ${prices[item]!.toLocaleString("vi-VN")} ₫` : ""}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          disabled={pending}
          onClick={() => void renew()}
          className={`inline-flex h-10 items-center rounded-xl bg-navy px-3 text-white ${CTA_COMPACT_CLASS} ${TRANSITION_UI} ${OPACITY_DISABLED}`}
        >
          {pending ? "Đang tạo đơn…" : "Gia hạn"}
        </button>
      </div>
      {error ? (
        <p className={FORM_ERROR_CLASS}>
          {error}{" "}
          <a href={supportHref} className={LINK_ACCENT_CLASS}>
            Gửi yêu cầu hỗ trợ
          </a>
        </p>
      ) : null}
    </div>
  );
}

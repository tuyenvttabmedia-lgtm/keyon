"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { cloudOpsRenewTermLabel } from "@/lib/cloudops-pilot";
import {
  BODY_CLASS,
  CARD_META_CLASS,
  CTA_COMPACT_CLASS,
  FORM_ERROR_CLASS,
  FORM_LABEL_CLASS,
  INPUT_TEXT_CLASS,
  LINK_ACCENT_CLASS,
} from "@/storefront/typography";
import { CARD_PORTAL, OPACITY_DISABLED, TRANSITION_UI } from "@/storefront/effects";

export type CloudRenewPanelService = {
  id: string;
  osImage: string;
  ipv4: string;
  expiresLabel: string;
  cycleLabel: string;
  lifecycleLabel: string;
  paymentLabel: string;
  graceLabel: string | null;
  canRenew: boolean;
  pendingOrderId: string | null;
  renewSkus: string[];
  renewPrices?: Record<string, number>;
  history: { id: string; label: string }[];
};

export function CloudRenewPanel({ services }: { services: CloudRenewPanelService[] }) {
  const router = useRouter();
  const [skuById, setSkuById] = useState<Record<string, string>>({});
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function renew(serviceId: string, fallbackSku: string) {
    const sku = skuById[serviceId] ?? fallbackSku;
    setPending(serviceId);
    setError("");
    try {
      const response = await fetch(`/api/account/cloud-services/${serviceId}/renew`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sku }),
      });
      const body = (await response.json()) as { orderId?: string; error?: string };
      if (!response.ok || !body.orderId) {
        setError(body.error || "Chưa tạo được đơn gia hạn");
        return;
      }
      router.push(`/checkout/${body.orderId}`);
    } catch {
      setError("Chưa tạo được đơn gia hạn");
    } finally {
      setPending(null);
    }
  }

  return (
    <section className={`space-y-3 ${CARD_PORTAL}`}>
      <div>
        <h2 className={BODY_CLASS}>Gia hạn máy VPS</h2>
        <p className={`mt-1 ${CARD_META_CLASS}`}>
          Chọn thời hạn và thanh toán trên KEYON. Máy được gia hạn sau khi đơn đã thanh toán.
        </p>
      </div>
      {services.map((service) => {
        const defaultSku = service.renewSkus[0] ?? "";
        return (
          <div key={service.id} className="rounded-xl border border-border px-4 py-3">
            <p className={BODY_CLASS}>
              {service.osImage} · {service.ipv4 || "Đang cấp"}
            </p>
            <p className={CARD_META_CLASS}>
              {service.lifecycleLabel} · hạn dùng {service.expiresLabel} · chu kỳ {service.cycleLabel}
            </p>
            <p className={CARD_META_CLASS}>Thanh toán: {service.paymentLabel}</p>
            {service.graceLabel ? <p className={CARD_META_CLASS}>{service.graceLabel}</p> : null}
            {service.pendingOrderId ? (
              <p className={`mt-2 ${CARD_META_CLASS}`}>
                Đơn gia hạn đang chờ thanh toán.{" "}
                <a href={`/checkout/${service.pendingOrderId}`} className={LINK_ACCENT_CLASS}>
                  Tiếp tục thanh toán
                </a>
              </p>
            ) : null}
            {service.canRenew && defaultSku ? (
              <div className="mt-3 flex flex-wrap items-end gap-2">
                <label className={FORM_LABEL_CLASS}>
                  Thời hạn
                  <select
                    className={`mt-1 block rounded-xl border border-border bg-white px-3 py-2 ${INPUT_TEXT_CLASS}`}
                    value={skuById[service.id] ?? defaultSku}
                    onChange={(event) =>
                      setSkuById((current) => ({ ...current, [service.id]: event.target.value }))
                    }
                  >
                    {service.renewSkus.map((sku) => (
                      <option key={sku} value={sku}>
                        {cloudOpsRenewTermLabel(sku)}
                        {typeof service.renewPrices?.[sku] === "number" ? ` · ${service.renewPrices[sku]!.toLocaleString("vi-VN")} ₫` : ""}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  disabled={pending !== null}
                  onClick={() => void renew(service.id, defaultSku)}
                  className={`inline-flex h-10 items-center rounded-xl bg-navy px-3 text-white ${CTA_COMPACT_CLASS} ${TRANSITION_UI} ${OPACITY_DISABLED}`}
                >
                  {pending === service.id ? "Đang tạo đơn…" : "Gia hạn"}
                </button>
              </div>
            ) : service.canRenew ? (
              <p className={`mt-2 ${CARD_META_CLASS}`}>
                Gia hạn trực tuyến cho máy này tạm thời chưa mở.{" "}
                <a href="/account/tickets" className={LINK_ACCENT_CLASS}>
                  Liên hệ hỗ trợ
                </a>
              </p>
            ) : null}
            {service.history.length > 0 ? (
              <ul className="mt-3 space-y-1">
                {service.history.map((row) => (
                  <li key={row.id} className={CARD_META_CLASS}>
                    {row.label}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        );
      })}
      {error ? <p className={FORM_ERROR_CLASS}>{error}</p> : null}
    </section>
  );
}

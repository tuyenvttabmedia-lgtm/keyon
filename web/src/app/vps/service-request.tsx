"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CTA_LABEL_CLASS,
  FORM_ERROR_CLASS,
  FORM_LABEL_CLASS,
  FORM_SUCCESS_CLASS,
  INPUT_TEXT_CLASS,
} from "@/storefront/typography";
import { CTA_PRIMARY_EFFECT, OPACITY_DISABLED_BUSY } from "@/storefront/effects";
import { PORTAL_HOSTING_DRAFT_KEY, readPortalHostingDraft } from "@/lib/portal-hosting-draft";
import { redirectPortalLoginIfUnauthorized } from "@/lib/portal-session-client";

export function PortalServiceRequest({
  subjectPrefix,
  defaultSubject,
  orders,
  fields,
  submitLabel,
  initialOrderId = "",
  hydrateHostingDraft = false,
}: {
  subjectPrefix: string;
  defaultSubject: string;
  orders: { id: string; label: string }[];
  fields: { name: string; label: string; placeholder?: string; required?: boolean; multiline?: boolean; defaultValue?: string }[];
  submitLabel: string;
  initialOrderId?: string;
  hydrateHostingDraft?: boolean;
}) {
  const router = useRouter();
  const initialValues = Object.fromEntries(fields.filter((field) => field.defaultValue).map((field) => [field.name, field.defaultValue ?? ""]));
  const preferredOrderId = orders.some((order) => order.id === initialOrderId) ? initialOrderId : (orders[0]?.id ?? "");
  const [values, setValues] = useState<Record<string, string>>(initialValues);
  const [orderId, setOrderId] = useState(preferredOrderId);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!hydrateHostingDraft) return;
    const draft = readPortalHostingDraft();
    if (!draft) return;
    setValues((current) => ({
      ...current,
      site: current.site || draft.siteName,
      domain: current.domain || draft.domain,
    }));
  }, [hydrateHostingDraft]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    setDone(false);
    const lines = fields
      .map((field) => {
        const value = (values[field.name] ?? "").trim();
        return value ? `${field.label}: ${value}` : "";
      })
      .filter(Boolean);
    const body = lines.join("\n");
    if (body.length < 5) {
      setError("Nội dung yêu cầu chưa hợp lệ");
      setPending(false);
      return;
    }
    const subjectCore = (values.subject ?? defaultSubject).trim() || defaultSubject;
    const subject = `${subjectPrefix} ${subjectCore}`.slice(0, 200);
    try {
      const response = await fetch("/api/vps/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject,
          body,
          ...(orderId ? { orderId } : {}),
        }),
      });
      const payload = (await response.json()) as { error?: string };
      if (redirectPortalLoginIfUnauthorized(response.status)) return;
      if (!response.ok) {
        setError(payload.error || "Chưa gửi được yêu cầu");
        return;
      }
      setValues(initialValues);
      setOrderId(preferredOrderId);
      setDone(true);
      if (hydrateHostingDraft && typeof window !== "undefined") {
        window.sessionStorage.removeItem(PORTAL_HOSTING_DRAFT_KEY);
      }
      router.refresh();
    } catch {
      setError("Chưa gửi được yêu cầu");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="mt-4 space-y-3">
      {fields.map((field) => (
        <label key={field.name} className="block">
          <span className={FORM_LABEL_CLASS}>{field.label}</span>
          {field.multiline ? (
            <textarea
              value={values[field.name] ?? ""}
              onChange={(event) => setValues((current) => ({ ...current, [field.name]: event.target.value }))}
              required={field.required}
              maxLength={2000}
              rows={4}
              placeholder={field.placeholder}
              className={`mt-1 w-full rounded-xl border border-border px-3 py-2 ${INPUT_TEXT_CLASS}`}
            />
          ) : (
            <input
              value={values[field.name] ?? ""}
              onChange={(event) => setValues((current) => ({ ...current, [field.name]: event.target.value }))}
              required={field.required}
              maxLength={200}
              placeholder={field.placeholder}
              className={`mt-1 h-10 w-full rounded-xl border border-border px-3 ${INPUT_TEXT_CLASS}`}
            />
          )}
        </label>
      ))}
      {orders.length > 0 ? (
        <label className="block">
          <span className={FORM_LABEL_CLASS}>Đơn liên quan</span>
          <select
            value={orderId}
            onChange={(event) => setOrderId(event.target.value)}
            className={`mt-1 h-10 w-full rounded-xl border border-border bg-white px-3 ${INPUT_TEXT_CLASS}`}
          >
            <option value="">Không gắn đơn</option>
            {orders.map((order) => (
              <option key={order.id} value={order.id}>
                {order.label}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className={`inline-flex h-11 items-center rounded-xl bg-accent px-4 text-white ${CTA_LABEL_CLASS} ${CTA_PRIMARY_EFFECT} ${OPACITY_DISABLED_BUSY}`}
      >
        {pending ? "Đang gửi…" : submitLabel}
      </button>
      {done ? <p className={FORM_SUCCESS_CLASS}>Yêu cầu đã được ghi nhận. KEYON xử lý trong giờ làm việc.</p> : null}
      {error ? <p className={FORM_ERROR_CLASS}>{error}</p> : null}
    </form>
  );
}

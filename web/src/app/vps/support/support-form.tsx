"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CTA_LABEL_CLASS,
  FORM_ERROR_CLASS,
  FORM_LABEL_CLASS,
  FORM_SUCCESS_CLASS,
  INPUT_TEXT_CLASS,
} from "@/storefront/typography";
import { CTA_PRIMARY_EFFECT, OPACITY_DISABLED_BUSY } from "@/storefront/effects";
import { redirectPortalLoginIfUnauthorized } from "@/lib/portal-session-client";

export function PortalSupportForm({
  orders,
  initialSubject = "",
  initialBody = "",
  initialOrderId = "",
  subjectPrefix = "",
}: {
  orders: { id: string; code: string; label?: string }[];
  initialSubject?: string;
  initialBody?: string;
  initialOrderId?: string;
  subjectPrefix?: string;
}) {
  const router = useRouter();
  const [subject, setSubject] = useState(initialSubject);
  const [body, setBody] = useState(initialBody);
  const [orderId, setOrderId] = useState(initialOrderId);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    setDone(false);
    try {
      const prefix = subjectPrefix.trim();
      const subjectCore = subject.trim();
      const nextSubject = prefix && !subjectCore.startsWith(prefix) ? `${prefix} ${subjectCore}`.slice(0, 200) : subjectCore;
      const response = await fetch("/api/vps/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject: nextSubject,
          body,
          ...(orderId ? { orderId } : {}),
        }),
      });
      const payload = (await response.json()) as { error?: string };
      if (redirectPortalLoginIfUnauthorized(response.status)) return;
      if (!response.ok) {
        setError(payload.error || "Chưa gửi được yêu cầu hỗ trợ");
        return;
      }
      setSubject(initialSubject);
      setBody(initialBody);
      setOrderId(initialOrderId);
      setDone(true);
      router.refresh();
    } catch {
      setError("Chưa gửi được yêu cầu hỗ trợ");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="mt-4 space-y-3">
      <label className="block">
        <span className={FORM_LABEL_CLASS}>Tiêu đề</span>
        <input
          value={subject}
          onChange={(event) => setSubject(event.target.value)}
          required
          minLength={3}
          maxLength={200}
          className={`mt-1 h-10 w-full rounded-xl border border-border px-3 ${INPUT_TEXT_CLASS}`}
        />
      </label>
      <label className="block">
        <span className={FORM_LABEL_CLASS}>Nội dung</span>
        <textarea
          value={body}
          onChange={(event) => setBody(event.target.value)}
          required
          minLength={5}
          maxLength={5000}
          rows={5}
          className={`mt-1 w-full rounded-xl border border-border px-3 py-2 ${INPUT_TEXT_CLASS}`}
        />
      </label>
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
                {order.label || order.code}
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
        {pending ? "Đang gửi…" : "Gửi yêu cầu hỗ trợ"}
      </button>
      {done ? <p className={FORM_SUCCESS_CLASS}>Yêu cầu đã được ghi nhận. KEYON phản hồi trong giờ làm việc.</p> : null}
      {error ? <p className={FORM_ERROR_CLASS}>{error}</p> : null}
    </form>
  );
}

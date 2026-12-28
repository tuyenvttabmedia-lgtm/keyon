"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BODY_CLASS, CARD_META_CLASS, CTA_COMPACT_CLASS, FORM_ERROR_CLASS, FORM_SUCCESS_CLASS } from "@/storefront/typography";
import { OPACITY_DISABLED, TRANSITION_UI } from "@/storefront/effects";

const BUTTON = `rounded-xl border border-border px-3 py-2 ${CTA_COMPACT_CLASS} ${TRANSITION_UI} ${OPACITY_DISABLED}`;
const INPUT = `mt-1 block w-full rounded-xl border border-border px-3 py-2 ${BODY_CLASS}`;

function useAction() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  async function run(body: Record<string, unknown>) {
    setPending(true);
    setMessage("");
    setError("");
    try {
      const response = await fetch("/api/admin/cloudops/cloudnest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Chưa thực hiện được");
      setMessage(data.message || "Đã cập nhật");
      router.refresh();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Chưa thực hiện được");
      return false;
    } finally {
      setPending(false);
    }
  }
  const feedback = (
    <>
      {message ? <p className={FORM_SUCCESS_CLASS}>{message}</p> : null}
      {error ? <p className={FORM_ERROR_CLASS}>{error}</p> : null}
    </>
  );
  return { pending, run, feedback };
}

export function CloudNestButton({ label, body, confirm }: { label: string; body: Record<string, unknown>; confirm?: string }) {
  const { pending, run, feedback } = useAction();
  return (
    <div className="space-y-1">
      <button
        type="button"
        className={BUTTON}
        disabled={pending}
        onClick={() => {
          if (confirm && !window.confirm(confirm)) return;
          void run(body);
        }}
      >
        {pending ? "Đang xử lý…" : label}
      </button>
      {feedback}
    </div>
  );
}

export function CloudNestSecretForm({ kind, label }: { kind: "API_KEY" | "WEBHOOK_SECRET"; label: string }) {
  const { pending, run, feedback } = useAction();
  const [value, setValue] = useState("");
  return (
    <form
      className="space-y-2"
      onSubmit={async (event) => {
        event.preventDefault();
        if (await run({ action: "secret", kind, value })) setValue("");
      }}
    >
      <label className={`block ${CARD_META_CLASS}`}>
        {label}
        <input type="password" autoComplete="new-password" className={INPUT} value={value} onChange={(event) => setValue(event.target.value)} />
      </label>
      <button type="submit" className={BUTTON} disabled={pending || value.trim().length < 16}>
        Lưu
      </button>
      {feedback}
    </form>
  );
}

export function CloudNestLinkForm({ orderItemId }: { orderItemId: string }) {
  const { pending, run, feedback } = useAction();
  const [machine, setMachine] = useState("");
  return (
    <form
      className="mt-2 flex flex-wrap items-end gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (window.confirm(`Gắn máy ${machine} vào đơn này?`)) void run({ action: "link", orderItemId, machine });
      }}
    >
      <label className={CARD_META_CLASS}>
        Mã máy CloudNest
        <input className={INPUT} value={machine} onChange={(event) => setMachine(event.target.value)} />
      </label>
      <button type="submit" className={BUTTON} disabled={pending || !machine.trim()}>
        Gắn máy
      </button>
      {feedback}
    </form>
  );
}

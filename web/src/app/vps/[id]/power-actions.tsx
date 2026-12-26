"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CARD_META_CLASS, CTA_COMPACT_CLASS, FORM_ERROR_CLASS, LINK_ACCENT_CLASS } from "@/storefront/typography";
import { HOVER_OUTLINE_FILL, OPACITY_DISABLED, TRANSITION_UI } from "@/storefront/effects";
import { redirectPortalLoginIfUnauthorized } from "@/lib/portal-session-client";

const ACTIONS = [
  { id: "start", label: "Bật máy" },
  { id: "stop", label: "Tắt máy" },
  { id: "reboot", label: "Khởi động lại" },
] as const;

function actionAllowed(action: (typeof ACTIONS)[number]["id"], state: string | null) {
  if (state && ["stopping", "rebooting", "installing", "backuping"].includes(state)) return false;
  if (!state) return true;
  if (action === "start") return state === "stopped";
  return state === "running";
}

export function VpsPowerActions({
  serviceId,
  providerState,
  requestHref = "/support?topic=vps",
}: {
  serviceId: string;
  providerState: string | null;
  requestHref?: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function run(action: string) {
    if (action !== "start" && !window.confirm(action === "stop" ? "Tắt máy này?" : "Khởi động lại máy này?")) {
      return;
    }
    setPending(action);
    setError("");
    try {
      const response = await fetch(`/api/vps/services/${serviceId}/power`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": `${action}-${crypto.randomUUID()}`,
        },
        body: JSON.stringify({ action }),
      });
      const body = (await response.json()) as { error?: string };
      if (redirectPortalLoginIfUnauthorized(response.status)) return;
      if (!response.ok) {
        setError(body.error || "Chưa thực hiện được thao tác trên máy");
        return;
      }
      router.refresh();
    } catch {
      setError("Chưa thực hiện được thao tác trên máy");
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {ACTIONS.filter((action) => actionAllowed(action.id, providerState)).map((action) => (
          <button
            key={action.id}
            type="button"
            disabled={pending !== null}
            onClick={() => void run(action.id)}
            className={`inline-flex h-10 items-center rounded-xl border border-border bg-white px-3 text-navy ${CTA_COMPACT_CLASS} ${TRANSITION_UI} ${HOVER_OUTLINE_FILL} ${OPACITY_DISABLED}`}
          >
            {pending === action.id ? "Đang gửi…" : action.label}
          </button>
        ))}
      </div>
      {ACTIONS.every((action) => !actionAllowed(action.id, providerState)) ? (
        <p className={CARD_META_CLASS}>Máy đang xử lý. Nút điều khiển tạm ẩn đến khi trạng thái ổn định.</p>
      ) : null}
      {error ? (
        <p className={FORM_ERROR_CLASS}>
          {error}{" "}
          <a href={requestHref} className={LINK_ACCENT_CLASS}>
            Gửi yêu cầu hỗ trợ máy
          </a>
        </p>
      ) : null}
    </div>
  );
}

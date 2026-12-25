"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BODY_CLASS, CARD_META_CLASS, CTA_COMPACT_CLASS } from "@/storefront/typography";

export function CloudOpsCostRefreshButton() {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function refresh() {
    setLoading(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/cloudops/pricing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "refresh-cost" }),
      });
      const body = (await response.json()) as { error?: string; note?: string };
      setMessage(response.ok ? body.note || "Đã ghi lại giá vốn." : body.error || "Không ghi được giá vốn.");
      router.refresh();
    } catch {
      setMessage("Không ghi được giá vốn.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-1">
      <button
        type="button"
        disabled={loading}
        onClick={() => void refresh()}
        className={`rounded-xl border border-border bg-white px-3 py-2 text-navy disabled:opacity-50 ${CTA_COMPACT_CLASS}`}
      >
        {loading ? "Đang ghi giá vốn…" : "Ghi lại giá vốn"}
      </button>
      {message ? <p className="text-sm text-muted">{message}</p> : null}
    </div>
  );
}

export function CloudOpsMappingForm({
  sku,
  planCode,
  datacenter,
  durationMonths,
  osImages,
}: {
  sku: string;
  planCode: string;
  datacenter: string;
  durationMonths: number;
  osImages: string[];
}) {
  const router = useRouter();
  const [message, setMessage] = useState("");

  async function save(formData: FormData) {
    setMessage("");
    const response = await fetch("/api/admin/cloudops/pricing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "mapping",
        sku,
        planCode: String(formData.get("planCode") ?? ""),
        datacenter: String(formData.get("datacenter") ?? ""),
        durationMonths: Number(formData.get("durationMonths") ?? durationMonths),
        osImages: String(formData.get("osImages") ?? "")
          .split("\n")
          .map((item) => item.trim())
          .filter(Boolean),
      }),
    });
    const body = (await response.json()) as { error?: string };
    setMessage(response.ok ? "Đã lưu mapping. Giá bán không đổi." : body.error || "Không lưu được mapping.");
    if (response.ok) router.refresh();
  }

  return (
    <form action={save} className="space-y-2 rounded-xl border border-border bg-card px-4 py-3">
      <p className={BODY_CLASS}>{sku}</p>
      <label className={CARD_META_CLASS}>
        Plan provider
        <input name="planCode" defaultValue={planCode} className={`mt-1 block w-full rounded-xl border border-border px-3 py-2 ${BODY_CLASS}`} />
      </label>
      <label className={CARD_META_CLASS}>
        Region
        <input name="datacenter" defaultValue={datacenter} className={`mt-1 block w-full rounded-xl border border-border px-3 py-2 ${BODY_CLASS}`} />
      </label>
      <label className={CARD_META_CLASS}>
        Kỳ hạn tháng
        <input name="durationMonths" type="number" defaultValue={durationMonths} className={`mt-1 block w-full rounded-xl border border-border px-3 py-2 ${BODY_CLASS}`} />
      </label>
      <label className={CARD_META_CLASS}>
        Hệ điều hành, mỗi dòng một tên
        <textarea name="osImages" defaultValue={osImages.join("\n")} rows={4} className={`mt-1 block w-full rounded-xl border border-border px-3 py-2 ${BODY_CLASS}`} />
      </label>
      <button type="submit" className={`rounded-xl border border-border px-3 py-2 ${CTA_COMPACT_CLASS}`}>
        Lưu mapping
      </button>
      {message ? <p className="text-sm text-muted">{message}</p> : null}
    </form>
  );
}

export function CloudOpsBackupFeeForm({ sku }: { sku: string }) {
  const router = useRouter();
  const [message, setMessage] = useState("");

  async function save(formData: FormData) {
    const confirmed = window.confirm("Ghi phí Backup Standard đã xác minh cho SKU này? Giá bán không đổi.");
    if (!confirmed) return;
    setMessage("");
    const response = await fetch("/api/admin/cloudops/pricing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "backup",
        sku,
        amountCents: Number(formData.get("amountCents") ?? ""),
        currency: String(formData.get("currency") ?? "USD"),
        source: String(formData.get("source") ?? ""),
        note: String(formData.get("note") ?? ""),
        confirm: true,
      }),
    });
    const body = (await response.json()) as { error?: string };
    setMessage(response.ok ? "Đã ghi phí backup." : body.error || "Không ghi được phí backup.");
    if (response.ok) router.refresh();
  }

  return (
    <form action={save} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="sku" value={sku} />
      <label className={CARD_META_CLASS}>
        Phí cent
        <input name="amountCents" type="number" min={0} required className={`mt-1 block rounded-xl border border-border px-3 py-2 ${BODY_CLASS}`} />
      </label>
      <label className={CARD_META_CLASS}>
        Tiền tệ
        <input name="currency" defaultValue="USD" className={`mt-1 block w-20 rounded-xl border border-border px-3 py-2 ${BODY_CLASS}`} />
      </label>
      <label className={CARD_META_CLASS}>
        Nguồn
        <input name="source" required placeholder="Hóa đơn hoặc báo giá đã xác minh" className={`mt-1 block rounded-xl border border-border px-3 py-2 ${BODY_CLASS}`} />
      </label>
      <button type="submit" className={`rounded-xl border border-border px-3 py-2 ${CTA_COMPACT_CLASS}`}>
        Ghi phí {sku}
      </button>
      {message ? <p className="text-sm text-muted">{message}</p> : null}
    </form>
  );
}

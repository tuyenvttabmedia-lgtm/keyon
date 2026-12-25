"use client";

import { useState } from "react";
import { Copy } from "lucide-react";
import { CARD_META_CLASS, FIELD_VALUE_CLASS } from "@/storefront/typography";

export function CopyValue({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const canCopy = Boolean(value) && value !== "Đang cấp";

  async function copy() {
    if (!canCopy) return;
    await navigator.clipboard.writeText(value);
    setCopied(true);
  }

  return (
    <div className="flex items-center gap-2">
      <span className={FIELD_VALUE_CLASS}>{value}</span>
      {canCopy ? (
        <button type="button" onClick={() => void copy()} aria-label={`Sao chép ${label}`}>
          <Copy className="h-3.5 w-3.5 text-muted" aria-hidden />
        </button>
      ) : null}
      {copied ? <span className={CARD_META_CLASS}>Đã sao chép</span> : null}
    </div>
  );
}

import Link from "next/link";
import {
  CARD_TITLE_CLASS,
  LINK_ACCENT_CLASS,
  SECTION_LEAD_CLASS,
} from "@/storefront/typography";

export function DeliveryHandoff({
  customerNote,
  guideTitle,
  guideSteps,
  guideHref,
}: {
  customerNote?: string | null;
  guideTitle?: string;
  guideSteps?: string[];
  guideHref?: string;
}) {
  const note = customerNote?.trim() ?? "";
  const steps = guideSteps?.filter((step) => step.trim()) ?? [];
  if (!note && steps.length === 0) return null;

  return (
    <div className="space-y-3">
      {note ? (
        <div className="rounded-xl border border-border bg-surface px-3.5 py-3">
          <p className={CARD_TITLE_CLASS}>Lưu ý khi sử dụng</p>
          <p className={`mt-1 whitespace-pre-wrap ${SECTION_LEAD_CLASS}`}>{note}</p>
        </div>
      ) : null}
      {steps.length > 0 ? (
        <div className="rounded-xl border border-border px-3.5 py-3">
          <p className={CARD_TITLE_CLASS}>{guideTitle || "Hướng dẫn sử dụng"}</p>
          <ol className={`mt-2 space-y-1.5 ${SECTION_LEAD_CLASS}`}>
            {steps.map((step, index) => (
              <li key={`${index}-${step.slice(0, 24)}`}>
                {index + 1}. {step}
              </li>
            ))}
          </ol>
          {guideHref ? (
            <Link href={guideHref} className={`mt-2 inline-flex ${LINK_ACCENT_CLASS}`}>
              Xem hướng dẫn chi tiết →
            </Link>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

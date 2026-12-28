import Link from "next/link";
import {
  CLOUDOPS_ADMIN_PAGE_SIZE,
  CLOUDOPS_ADMIN_SECTIONS,
  cloudOpsAdminHref,
  type CloudOpsAdminQuery,
  type CloudOpsAdminSection,
} from "@/server/cloudops/admin-query";
import {
  BODY_CLASS,
  CARD_META_CLASS,
  CTA_COMPACT_CLASS,
} from "@/storefront/typography";

export function CloudOpsSectionNav({ section }: { section: CloudOpsAdminSection }) {
  return (
    <nav className="flex flex-wrap gap-2">
      {CLOUDOPS_ADMIN_SECTIONS.map(([id, label]) => (
        <Link
          key={id}
          href={cloudOpsAdminHref(id)}
          className={`rounded-xl border px-3 py-2 ${CARD_META_CLASS} ${
            section === id ? "border-navy text-navy" : "border-border"
          }`}
        >
          {label}
        </Link>
      ))}
      <Link href="/admin/cloudops/cloudnest" className={`rounded-xl border border-border px-3 py-2 ${CARD_META_CLASS}`}>
        CloudNest
      </Link>
    </nav>
  );
}

export function CloudOpsEmpty({ text }: { text: string }) {
  return <p className={`rounded-xl border border-border bg-card px-4 py-6 ${BODY_CLASS}`}>{text}</p>;
}

export function CloudOpsError({ text }: { text: string }) {
  return <p className={`rounded-xl border border-border bg-card px-4 py-6 ${BODY_CLASS}`}>{text}</p>;
}

export function CloudOpsFilterForm({
  query,
  statusOptions,
  typeOptions,
}: {
  query: CloudOpsAdminQuery;
  statusOptions?: Array<[string, string]>;
  typeOptions?: Array<[string, string]>;
}) {
  return (
    <form className="flex flex-wrap items-end gap-2" action="/admin/cloudops">
      <input type="hidden" name="section" value={query.section} />
      <label className={CARD_META_CLASS}>
        Tìm
        <input
          name="q"
          defaultValue={query.q}
          placeholder="Đơn, khách, máy hoặc IP"
          className={`mt-1 block rounded-xl border border-border px-3 py-2 ${BODY_CLASS}`}
        />
      </label>
      {statusOptions ? (
        <label className={CARD_META_CLASS}>
          Trạng thái
          <select
            name="status"
            defaultValue={query.status}
            className={`mt-1 block rounded-xl border border-border bg-card px-3 py-2 ${BODY_CLASS}`}
          >
            <option value="">Tất cả</option>
            {statusOptions.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <label className={CARD_META_CLASS}>
        Dòng sản phẩm
        <select
          name="family"
          defaultValue={query.family}
          className={`mt-1 block rounded-xl border border-border bg-card px-3 py-2 ${BODY_CLASS}`}
        >
          <option value="">Tất cả</option>
          <option value="VPS">VPS</option>
          <option value="DEDICATED">Dedicated Server</option>
          <option value="PUBLIC_CLOUD">Public Cloud</option>
          <option value="HOSTING">Hosting</option>
        </select>
      </label>
      {typeOptions ? (
        <label className={CARD_META_CLASS}>
          Loại
          <select
            name="type"
            defaultValue={query.type}
            className={`mt-1 block rounded-xl border border-border bg-card px-3 py-2 ${BODY_CLASS}`}
          >
            <option value="">Tất cả</option>
            {typeOptions.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <button type="submit" className={`rounded-xl border border-border px-3 py-2 ${CTA_COMPACT_CLASS}`}>
        Lọc
      </button>
    </form>
  );
}

export function CloudOpsPager({ query, total }: { query: CloudOpsAdminQuery; total: number }) {
  const pageCount = Math.max(1, Math.ceil(total / CLOUDOPS_ADMIN_PAGE_SIZE));
  if (total === 0) return null;
  const from = (query.page - 1) * CLOUDOPS_ADMIN_PAGE_SIZE + 1;
  const to = Math.min(query.page * CLOUDOPS_ADMIN_PAGE_SIZE, total);
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className={CARD_META_CLASS}>
        {from}–{to} / {total}
      </p>
      <div className="flex gap-2">
        {query.page > 1 ? (
          <Link
            href={cloudOpsAdminHref(query.section, { ...query, page: query.page - 1 })}
            className={`rounded-xl border border-border px-3 py-2 ${CARD_META_CLASS}`}
          >
            Trước
          </Link>
        ) : null}
        <span className={CARD_META_CLASS}>
          Trang {query.page}/{pageCount}
        </span>
        {query.page < pageCount ? (
          <Link
            href={cloudOpsAdminHref(query.section, { ...query, page: query.page + 1 })}
            className={`rounded-xl border border-border px-3 py-2 ${CARD_META_CLASS}`}
          >
            Sau
          </Link>
        ) : null}
      </div>
    </div>
  );
}

export function moneyVnd(value: number) {
  return `${value.toLocaleString("vi-VN")} đ`;
}

export function formatWhen(value: Date | null | undefined) {
  return value ? value.toLocaleString("vi-VN") : "—";
}

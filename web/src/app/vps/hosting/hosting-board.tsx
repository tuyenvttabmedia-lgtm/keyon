"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Database,
  HardDrive,
  LayoutGrid,
  List,
  Mail,
  Plus,
  Search,
  Server,
} from "lucide-react";
import {
  CARD_META_CLASS,
  CARD_TITLE_CLASS,
  CTA_COMPACT_CLASS,
  CTA_LABEL_CLASS,
  EMPTY_BODY_CLASS,
  EMPTY_TITLE_CLASS,
  INPUT_TEXT_CLASS,
  LINK_ACCENT_CLASS,
  SECTION_LEAD_CLASS,
  SECTION_TITLE_CLASS,
  STAT_VALUE_CLASS,
  TAB_ACTIVE_CLASS,
  TAB_CLASS,
  TABLE_HEADER_CLASS,
} from "@/storefront/typography";
import { CARD_PORTAL, CTA_PRIMARY_EFFECT, ELEVATION_NONE } from "@/storefront/effects";

type HostingRow = {
  id: string;
  name: string;
  code: string;
  plan: string;
  sku: string;
  domain: string;
  status: "paid" | "pending";
  statusLabel: string;
  expiresLabel: string;
  orderId: string;
  paid: boolean;
  serviceId?: string | null;
};

const PAGE_SIZES = [10, 20] as const;

export function HostingBoard({
  services,
  storefront,
  initialQuery,
  initialView = "all",
  catalogOpen,
  listCapped,
  totals,
}: {
  services: HostingRow[];
  storefront: string;
  initialQuery: string;
  initialView?: "all" | "paid" | "pending";
  catalogOpen: boolean;
  listCapped?: boolean;
  totals?: { all: number; paid: number; pending: number };
}) {
  const [query, setQuery] = useState(initialQuery);
  const [tab, setTab] = useState<"all" | "paid" | "pending">(initialView);
  const [plan, setPlan] = useState("all");
  const [status, setStatus] = useState("all");
  const [view, setView] = useState<"list" | "grid">("list");
  const [pageSize, setPageSize] = useState<(typeof PAGE_SIZES)[number]>(10);
  const [page, setPage] = useState(1);

  const plans = useMemo(() => [...new Set(services.map((row) => row.plan).filter(Boolean))], [services]);
  const counts = {
    all: totals?.all ?? services.length,
    paid: totals?.paid ?? services.filter((row) => row.status === "paid").length,
    pending: totals?.pending ?? services.filter((row) => row.status === "pending").length,
  };

  const filtered = services.filter((service) => {
    if (tab !== "all" && service.status !== tab) return false;
    if (status !== "all" && service.status !== status) return false;
    if (plan !== "all" && service.plan !== plan) return false;
    return [service.name, service.code, service.plan, service.sku, service.domain].join(" ").toLowerCase().includes(query.trim().toLowerCase());
  });

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const start = (safePage - 1) * pageSize;
  const visible = filtered.slice(start, start + pageSize);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-white text-accent ring-1 ring-border">
            <HardDrive className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <h1 className={SECTION_TITLE_CLASS}>Hosting</h1>
            <p className={`mt-1 ${SECTION_LEAD_CLASS}`}>Danh sách dịch vụ Hosting thuộc tài khoản của bạn.</p>
            {initialView === "paid" || initialView === "pending" ? (
              <p className={`mt-2 ${CARD_META_CLASS}`}>
                {initialView === "paid" ? "Đang xem Hosting đã thanh toán." : "Đang xem Hosting chờ thanh toán."}{" "}
                <Link href="/hosting" className={LINK_ACCENT_CLASS}>
                  Xem tất cả Hosting
                </Link>
              </p>
            ) : null}
          </div>
        </div>
        <Link
          href="/hosting/new"
          className={`inline-flex h-11 items-center rounded-xl bg-accent px-4 text-white ${CTA_LABEL_CLASS} ${CTA_PRIMARY_EFFECT}`}
        >
          Đăng ký Hosting mới
        </Link>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi href="/hosting" icon={Server} tone="bg-sky-50 text-sky-700" label="Tổng số Hosting" value={String(counts.all)} />
        <Kpi href="/hosting?view=paid" icon={CheckCircle2} tone="bg-emerald-50 text-emerald-700" label="Đã thanh toán" value={String(counts.paid)} />
        <Kpi icon={Database} tone="bg-violet-50 text-violet-700" label="Tài nguyên Hosting" value="Gửi yêu cầu" href="/hosting/websites#hosting-request" />
        <Kpi href="/hosting?view=pending" icon={CalendarClock} tone="bg-amber-50 text-amber-700" label="Chờ thanh toán" value={String(counts.pending)} />
      </div>

      <section className={CARD_PORTAL}>
        <div className="flex flex-wrap gap-4 border-b border-border pb-3">
          {(
            [
              ["all", "Tất cả Hosting"],
              ["paid", "Đã thanh toán"],
              ["pending", "Chờ thanh toán"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTab(id);
                setPage(1);
              }}
              className={`${tab === id ? `${TAB_ACTIVE_CLASS} border-b-2 border-accent` : TAB_CLASS} pb-2`}
            >
              {label} ({counts[id]})
            </button>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <label className="relative min-w-[14rem] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
            <input
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(1);
              }}
              placeholder="Tìm theo tên miền, tên gói, mã gói hoặc mã đơn..."
              className={`h-10 w-full rounded-xl border border-border bg-navy-soft pl-9 pr-3 ${INPUT_TEXT_CLASS}`}
            />
          </label>
          <select
            value={plan}
            onChange={(event) => {
              setPlan(event.target.value);
              setPage(1);
            }}
            className={`h-10 rounded-xl border border-border bg-white px-3 ${INPUT_TEXT_CLASS}`}
            aria-label="Lọc gói hosting"
          >
            <option value="all">Tất cả gói</option>
            {plans.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
          <select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
            className={`h-10 rounded-xl border border-border bg-white px-3 ${INPUT_TEXT_CLASS}`}
            aria-label="Lọc trạng thái hosting"
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="paid">Đã thanh toán</option>
            <option value="pending">Chờ thanh toán</option>
          </select>
          <div className="ml-auto flex gap-1">
            <button
              type="button"
              aria-label="Xem dạng danh sách"
              onClick={() => setView("list")}
              className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${view === "list" ? "bg-accent text-white" : "border border-border text-navy"}`}
            >
              <List className="h-4 w-4" aria-hidden />
            </button>
            <button
              type="button"
              aria-label="Xem dạng lưới"
              onClick={() => setView("grid")}
              className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${view === "grid" ? "bg-accent text-white" : "border border-border text-navy"}`}
            >
              <LayoutGrid className="h-4 w-4" aria-hidden />
            </button>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="mt-8">
            <p className={EMPTY_TITLE_CLASS}>{(totals?.all ?? services.length) === 0 ? "Chưa có dịch vụ hosting" : "Không có dịch vụ khớp bộ lọc"}</p>
            <p className={`mt-2 ${EMPTY_BODY_CLASS}`}>
              {(totals?.all ?? services.length) === 0
                ? "Hosting sẽ hiện ở đây sau khi đơn được ghi nhận trên tài khoản."
                : "Thử đổi từ khóa, gói hoặc trạng thái."}
            </p>
            {(totals?.all ?? services.length) === 0 ? (
              <div className="mt-4 flex flex-wrap gap-4">
                <Link href="/hosting/new" className={LINK_ACCENT_CLASS}>
                  Tạo Hosting mới
                </Link>
                <Link href="/support?topic=hosting" className={LINK_ACCENT_CLASS}>
                  Hỗ trợ kỹ thuật
                </Link>
              </div>
            ) : null}
          </div>
        ) : view === "list" ? (
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full text-left">
              <thead>
                <tr className="border-b border-border">
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Dịch vụ Hosting</th>
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Gói dịch vụ</th>
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Tên miền</th>
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Tài nguyên</th>
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Trạng thái</th>
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Hết hạn</th>
                  <th className={`py-2 ${TABLE_HEADER_CLASS}`}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((service) => (
                  <tr key={service.id} className="border-b border-border/70">
                    <td className="py-3 pr-3">
                      <p className={CARD_TITLE_CLASS}>{service.name}</p>
                      <p className={CARD_META_CLASS}>{service.code}</p>
                      <p className={CARD_META_CLASS}>Mã gói {service.sku}</p>
                    </td>
                    <td className={`py-3 pr-3 ${CARD_META_CLASS}`}>{service.plan}</td>
                    <td className={`py-3 pr-3 ${CARD_META_CLASS}`}>
                      <Link href={service.serviceId ? `/${service.serviceId}` : service.paid ? `/hosting/websites?order=${encodeURIComponent(service.orderId)}#hosting-request` : "/hosting/websites"} className={LINK_ACCENT_CLASS}>
                        {service.domain}
                      </Link>
                    </td>
                    <td className={`py-3 pr-3 ${CARD_META_CLASS}`}>
                      <Link href={service.paid ? `/hosting/websites?order=${encodeURIComponent(service.orderId)}#hosting-request` : "/hosting/websites"} className={LINK_ACCENT_CLASS}>
                        Gửi yêu cầu tại Website của tôi
                      </Link>
                    </td>
                    <td className={`py-3 pr-3 ${CARD_META_CLASS}`}>{service.statusLabel}</td>
                    <td className={`py-3 pr-3 ${CARD_META_CLASS}`}>{service.expiresLabel}</td>
                    <td className="py-3">
                      <div className="flex flex-wrap gap-3">
                        {service.serviceId ? (
                          <Link href={`/${service.serviceId}`} className={LINK_ACCENT_CLASS}>
                            Quản lý
                          </Link>
                        ) : null}
                        <a
                          href={service.paid ? `${storefront}/account/orders/${service.orderId}` : `${storefront}/checkout/${service.orderId}`}
                          className={LINK_ACCENT_CLASS}
                        >
                          {service.paid ? "Xem đơn" : "Thanh toán"}
                        </a>
                        {service.paid ? (
                          <Link href={`/hosting/websites?order=${encodeURIComponent(service.orderId)}#hosting-request`} className={LINK_ACCENT_CLASS}>
                            Yêu cầu Hosting
                          </Link>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {visible.map((service) => (
              <article key={service.id} className={`rounded-2xl border border-border p-4 ${ELEVATION_NONE}`}>
                <p className={CARD_TITLE_CLASS}>{service.name}</p>
                <p className={CARD_META_CLASS}>{service.plan}</p>
                <p className={CARD_META_CLASS}>Mã gói {service.sku}</p>
                <p className={CARD_META_CLASS}>{service.code}</p>
                <p className={CARD_META_CLASS}>
                  <Link href={service.serviceId ? `/${service.serviceId}` : service.paid ? `/hosting/websites?order=${encodeURIComponent(service.orderId)}#hosting-request` : "/hosting/websites"} className={LINK_ACCENT_CLASS}>
                    {service.domain}
                  </Link>
                </p>
                <p className={CARD_META_CLASS}>{service.expiresLabel}</p>
                <p className={CARD_META_CLASS}>{service.statusLabel}</p>
                <div className="mt-3 flex flex-wrap gap-3">
                  {service.serviceId ? (
                    <Link href={`/${service.serviceId}`} className={LINK_ACCENT_CLASS}>
                      Quản lý
                    </Link>
                  ) : null}
                  <a
                    href={service.paid ? `${storefront}/account/orders/${service.orderId}` : `${storefront}/checkout/${service.orderId}`}
                    className={LINK_ACCENT_CLASS}
                  >
                    {service.paid ? "Xem đơn" : "Thanh toán"}
                  </a>
                  {service.paid ? (
                    <Link href={`/hosting/websites?order=${encodeURIComponent(service.orderId)}#hosting-request`} className={LINK_ACCENT_CLASS}>
                      Yêu cầu Hosting
                    </Link>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <p className={CARD_META_CLASS}>
            {filtered.length === 0
              ? "Hiển thị 0 trên 0 dịch vụ"
              : `Hiển thị ${start + 1} – ${Math.min(start + pageSize, filtered.length)} trên ${filtered.length} dịch vụ`}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((value) => Math.max(1, value - 1))}
              className={`h-9 rounded-xl border border-border px-3 ${CTA_COMPACT_CLASS}`}
            >
              Trước
            </button>
            <span className={TAB_ACTIVE_CLASS}>{safePage}</span>
            <button
              type="button"
              disabled={safePage >= pageCount}
              onClick={() => setPage((value) => Math.min(pageCount, value + 1))}
              className={`h-9 rounded-xl border border-border px-3 ${CTA_COMPACT_CLASS}`}
            >
              Sau
            </button>
            <select
              value={pageSize}
              onChange={(event) => {
                setPageSize(Number(event.target.value) as (typeof PAGE_SIZES)[number]);
                setPage(1);
              }}
              className={`h-9 rounded-xl border border-border px-2 ${INPUT_TEXT_CLASS}`}
              aria-label="Số dịch vụ mỗi trang"
            >
              {PAGE_SIZES.map((size) => (
                <option key={size} value={size}>
                  {size} / trang
                </option>
              ))}
            </select>
          </div>
          {listCapped ? <p className={`mt-3 ${CARD_META_CLASS}`}>Đang hiện các đơn Hosting mới nhất.</p> : null}
        </div>
      </section>

      <div className="grid gap-4 xl:grid-cols-3">
        <section className={CARD_PORTAL}>
          <h2 className={CARD_TITLE_CLASS}>Thao tác nhanh</h2>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Quick href="/hosting/new" icon={Plus} label="Tạo Hosting mới" />
            <Quick href="/hosting/websites" icon={HardDrive} label="Website đã ghi nhận" />
            <Quick href="/domains" icon={Database} label="Tên miền" />
            <Quick href={`${storefront}/services/microsoft-365-email-deployment`} icon={Mail} label="Email doanh nghiệp" external />
          </div>
        </section>
        <section className={CARD_PORTAL}>
          <h2 className={CARD_TITLE_CLASS}>Hướng dẫn và tiện ích</h2>
          <ul className="mt-4 space-y-3">
            <Guide href={`${storefront}/kien-thuc/huong-dan`} title="Hướng dẫn sử dụng KEYON" body="Cách xem dịch vụ và tài khoản sau khi đăng nhập." />
            <Guide href="/hosting/websites" title="Website và tài nguyên Hosting" body="Gửi tên miền, cơ sở dữ liệu hoặc hộp thư sau khi đơn Hosting đã thanh toán." />
            <Guide href={`${storefront}/services/microsoft-365-email-deployment`} title="Email doanh nghiệp" body="Triển khai hộp thư theo tên miền khi cần dùng email công ty." />
          </ul>
        </section>
        <section className={`${CARD_PORTAL} bg-accent text-white`}>
          <h2 className={`${CARD_TITLE_CLASS} !text-white`}>Cần thêm Hosting?</h2>
          <p className={`mt-2 ${SECTION_LEAD_CLASS} !text-white/85`}>
            {catalogOpen
              ? "Chọn gói Hosting đang bán và hoàn tất đặt hàng trên KEYON."
              : "Gói Hosting chưa có trong danh mục bán. KEYON hỗ trợ xác nhận nhu cầu trước khi mở dịch vụ."}
          </p>
          {catalogOpen ? (
            <Link href="/hosting/new" className={`mt-4 inline-flex h-10 items-center rounded-xl bg-white px-3 text-navy ${CTA_COMPACT_CLASS}`}>
              Tạo Hosting mới
            </Link>
          ) : (
            <Link
              href="/support?topic=hosting"
              className={`mt-4 inline-flex h-10 items-center rounded-xl bg-white px-3 text-navy ${CTA_COMPACT_CLASS}`}
            >
              Liên hệ hỗ trợ
            </Link>
          )}
        </section>
      </div>
    </div>
  );
}

function Kpi({
  icon: Icon,
  tone,
  label,
  value,
  href,
}: {
  icon: typeof Server;
  tone: string;
  label: string;
  value: string;
  href?: string;
}) {
  const body = (
    <div className="flex items-center gap-3">
      <span className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${tone}`}>
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <div>
        <p className={CARD_META_CLASS}>{label}</p>
        <p className={`mt-1 ${/^\d/.test(value) ? STAT_VALUE_CLASS : CARD_TITLE_CLASS}`}>{value}</p>
      </div>
    </div>
  );
  if (href) {
    return (
      <Link href={href} className={`${CARD_PORTAL} block`}>
        {body}
      </Link>
    );
  }
  return <section className={CARD_PORTAL}>{body}</section>;
}

function Quick({
  href,
  icon: Icon,
  label,
  external,
}: {
  href: string;
  icon: typeof Plus;
  label: string;
  external?: boolean;
}) {
  const className = `flex flex-col items-center gap-2 rounded-xl border border-border px-3 py-3 text-center ${CARD_META_CLASS} ${ELEVATION_NONE}`;
  const content = (
    <>
      <Icon className="h-5 w-5 text-accent" aria-hidden />
      {label}
    </>
  );
  if (external) {
    return (
      <a href={href} className={className}>
        {content}
      </a>
    );
  }
  return (
    <Link href={href} className={className}>
      {content}
    </Link>
  );
}

function Guide({ href, title, body }: { href: string; title: string; body: string }) {
  return (
    <li>
      {href.startsWith("http") ? (
        <a href={href} className="flex items-start gap-3">
          <BookOpen className="mt-0.5 h-4 w-4 text-accent" aria-hidden />
          <span>
            <span className={CARD_TITLE_CLASS}>{title}</span>
            <span className={`mt-1 block ${CARD_META_CLASS}`}>{body}</span>
          </span>
        </a>
      ) : (
        <Link href={href} className="flex items-start gap-3">
          <BookOpen className="mt-0.5 h-4 w-4 text-accent" aria-hidden />
          <span>
            <span className={CARD_TITLE_CLASS}>{title}</span>
            <span className={`mt-1 block ${CARD_META_CLASS}`}>{body}</span>
          </span>
        </Link>
      )}
    </li>
  );
}

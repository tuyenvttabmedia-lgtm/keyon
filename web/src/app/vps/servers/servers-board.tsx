"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { redirectPortalLoginIfUnauthorized } from "@/lib/portal-session-client";
import {
  CalendarClock,
  Copy,
  LayoutGrid,
  List,
  Monitor,
  Pause,
  Play,
  Search,
  Server,
} from "lucide-react";
import type { PortalMachineRow } from "@/server/cloudops/portal-dashboard";
import {
  BADGE_CLASS,
  BODY_CLASS,
  CARD_META_CLASS,
  CARD_TITLE_CLASS,
  CTA_COMPACT_CLASS,
  CTA_LABEL_CLASS,
  EMPTY_BODY_CLASS,
  EMPTY_TITLE_CLASS,
  FORM_ERROR_CLASS,
  INPUT_TEXT_CLASS,
  LINK_ACCENT_CLASS,
  SECTION_LEAD_CLASS,
  SECTION_TITLE_CLASS,
  STAT_VALUE_CLASS,
  TAB_ACTIVE_CLASS,
  TAB_CLASS,
  TABLE_CELL_CLASS,
  TABLE_HEADER_CLASS,
} from "@/storefront/typography";
import { CARD_PORTAL, CTA_PRIMARY_EFFECT, ELEVATION_NONE, HOVER_OUTLINE_FILL, OPACITY_DISABLED } from "@/storefront/effects";

const PAGE_SIZES = [10, 20] as const;
const PROCESSING = new Set(["stopping", "rebooting", "installing", "backuping"]);

type TabId = "all" | "running" | "stopped" | "processing" | "cancelled";

function tabOf(machine: PortalMachineRow): TabId | "other" {
  if (machine.serviceStatus === "CANCELLED") return "cancelled";
  if (machine.providerState && PROCESSING.has(machine.providerState)) return "processing";
  if (machine.providerState === "running") return "running";
  if (machine.providerState === "stopped") return "stopped";
  return "other";
}

function stateTone(label: string) {
  if (label === "Đang chạy") return "bg-emerald-50 text-emerald-700";
  if (label === "Đã dừng" || label === "Đã tắt") return "bg-amber-50 text-amber-700";
  if (label === "Đã hủy") return "bg-slate-100 text-slate-600";
  return "bg-sky-50 text-sky-700";
}

export function ServersBoard({
  machines,
  pendingOrders = [],
  storefront,
  initialQuery,
  initialView = "all",
  listCapped = false,
  pendingCapped = false,
  totals,
}: {
  machines: PortalMachineRow[];
  pendingOrders?: { id: string; code: string; statusLabel: string; paid: boolean; plan?: string; sku?: string }[];
  storefront: string;
  initialQuery: string;
  initialView?: "all" | "active" | "expiring" | "expired";
  listCapped?: boolean;
  pendingCapped?: boolean;
  totals?: { all: number; active: number; expiring: number; expired: number; running: number; stopped: number };
}) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);
  const [tab, setTab] = useState<TabId>("all");
  const [os, setOs] = useState("all");
  const [config, setConfig] = useState("all");
  const [status, setStatus] = useState("all");
  const [view, setView] = useState<"list" | "grid">("list");
  const [pageSize, setPageSize] = useState<(typeof PAGE_SIZES)[number]>(10);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string[]>([]);
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");

  const scoped = machines.filter((machine) => {
    if (initialView === "active" && !machine.active) return false;
    if (initialView === "expiring" && !(machine.active && machine.daysLeft <= 7)) return false;
    if (initialView === "expired" && machine.active && machine.daysLeft >= 0) return false;
    return true;
  });
  const osOptions = useMemo(() => [...new Set(scoped.map((row) => row.osImage).filter(Boolean))], [scoped]);
  const configOptions = useMemo(() => [...new Set(scoped.map((row) => row.spec).filter(Boolean))], [scoped]);

  const counts = {
    all: scoped.length,
    running: scoped.filter((row) => tabOf(row) === "running").length,
    stopped: scoped.filter((row) => tabOf(row) === "stopped").length,
    processing: scoped.filter((row) => tabOf(row) === "processing").length,
    cancelled: scoped.filter((row) => tabOf(row) === "cancelled").length,
  };

  const filtered = scoped.filter((machine) => {
    const bucket = tabOf(machine);
    if (tab !== "all" && bucket !== tab) return false;
    if (status !== "all" && bucket !== status) return false;
    if (os !== "all" && machine.osImage !== os) return false;
    if (config !== "all" && machine.spec !== config) return false;
    const haystack = [machine.name, machine.ipv4, machine.sku, machine.plan, machine.orderCode, machine.osImage, machine.spec]
      .join(" ")
      .toLowerCase();
    return haystack.includes(query.trim().toLowerCase());
  });

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const start = (safePage - 1) * pageSize;
  const visible = filtered.slice(start, start + pageSize);
  const selectedRows = machines.filter((row) => selected.includes(row.id));

  function toggle(id: string) {
    setSelected((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  function toggleVisible() {
    const ids = visible.map((row) => row.id);
    const allOn = ids.length > 0 && ids.every((id) => selected.includes(id));
    setSelected((current) => (allOn ? current.filter((id) => !ids.includes(id)) : [...new Set([...current, ...ids])]));
  }

  async function copyIp(ip: string) {
    if (!ip || ip === "Đang cấp") return;
    await navigator.clipboard.writeText(ip);
    setCopied(ip);
  }

  function bulkAllowed(action: "start" | "stop" | "reboot", machine: PortalMachineRow) {
    if (!machine.active) return false;
    if (machine.providerState && PROCESSING.has(machine.providerState)) return false;
    if (!machine.providerState) return true;
    if (action === "start") return machine.providerState === "stopped";
    return machine.providerState === "running";
  }

  async function runBulk(action: "start" | "stop" | "reboot") {
    if (selectedRows.length === 0) return;
    const label = action === "start" ? "khởi động" : action === "stop" ? "tắt" : "khởi động lại";
    const targets = selectedRows.filter((machine) => bulkAllowed(action, machine));
    if (targets.length === 0) {
      setError(
        action === "start"
          ? "Chỉ khởi động được máy đang dừng và còn hạn."
          : "Chỉ tắt hoặc khởi động lại được máy đang chạy và còn hạn.",
      );
      return;
    }
    if (!window.confirm(`Xác nhận ${label} ${targets.length} máy phù hợp trong số máy đã chọn?`)) return;
    setPending(action);
    setError("");
    try {
      for (const machine of targets) {
        const response = await fetch(`/api/vps/services/${machine.id}/power`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Idempotency-Key": `${action}-${machine.id}-${crypto.randomUUID()}`,
          },
          body: JSON.stringify({ action }),
        });
        const body = (await response.json()) as { error?: string };
        if (redirectPortalLoginIfUnauthorized(response.status)) return;
        if (!response.ok) {
          setError(body.error || `Chưa ${label} được ${machine.name}`);
          return;
        }
      }
      setSelected([]);
      router.refresh();
    } catch {
      setError("Chưa thực hiện được thao tác trên máy đã chọn");
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-white text-accent ring-1 ring-border">
            <Server className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <h1 className={SECTION_TITLE_CLASS}>Máy chủ VPS</h1>
            <p className={`mt-1 ${SECTION_LEAD_CLASS}`}>Theo dõi máy chủ VPS đã ghi nhận, hạn dùng và thao tác trên từng máy.</p>
            {initialView === "active" || initialView === "expiring" || initialView === "expired" ? (
              <p className={`mt-2 ${CARD_META_CLASS}`}>
                {initialView === "active"
                  ? "Đang xem VPS còn hạn."
                  : initialView === "expiring"
                    ? "Đang xem VPS sắp hết hạn trong 7 ngày."
                    : "Đang xem VPS đã hết hạn hoặc không còn hạn dùng."}{" "}
                <Link href="/servers" className={LINK_ACCENT_CLASS}>
                  Xem tất cả VPS
                </Link>
              </p>
            ) : null}
          </div>
        </div>
        <Link
          href="/buy"
          className={`inline-flex h-11 items-center rounded-xl bg-accent px-4 text-white ${CTA_LABEL_CLASS} ${CTA_PRIMARY_EFFECT}`}
        >
          Đăng ký VPS mới
        </Link>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi
          href={initialView === "all" ? "/servers" : `/servers?view=${initialView}`}
          icon={Server}
          tone="bg-sky-50 text-sky-700"
          label={
            initialView === "active"
              ? "VPS còn hạn"
              : initialView === "expiring"
                ? "VPS sắp hết hạn"
                : initialView === "expired"
                  ? "VPS hết hạn"
                  : "Tổng số VPS"
          }
          value={
            initialView === "active"
              ? (totals?.active ?? counts.all)
              : initialView === "expiring"
                ? (totals?.expiring ?? counts.all)
                : initialView === "expired"
                  ? (totals?.expired ?? counts.all)
                  : (totals?.all ?? counts.all)
          }
        />
        <Kpi href="/servers" icon={Play} tone="bg-emerald-50 text-emerald-700" label="Đang chạy" value={initialView === "all" ? (totals?.running ?? counts.running) : counts.running} />
        <Kpi href="/servers" icon={Pause} tone="bg-amber-50 text-amber-700" label="Đã dừng" value={initialView === "all" ? (totals?.stopped ?? counts.stopped) : counts.stopped} />
        <Kpi
          href="/servers?view=expiring"
          icon={CalendarClock}
          tone="bg-violet-50 text-violet-700"
          label="Sắp hết hạn (≤ 7 ngày)"
          value={initialView === "all" ? (totals?.expiring ?? scoped.filter((row) => row.active && row.daysLeft <= 7).length) : scoped.filter((row) => row.active && row.daysLeft <= 7).length}
        />
      </div>

      {pendingOrders.length > 0 ? (
        <section className={CARD_PORTAL}>
          <h2 className={CARD_TITLE_CLASS}>Đơn VPS đang xử lý</h2>
          <ul className="mt-4 space-y-3">
            {pendingOrders.map((order) => (
              <li key={order.id} className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className={CARD_TITLE_CLASS}>{order.code}</p>
                  <p className={CARD_META_CLASS}>
                    {[order.plan, order.sku ? `Mã gói ${order.sku}` : "", order.statusLabel].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <a
                  href={order.paid ? `${storefront}/account/orders/${order.id}` : `${storefront}/checkout/${order.id}`}
                  className={LINK_ACCENT_CLASS}
                >
                  {order.paid ? "Xem đơn" : "Thanh toán"}
                </a>
              </li>
            ))}
          </ul>
          {pendingCapped ? <p className={`mt-3 ${CARD_META_CLASS}`}>Đang hiện các đơn VPS mới nhất.</p> : null}
        </section>
      ) : null}

      <section className={CARD_PORTAL}>
        <div className="flex flex-wrap gap-4 border-b border-border pb-3">
          {(
            [
              ["all", "Tất cả VPS"],
              ["running", "Đang chạy"],
              ["stopped", "Đã dừng"],
              ["processing", "Đang xử lý"],
              ["cancelled", "Đã hủy"],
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
              placeholder="Tìm theo tên VPS, IP, mã gói hoặc mã đơn..."
              className={`h-10 w-full rounded-xl border border-border bg-navy-soft pl-9 pr-3 ${INPUT_TEXT_CLASS}`}
            />
          </label>
          <select
            value={os}
            onChange={(event) => {
              setOs(event.target.value);
              setPage(1);
            }}
            className={`h-10 rounded-xl border border-border bg-white px-3 ${INPUT_TEXT_CLASS}`}
            aria-label="Lọc hệ điều hành"
          >
            <option value="all">Tất cả hệ điều hành</option>
            {osOptions.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
          <select
            value={config}
            onChange={(event) => {
              setConfig(event.target.value);
              setPage(1);
            }}
            className={`h-10 rounded-xl border border-border bg-white px-3 ${INPUT_TEXT_CLASS}`}
            aria-label="Lọc cấu hình"
          >
            <option value="all">Tất cả cấu hình</option>
            {configOptions.map((item) => (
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
            aria-label="Lọc trạng thái"
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="running">Đang chạy</option>
            <option value="stopped">Đã dừng</option>
            <option value="processing">Đang xử lý</option>
            <option value="cancelled">Đã hủy</option>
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
            <p className={EMPTY_TITLE_CLASS}>
              {machines.length === 0
                ? "Chưa có máy chủ VPS"
                : scoped.length === 0 && initialView === "active"
                  ? "Không có VPS còn hạn"
                  : scoped.length === 0 && initialView === "expiring"
                    ? "Không có VPS sắp hết hạn"
                    : scoped.length === 0 && initialView === "expired"
                      ? "Không có VPS hết hạn"
                      : "Không có máy khớp bộ lọc"}
            </p>
            <p className={`mt-2 ${EMPTY_BODY_CLASS}`}>
              {machines.length === 0
                ? "Máy sẽ hiện ở đây sau khi đơn VPS đã được cấp phát và ghi nhận."
                : scoped.length === 0
                  ? "Chọn Xem tất cả VPS để xem toàn bộ máy đã ghi nhận."
                  : "Thử đổi từ khóa, hệ điều hành, cấu hình hoặc trạng thái."}
            </p>
            {machines.length === 0 ? (
              <div className="mt-4 flex flex-wrap gap-4">
                <Link href="/buy" className={LINK_ACCENT_CLASS}>
                  Đặt mua dịch vụ
                </Link>
                <Link href="/support?topic=vps" className={LINK_ACCENT_CLASS}>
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
                  <th className="py-2 pr-3">
                    <input
                      type="checkbox"
                      checked={visible.length > 0 && visible.every((row) => selected.includes(row.id))}
                      onChange={toggleVisible}
                      aria-label="Chọn các máy đang hiện"
                    />
                  </th>
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Máy chủ VPS</th>
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Cấu hình</th>
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>IP công cộng</th>
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Trạng thái</th>
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Tài nguyên gói</th>
                  <th className={`py-2 pr-3 ${TABLE_HEADER_CLASS}`}>Hết hạn</th>
                  <th className={`py-2 ${TABLE_HEADER_CLASS}`}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((machine) => (
                  <tr key={machine.id} className="border-b border-border/70 align-top">
                    <td className="py-3 pr-3">
                      <input
                        type="checkbox"
                        checked={selected.includes(machine.id)}
                        onChange={() => toggle(machine.id)}
                        aria-label={`Chọn ${machine.name}`}
                      />
                    </td>
                    <td className="py-3 pr-3">
                      <Link href={`/${machine.id}`} className={CARD_TITLE_CLASS}>
                        {machine.name}
                      </Link>
                      <p className={CARD_META_CLASS}>{machine.plan}</p>
                      <p className={CARD_META_CLASS}>Mã gói {machine.sku}</p>
                      <p className={CARD_META_CLASS}>Đơn {machine.orderCode}</p>
                      <p className={CARD_META_CLASS}>{machine.osImage}</p>
                    </td>
                    <td className={`py-3 pr-3 ${CARD_META_CLASS}`}>
                      <p>{machine.cpu || "CPU chưa có trên gói"}</p>
                      <p>{machine.ram || "RAM chưa có trên gói"}</p>
                      <p>{machine.storage || "Ổ cứng chưa có trên gói"}</p>
                    </td>
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-2">
                        <span className={TABLE_CELL_CLASS}>{machine.ipv4}</span>
                        {machine.ipv4 !== "Đang cấp" ? (
                          <button type="button" onClick={() => void copyIp(machine.ipv4)} aria-label={`Sao chép IP ${machine.ipv4}`}>
                            <Copy className="h-3.5 w-3.5 text-muted" aria-hidden />
                          </button>
                        ) : null}
                      </div>
                      {copied === machine.ipv4 ? <p className={CARD_META_CLASS}>Đã sao chép</p> : null}
                    </td>
                    <td className="py-3 pr-3">
                      <span className={`inline-flex rounded-full px-2 py-1 ${stateTone(machine.stateLabel)} ${BADGE_CLASS}`}>
                        {machine.stateLabel}
                      </span>
                      <p className={`mt-1 ${CARD_META_CLASS}`}>{machine.activityLabel}</p>
                    </td>
                    <td className={`py-3 pr-3 ${CARD_META_CLASS}`}>
                      <p>{machine.spec}</p>
                      <p>Đồng bộ {machine.lastSyncedLabel}</p>
                    </td>
                    <td className="py-3 pr-3">
                      <p className={TABLE_CELL_CLASS}>{machine.expiresLabel}</p>
                      <p className={CARD_META_CLASS}>{machine.daysLeft >= 0 ? `Còn ${machine.daysLeft} ngày` : "Đã tới hạn"}</p>
                    </td>
                    <td className="py-3">
                      <div className="flex flex-wrap gap-2">
                        <Link
                          href={`/${machine.id}#console`}
                          className={`inline-flex h-9 items-center gap-1 rounded-xl border border-border px-2 text-navy ${CTA_COMPACT_CLASS}`}
                        >
                          <Monitor className="h-3.5 w-3.5" aria-hidden />
                          Console
                        </Link>
                        <Link href={`/${machine.id}#power`} className={LINK_ACCENT_CLASS}>
                          Điều khiển
                        </Link>
                        {machine.hasSnapshot ? (
                          <Link href={`/${machine.id}#snapshot`} className={LINK_ACCENT_CLASS}>
                            Ảnh chụp
                          </Link>
                        ) : machine.hasBackup ? (
                          <Link href={`/${machine.id}#backup`} className={LINK_ACCENT_CLASS}>
                            Sao lưu
                          </Link>
                        ) : null}
                        <Link href={`/${machine.id}`} className={LINK_ACCENT_CLASS}>
                          Quản lý
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {visible.map((machine) => (
              <article key={machine.id} className={`rounded-2xl border border-border p-4 ${ELEVATION_NONE}`}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <Link href={`/${machine.id}`} className={CARD_TITLE_CLASS}>
                      {machine.name}
                    </Link>
                    <p className={CARD_META_CLASS}>{machine.plan}</p>
                    <p className={CARD_META_CLASS}>Mã gói {machine.sku}</p>
                    <p className={CARD_META_CLASS}>Đơn {machine.orderCode}</p>
                    <p className={CARD_META_CLASS}>{machine.osImage}</p>
                  </div>
                  <span className={`inline-flex rounded-full px-2 py-1 ${stateTone(machine.stateLabel)} ${BADGE_CLASS}`}>
                    {machine.stateLabel}
                  </span>
                </div>
                <p className={`mt-3 ${BODY_CLASS}`}>{machine.spec}</p>
                <p className={CARD_META_CLASS}>{machine.ipv4}</p>
                <p className={CARD_META_CLASS}>{machine.activityLabel}</p>
                <p className={CARD_META_CLASS}>
                  Hết hạn {machine.expiresLabel}
                  {machine.daysLeft >= 0 ? ` · Còn ${machine.daysLeft} ngày` : ""}
                </p>
                <div className="mt-3 flex flex-wrap gap-3">
                  <Link href={`/${machine.id}#console`} className={LINK_ACCENT_CLASS}>
                    Console
                  </Link>
                  <Link href={`/${machine.id}#power`} className={LINK_ACCENT_CLASS}>
                    Điều khiển
                  </Link>
                  {machine.hasSnapshot ? (
                    <Link href={`/${machine.id}#snapshot`} className={LINK_ACCENT_CLASS}>
                      Ảnh chụp
                    </Link>
                  ) : null}
                  {machine.hasBackup ? (
                    <Link href={`/${machine.id}#backup`} className={LINK_ACCENT_CLASS}>
                      Sao lưu
                    </Link>
                  ) : null}
                  <Link href={`/${machine.id}`} className={LINK_ACCENT_CLASS}>
                    Quản lý
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <p className={CARD_META_CLASS}>Đã chọn {selected.length} VPS</p>
            <button
              type="button"
              disabled={selected.length === 0 || pending !== null}
              onClick={() => void runBulk("start")}
              className={`inline-flex h-9 items-center rounded-xl border border-border px-3 ${CTA_COMPACT_CLASS} ${HOVER_OUTLINE_FILL} ${OPACITY_DISABLED}`}
            >
              Khởi động
            </button>
            <button
              type="button"
              disabled={selected.length === 0 || pending !== null}
              onClick={() => void runBulk("stop")}
              className={`inline-flex h-9 items-center rounded-xl border border-border px-3 ${CTA_COMPACT_CLASS} ${HOVER_OUTLINE_FILL} ${OPACITY_DISABLED}`}
            >
              Tắt máy
            </button>
            <button
              type="button"
              disabled={selected.length === 0 || pending !== null}
              onClick={() => void runBulk("reboot")}
              className={`inline-flex h-9 items-center rounded-xl border border-border px-3 ${CTA_COMPACT_CLASS} ${HOVER_OUTLINE_FILL} ${OPACITY_DISABLED}`}
            >
              Khởi động lại
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <p className={CARD_META_CLASS}>
              {filtered.length === 0 ? "Hiển thị 0 trên 0" : `Hiển thị ${start + 1} – ${Math.min(start + pageSize, filtered.length)} trên ${filtered.length}`}
            </p>
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((value) => Math.max(1, value - 1))}
              className={`h-9 rounded-xl border border-border px-3 ${CTA_COMPACT_CLASS} ${OPACITY_DISABLED}`}
            >
              Trước
            </button>
            <span className={TAB_ACTIVE_CLASS}>{safePage}</span>
            <button
              type="button"
              disabled={safePage >= pageCount}
              onClick={() => setPage((value) => Math.min(pageCount, value + 1))}
              className={`h-9 rounded-xl border border-border px-3 ${CTA_COMPACT_CLASS} ${OPACITY_DISABLED}`}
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
              aria-label="Số máy mỗi trang"
            >
              {PAGE_SIZES.map((size) => (
                <option key={size} value={size}>
                  {size} / trang
                </option>
              ))}
            </select>
          </div>
        </div>
        {listCapped ? <p className={`mt-3 ${CARD_META_CLASS}`}>Đang hiện các máy VPS mới nhất.</p> : null}
        {error ? (
          <p className={`mt-3 ${FORM_ERROR_CLASS}`}>
            {error}{" "}
            <Link href="/support?topic=vps" className={LINK_ACCENT_CLASS}>
              Gửi yêu cầu hỗ trợ VPS
            </Link>
          </p>
        ) : null}
      </section>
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
  value: number;
  href: string;
}) {
  return (
    <Link href={href} className={`${CARD_PORTAL} block`}>
      <div className="flex items-center gap-3">
        <span className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${tone}`}>
          <Icon className="h-5 w-5" aria-hidden />
        </span>
        <div>
          <p className={CARD_META_CLASS}>{label}</p>
          <p className={`mt-1 ${STAT_VALUE_CLASS}`}>{value}</p>
        </div>
      </div>
    </Link>
  );
}

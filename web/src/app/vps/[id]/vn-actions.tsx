"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { redirectPortalLoginIfUnauthorized } from "@/lib/portal-session-client";
import {
  CARD_META_CLASS,
  CARD_TITLE_CLASS,
  CTA_COMPACT_CLASS,
  FIELD_VALUE_CLASS,
  FORM_ERROR_CLASS,
  FORM_LABEL_CLASS,
  FORM_SUCCESS_CLASS,
  INPUT_TEXT_CLASS,
  TAB_ACTIVE_CLASS,
  TAB_CLASS,
} from "@/storefront/typography";
import { CARD_PORTAL, CHART_FILL_OPACITY, CHART_STROKE_WIDTH, HOVER_OUTLINE_FILL, OPACITY_DISABLED, TRANSITION_UI } from "@/storefront/effects";

const BUTTON = `inline-flex h-10 items-center rounded-xl border border-border bg-white px-3 text-navy ${CTA_COMPACT_CLASS} ${TRANSITION_UI} ${HOVER_OUTLINE_FILL} ${OPACITY_DISABLED}`;
const PRIMARY = `inline-flex h-10 items-center rounded-xl bg-navy px-3 text-white ${CTA_COMPACT_CLASS} ${TRANSITION_UI} ${OPACITY_DISABLED}`;
const FALLBACK = "Chưa thực hiện được thao tác trên máy";

async function post(url: string, body: unknown, method = "POST") {
  const response = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
    body: JSON.stringify(body),
  });
  const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (redirectPortalLoginIfUnauthorized(response.status)) throw new Error("");
  if (!response.ok) throw new Error(typeof data.error === "string" ? data.error : FALLBACK);
  return data;
}

function message(error: unknown) {
  return error instanceof Error ? error.message : FALLBACK;
}

export function VnOperationWatcher({ active }: { active: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => router.refresh(), 15_000);
    return () => window.clearInterval(timer);
  }, [active, router]);
  return null;
}

/** Clears a submitted notice once the refreshed page shows the operation finished. */
function useSubmitted(busy: boolean) {
  const [done, setDone] = useState(false);
  const seenBusy = useRef(false);
  useEffect(() => {
    if (!done) {
      seenBusy.current = false;
      return;
    }
    if (busy) seenBusy.current = true;
    else if (seenBusy.current) setDone(false);
  }, [busy, done]);
  return [done, setDone] as const;
}

export function VnPasswordReset({ serviceId, disabled }: { serviceId: string; disabled: boolean }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useSubmitted(disabled);
  async function run() {
    if (!window.confirm("Đổi mật khẩu máy? Máy sẽ tạm tắt vài phút rồi tự bật lại. Dữ liệu được giữ nguyên.")) return;
    setPending(true);
    setError("");
    try {
      await post(`/api/vps/services/${serviceId}/password`, { confirm: true });
      setDone(true);
      router.refresh();
    } catch (err) {
      setError(message(err));
    } finally {
      setPending(false);
    }
  }
  return (
    <section id="password" className={CARD_PORTAL}>
      <h2 className={CARD_TITLE_CLASS}>Đổi mật khẩu</h2>
      <p className={`mt-2 ${CARD_META_CLASS}`}>
        Hệ thống tạo mật khẩu mới và cập nhật vào Tài khoản KEYON. Máy tạm tắt khoảng 5 đến 15 phút. Tối đa 3 lần trong 24 giờ.
      </p>
      <div className="mt-3">
        <button type="button" className={BUTTON} disabled={disabled || pending || done} onClick={() => void run()}>
          {pending ? "Đang gửi…" : "Đổi mật khẩu"}
        </button>
      </div>
      {done ? <p className={`mt-2 ${FORM_SUCCESS_CLASS}`}>Đã nhận yêu cầu đổi mật khẩu. Bạn sẽ được thông báo khi hoàn tất.</p> : null}
      {error ? <p className={`mt-2 ${FORM_ERROR_CLASS}`}>{error}</p> : null}
    </section>
  );
}

export function VnReinstall({
  serviceId,
  current,
  groups,
  disabled,
}: {
  serviceId: string;
  current: string;
  groups: Array<{ group: string; items: string[] }>;
  disabled: boolean;
}) {
  const router = useRouter();
  const offered = groups.flatMap((group) => group.items);
  const [os, setOs] = useState(offered.includes(current) ? current : (offered[0] ?? current));
  const [confirm, setConfirm] = useState(false);
  const [typed, setTyped] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useSubmitted(disabled);
  const ready = confirm && typed.trim().toUpperCase() === "XOA";
  async function run() {
    setPending(true);
    setError("");
    try {
      await post(`/api/vps/services/${serviceId}/reinstall`, { confirm: true, confirmAgain: true, osImage: os });
      setConfirm(false);
      setTyped("");
      setDone(true);
      router.refresh();
    } catch (err) {
      setError(message(err));
    } finally {
      setPending(false);
    }
  }
  return (
    <section id="reinstall" className={CARD_PORTAL}>
      <h2 className={CARD_TITLE_CLASS}>Cài lại hệ điều hành</h2>
      <p className={`mt-2 ${CARD_META_CLASS}`}>Cài lại sẽ xóa toàn bộ dữ liệu trên máy và không khôi phục được. Hãy sao lưu trước khi tiếp tục.</p>
      {done ? (
        <p className={`mt-3 ${FORM_SUCCESS_CLASS}`}>Đã bắt đầu cài lại máy. Bạn sẽ được thông báo khi hoàn tất.</p>
      ) : (
        <div className="mt-3 space-y-3">
          <label className={`block ${FORM_LABEL_CLASS}`}>
            Hệ điều hành
            <select
              className={`mt-1 block w-full max-w-sm rounded-xl border border-border bg-white px-3 py-2 ${INPUT_TEXT_CLASS}`}
              value={os}
              onChange={(event) => setOs(event.target.value)}
              disabled={disabled || pending}
            >
              {groups.map((group) => (
                <optgroup key={group.group} label={group.group}>
                  {group.items.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <label className={`flex items-start gap-2 ${CARD_META_CLASS}`}>
            <input type="checkbox" className="mt-0.5" checked={confirm} onChange={(event) => setConfirm(event.target.checked)} disabled={disabled || pending} />
            Tôi hiểu toàn bộ dữ liệu trên máy sẽ bị xóa.
          </label>
          <label className={`block ${FORM_LABEL_CLASS}`}>
            Nhập XOA để xác nhận
            <input
              className={`mt-1 block w-full max-w-sm rounded-xl border border-border bg-white px-3 py-2 ${INPUT_TEXT_CLASS}`}
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              disabled={disabled || pending}
              autoComplete="off"
            />
          </label>
          <button type="button" className={PRIMARY} disabled={disabled || pending || !ready} onClick={() => void run()}>
            {pending ? "Đang gửi…" : "Cài lại máy"}
          </button>
          {error ? <p className={FORM_ERROR_CLASS}>{error}</p> : null}
        </div>
      )}
    </section>
  );
}

export type VnBackupView = {
  plan: string;
  retention: string;
  readable: boolean;
  active: boolean;
  failing: boolean;
  working: string;
  schedule: string;
  lastOk: string;
  nextRun: string;
  points: Array<{ id: string; at: string; os: string; manual: boolean; restorable: boolean }>;
};

export function VnBackup({
  serviceId,
  view,
  canRestore,
  disabled,
}: {
  serviceId: string;
  view: VnBackupView;
  canRestore: boolean;
  disabled: boolean;
}) {
  const router = useRouter();
  const [point, setPoint] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [typed, setTyped] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const chosen = view.points.find((row) => row.id === point && row.restorable);
  const ready = Boolean(chosen) && confirm && typed.trim().toUpperCase() === "KHOIPHUC";
  const locked = disabled || pending || Boolean(view.working);
  async function run() {
    setPending(true);
    setError("");
    try {
      await post(`/api/vps/services/${serviceId}/backup`, { restorePoint: point, confirm: true });
      setPoint("");
      setConfirm(false);
      setTyped("");
      setDone(true);
      router.refresh();
    } catch (err) {
      setError(message(err));
    } finally {
      setPending(false);
    }
  }
  return (
    <section id="backup" className={CARD_PORTAL}>
      <h2 className={CARD_TITLE_CLASS}>Sao lưu & khôi phục</h2>
      <p className={`mt-2 ${CARD_META_CLASS}`}>{view.plan}. {view.retention}.</p>
      {!view.readable ? (
        <p className={`mt-3 ${CARD_META_CLASS}`}>Chưa tải được danh sách bản sao lưu. Tải lại trang sau ít phút.</p>
      ) : (
        <>
          <dl className="mt-4 grid gap-4 sm:grid-cols-3">
            <div>
              <dt className={FORM_LABEL_CLASS}>Lịch sao lưu</dt>
              <dd className={FIELD_VALUE_CLASS}>{view.active ? view.schedule : "Đang tạm dừng"}</dd>
            </div>
            <div>
              <dt className={FORM_LABEL_CLASS}>Lần gần nhất</dt>
              <dd className={FIELD_VALUE_CLASS}>{view.lastOk || "Chưa có"}</dd>
            </div>
            <div>
              <dt className={FORM_LABEL_CLASS}>Lần kế tiếp</dt>
              <dd className={FIELD_VALUE_CLASS}>{view.nextRun || "Chưa có lịch"}</dd>
            </div>
          </dl>
          {!view.active ? <p className={`mt-3 ${FORM_ERROR_CLASS}`}>Sao lưu tự động đang tạm dừng. Gửi yêu cầu hỗ trợ để KEYON kiểm tra.</p> : null}
          {view.failing ? <p className={`mt-3 ${FORM_ERROR_CLASS}`}>Các lần sao lưu gần đây chưa thành công. KEYON đang kiểm tra.</p> : null}
          {view.working ? <p className={`mt-3 ${CARD_META_CLASS}`}>{view.working}</p> : null}
          {view.points.length === 0 ? (
            <p className={`mt-4 ${CARD_META_CLASS}`}>Chưa có bản sao lưu. Bản đầu tiên sẽ xuất hiện sau lần sao lưu kế tiếp.</p>
          ) : (
            <fieldset className="mt-4" disabled={locked}>
              <legend className={FORM_LABEL_CLASS}>Bản sao lưu hiện có</legend>
              <ul className="mt-2 divide-y divide-border/70">
                {view.points.map((row) => (
                  <li key={row.id} className="py-2">
                    <label className={`flex flex-wrap items-center gap-2 ${CARD_META_CLASS}`}>
                      {canRestore ? (
                        <input
                          type="radio"
                          name="vn-backup-point"
                          value={row.id}
                          checked={point === row.id}
                          disabled={!row.restorable}
                          onChange={() => {
                            setPoint(row.id);
                            setDone(false);
                          }}
                        />
                      ) : null}
                      <span className={FIELD_VALUE_CLASS}>{row.at}</span>
                      <span>{row.manual ? "Thủ công" : "Tự động"}{row.os ? ` · ${row.os}` : ""}</span>
                      {row.restorable ? null : <span>· Cần cài lại {row.os || "hệ điều hành của bản này"} trước khi khôi phục</span>}
                    </label>
                  </li>
                ))}
              </ul>
            </fieldset>
          )}
          {view.points.length > 0 && !canRestore ? (
            <p className={`mt-3 ${CARD_META_CLASS}`}>Khôi phục sao lưu đang do KEYON hỗ trợ. Gửi yêu cầu bên dưới kèm thời điểm cần khôi phục.</p>
          ) : null}
          {canRestore && chosen ? (
            <div className="mt-3 space-y-3">
              <p className={CARD_META_CLASS}>
                Ổ đĩa sẽ trở về đúng thời điểm {chosen.at}. Dữ liệu phát sinh sau đó bị xóa. Mật khẩu cũng trở về như lúc sao lưu và được cập nhật trong Tài khoản KEYON. Máy tạm tắt vài phút.
              </p>
              <label className={`flex items-start gap-2 ${CARD_META_CLASS}`}>
                <input type="checkbox" className="mt-0.5" checked={confirm} onChange={(event) => setConfirm(event.target.checked)} disabled={locked} />
                Tôi hiểu dữ liệu hiện tại trên máy sẽ bị ghi đè.
              </label>
              <label className={`block ${FORM_LABEL_CLASS}`}>
                Nhập KHOIPHUC để xác nhận
                <input
                  className={`mt-1 block w-full max-w-sm rounded-xl border border-border bg-white px-3 py-2 ${INPUT_TEXT_CLASS}`}
                  value={typed}
                  onChange={(event) => setTyped(event.target.value)}
                  disabled={locked}
                  autoComplete="off"
                />
              </label>
              <button type="button" className={PRIMARY} disabled={locked || !ready} onClick={() => void run()}>
                {pending ? "Đang gửi…" : "Khôi phục bản này"}
              </button>
            </div>
          ) : null}
          {done ? <p className={`mt-3 ${FORM_SUCCESS_CLASS}`}>Đã nhận yêu cầu khôi phục. Bạn sẽ được thông báo khi hoàn tất.</p> : null}
          {error ? <p className={`mt-2 ${FORM_ERROR_CLASS}`}>{error}</p> : null}
        </>
      )}
    </section>
  );
}

type Metrics = {
  range: string;
  times: number[];
  cpu: Array<number | null>;
  memory: Array<number | null>;
  network: Array<number | null>;
  disks: Array<{ path: string; capacityBytes: number; freeBytes: number }>;
};

const RANGES = [
  ["1h", "1 giờ"],
  ["24h", "24 giờ"],
  ["7d", "7 ngày"],
] as const;

function Chart({ title, values, max, unit }: { title: string; values: Array<number | null>; max?: number; unit: string }) {
  const present = values.filter((v): v is number => v != null);
  if (present.length === 0) return null;
  const top = max ?? Math.max(1, ...present);
  const width = 600;
  const height = 120;
  const x = (i: number) => (values.length <= 1 ? 0 : (i / (values.length - 1)) * width);
  const y = (v: number) => height - (Math.min(v, top) / top) * (height - 4) - 2;
  const segments: Array<Array<[number, number]>> = [];
  let current: Array<[number, number]> = [];
  values.forEach((v, i) => {
    if (v == null) {
      if (current.length) segments.push(current);
      current = [];
    } else current.push([x(i), y(v)]);
  });
  if (current.length) segments.push(current);
  const latest = present[present.length - 1]!;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <p className={FORM_LABEL_CLASS}>{title}</p>
        <p className={FIELD_VALUE_CLASS}>
          {latest.toLocaleString("vi-VN", { maximumFractionDigits: 1 })}
          {unit}
        </p>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className="mt-2 h-28 w-full text-sky-600" role="img" aria-label={title}>
        {segments.map((segment, i) => {
          const line = segment.map(([px, py], j) => `${j ? "L" : "M"}${px.toFixed(1)},${py.toFixed(1)}`).join(" ");
          const first = segment[0]!;
          const last = segment[segment.length - 1]!;
          return (
            <g key={i}>
              <path d={`${line} L${last[0].toFixed(1)},${height} L${first[0].toFixed(1)},${height} Z`} fill="currentColor" fillOpacity={CHART_FILL_OPACITY} />
              <path d={line} fill="none" stroke="currentColor" strokeWidth={CHART_STROKE_WIDTH} vectorEffect="non-scaling-stroke" />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function gb(bytes: number) {
  return (bytes / 1024 ** 3).toLocaleString("vi-VN", { maximumFractionDigits: 1 });
}

export function VnMetrics({ serviceId }: { serviceId: string }) {
  const [range, setRange] = useState<(typeof RANGES)[number][0]>("1h");
  const [data, setData] = useState<Metrics | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    fetch(`/api/vps/services/${serviceId}/metrics?range=${range}`, { signal: controller.signal })
      .then(async (response) => {
        const body = await response.json().catch(() => ({}));
        if (redirectPortalLoginIfUnauthorized(response.status)) return;
        if (!response.ok) throw new Error(body.error || "Chưa tải được số liệu");
        setData(body as Metrics);
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setData(null);
          setError(message(err));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [serviceId, range]);
  const empty = !data || data.times.length === 0;
  return (
    <section id="metrics" className={CARD_PORTAL}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className={CARD_TITLE_CLASS}>Tài nguyên</h2>
        <div className="flex gap-1" role="tablist" aria-label="Khoảng thời gian">
          {RANGES.map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={range === value}
              onClick={() => setRange(value)}
              className={`rounded-lg px-3 py-1.5 ${TRANSITION_UI} ${range === value ? `bg-sky-50 ${TAB_ACTIVE_CLASS}` : TAB_CLASS}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-4 space-y-5">
        {loading ? (
          <p className={CARD_META_CLASS}>Đang tải số liệu…</p>
        ) : error ? (
          <p className={FORM_ERROR_CLASS}>{error}</p>
        ) : empty ? (
          <p className={CARD_META_CLASS}>Chưa có số liệu trong khoảng thời gian này.</p>
        ) : (
          <>
            <Chart title="CPU" values={data.cpu} max={100} unit="%" />
            <Chart title="RAM" values={data.memory} max={100} unit="%" />
            <Chart title="Lưu lượng mạng" values={data.network} unit=" kbps" />
            {data.disks.length > 0 ? (
              <ul className="space-y-1">
                {data.disks.map((disk) => (
                  <li key={disk.path} className={CARD_META_CLASS}>
                    Ổ {disk.path}: đã dùng {gb(disk.capacityBytes - disk.freeBytes)} / {gb(disk.capacityBytes)} GB
                  </li>
                ))}
              </ul>
            ) : null}
            <p className={CARD_META_CLASS}>RAM được đo từ hạ tầng ảo hóa nên có thể thấp hơn số hiển thị bên trong hệ điều hành.</p>
          </>
        )}
      </div>
    </section>
  );
}

const IDLE_MS = 10 * 60_000;

export function VnConsole({ serviceId, disabled }: { serviceId: string; disabled: boolean }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const ticket = useRef<{ lease: string; wsUrl: string; wsProtocol: string } | null>(null);
  const lastActivity = useRef(0);
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  const toFrame = useCallback((payload: Record<string, unknown>) => {
    frame.current?.contentWindow?.postMessage({ source: "keyon-portal", ...payload }, "*");
  }, []);

  const close = useCallback(
    (reason = "") => {
      const current = ticket.current;
      ticket.current = null;
      toFrame({ type: "close" });
      setOpen(false);
      setStatus(reason);
      if (current) {
        void fetch(`/api/vps/services/${serviceId}/console-session`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ lease: current.lease, close: true }),
          keepalive: true,
        }).catch(() => undefined);
      }
    },
    [serviceId, toFrame],
  );

  useEffect(() => {
    if (!open) return;
    const onMessage = (event: MessageEvent) => {
      if (!frame.current || event.source !== frame.current.contentWindow) return;
      const data = event.data as { source?: string; type?: string } | null;
      if (data?.source !== "keyon-console") return;
      const current = ticket.current;
      switch (data.type) {
        case "ready":
          if (current) toFrame({ type: "connect", wsUrl: current.wsUrl, wsProtocol: current.wsProtocol });
          break;
        case "connected":
          setStatus("Đã kết nối");
          break;
        case "activity":
          lastActivity.current = Date.now();
          break;
        case "disconnected":
          close("Phiên console đã kết thúc.");
          break;
        case "expired":
        case "error":
          close();
          setError("Chưa kết nối được console. Vui lòng mở lại.");
          break;
      }
    };
    window.addEventListener("message", onMessage);
    const timer = window.setInterval(() => {
      const current = ticket.current;
      if (!current) return;
      if (Date.now() - lastActivity.current > IDLE_MS) {
        close("Console đã tự đóng vì không có thao tác.");
        return;
      }
      post(`/api/vps/services/${serviceId}/console-session`, { lease: current.lease }, "PATCH")
        .then((body) => {
          if (body.alive === false && ticket.current?.lease === current.lease) close("Phiên console đã được mở ở nơi khác hoặc đã hết hạn.");
        })
        .catch(() => undefined);
    }, 30_000);
    const onHide = () => close();
    window.addEventListener("pagehide", onHide);
    return () => {
      window.removeEventListener("message", onMessage);
      window.removeEventListener("pagehide", onHide);
      window.clearInterval(timer);
    };
  }, [open, close, serviceId, toFrame]);

  useEffect(() => () => {
    if (ticket.current) close();
  }, [close]);

  async function start() {
    setPending(true);
    setError("");
    setStatus("");
    try {
      const body = await post(`/api/vps/services/${serviceId}/console-session`, {});
      ticket.current = { lease: String(body.lease), wsUrl: String(body.wsUrl), wsProtocol: String(body.wsProtocol) };
      lastActivity.current = Date.now();
      setStatus("Đang kết nối…");
      setOpen(true);
    } catch (err) {
      setError(message(err));
    } finally {
      setPending(false);
    }
  }

  return (
    <section id="console" className={CARD_PORTAL}>
      <h2 className={CARD_TITLE_CLASS}>Console</h2>
      <p className={`mt-2 ${CARD_META_CLASS}`}>
        Truy cập trực tiếp màn hình máy, kể cả khi SSH hoặc Remote Desktop không kết nối được. Mỗi tài khoản mở một phiên và phiên tự đóng sau 10 phút không thao tác.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {open ? (
          <>
            <button type="button" className={BUTTON} onClick={() => toFrame({ type: "cad" })}>
              Ctrl+Alt+Del
            </button>
            <button type="button" className={BUTTON} onClick={() => close()}>
              Đóng console
            </button>
          </>
        ) : (
          <button type="button" className={BUTTON} disabled={disabled || pending} onClick={() => void start()}>
            {pending ? "Đang mở…" : "Mở console"}
          </button>
        )}
      </div>
      {status ? <p className={`mt-2 ${CARD_META_CLASS}`}>{status}</p> : null}
      {error ? <p className={`mt-2 ${FORM_ERROR_CLASS}`}>{error}</p> : null}
      {open ? (
        <iframe
          ref={frame}
          title="Console máy chủ"
          src="/api/vps/console-frame"
          sandbox="allow-scripts"
          referrerPolicy="no-referrer"
          className="mt-3 h-[360px] w-full rounded-xl border border-border bg-black sm:h-[560px]"
        />
      ) : null}
    </section>
  );
}

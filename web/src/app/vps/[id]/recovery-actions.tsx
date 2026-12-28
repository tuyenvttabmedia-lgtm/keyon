"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CARD_META_CLASS,
  CARD_TITLE_CLASS,
  CTA_COMPACT_CLASS,
  FORM_ERROR_CLASS,
  FORM_LABEL_CLASS,
  INPUT_TEXT_CLASS,
  LINK_ACCENT_CLASS,
} from "@/storefront/typography";
import { CARD_PORTAL, HOVER_OUTLINE_FILL, OPACITY_DISABLED, TRANSITION_UI } from "@/storefront/effects";
import { redirectPortalLoginIfUnauthorized } from "@/lib/portal-session-client";

type SnapshotView = { createdAt: string; description: string } | null;

export function VpsRecoveryActions({
  serviceId,
  usable,
  providerState,
  snapshot,
  backupState,
  restorePoints,
  readable,
  backupRetention,
  backupFeeNote,
  snapshotHistory,
  snapshotAvailable = true,
}: {
  serviceId: string;
  usable: boolean;
  providerState: string | null;
  snapshot: SnapshotView;
  backupState: "enabled" | "disabled" | "unknown";
  restorePoints: string[];
  readable: boolean;
  backupRetention: string | null;
  backupFeeNote: string;
  snapshotHistory: string[];
  snapshotAvailable?: boolean;
}) {
  const router = useRouter();
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [confirmRevert, setConfirmRevert] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmRestore, setConfirmRestore] = useState(false);
  const [confirmCreate, setConfirmCreate] = useState(false);
  const [restorePoint, setRestorePoint] = useState(restorePoints[0] ?? "");
  const [consoleUrl, setConsoleUrl] = useState("");

  async function post(path: string, body: unknown) {
    const response = await fetch(path, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": crypto.randomUUID(),
      },
      body: JSON.stringify(body),
    });
    const payload = (await response.json()) as { error?: string; url?: string };
    if (redirectPortalLoginIfUnauthorized(response.status)) {
      throw new Error("Phiên đăng nhập đã hết. Đăng nhập lại để tiếp tục.");
    }
    if (!response.ok) {
      throw new Error(payload.error || "Chưa thực hiện được thao tác trên máy");
    }
    return payload;
  }

  async function run(key: string, work: () => Promise<void>) {
    setPending(key);
    setError("");
    try {
      await work();
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Chưa thực hiện được thao tác trên máy");
    } finally {
      setPending(null);
    }
  }

  const buttonClass = `inline-flex h-10 items-center rounded-xl border border-border bg-white px-3 text-navy ${CTA_COMPACT_CLASS} ${TRANSITION_UI} ${HOVER_OUTLINE_FILL} ${OPACITY_DISABLED}`;
  const consoleReady = usable && providerState === "running";

  return (
    <div className="space-y-4">
      <section id="console" className={CARD_PORTAL}>
        <h2 className={CARD_TITLE_CLASS}>Console</h2>
        <p className={`mt-1 ${CARD_META_CLASS}`}>Mở màn hình máy khi cần vào hệ điều hành trực tiếp. Console chỉ mở khi máy đang chạy.</p>
        {consoleReady ? (
          <div className="mt-3">
            <button
              type="button"
              disabled={pending !== null}
              className={buttonClass}
              onClick={() =>
                void run("console", async () => {
                  const payload = await post(`/api/vps/services/${serviceId}/console`, {});
                  if (!payload.url) throw new Error("Chưa mở được console");
                  setConsoleUrl(payload.url);
                  window.open(payload.url, "_blank", "noopener,noreferrer");
                })
              }
            >
              {pending === "console" ? "Đang mở…" : "Mở console"}
            </button>
            {consoleUrl ? (
              <p className={`mt-2 ${CARD_META_CLASS}`}>
                Nếu tab mới không mở,{" "}
                <a href={consoleUrl} target="_blank" rel="noopener noreferrer" className="underline">
                  mở console
                </a>
                .
              </p>
            ) : null}
          </div>
        ) : (
          <p className={`mt-2 ${CARD_META_CLASS}`}>
            {!usable
              ? "Gia hạn máy để mở console."
              : providerState === "stopped"
                ? "Máy đang dừng. Bật máy trước khi mở console."
                : "Console chỉ mở khi máy đang chạy."}
          </p>
        )}
      </section>

      <section id="snapshot" className={CARD_PORTAL}>
        <h2 className={CARD_TITLE_CLASS}>Ảnh chụp</h2>
        <p className={`mt-1 ${CARD_META_CLASS}`}>
          {!readable
            ? "Chưa đọc được ảnh chụp của máy. KEYON hỗ trợ trong giờ làm việc."
            : snapshot
              ? `Ảnh chụp lúc ${new Date(snapshot.createdAt).toLocaleString("vi-VN")}${snapshot.description ? ` · ${snapshot.description}` : ""}. Mỗi máy giữ một ảnh chụp.`
              : !snapshotAvailable
                ? "Gói máy hiện tại chưa bao gồm ảnh chụp. Dùng sao lưu tự động để khôi phục dữ liệu."
                : "Máy chưa có ảnh chụp. Mỗi máy giữ một ảnh chụp."}
        </p>
        {usable && readable && (snapshot || snapshotAvailable) ? (
          <div className="mt-3 space-y-3">
            {!snapshot ? (
              <div className="space-y-3">
                <label className={`flex items-start gap-2 ${FORM_LABEL_CLASS}`}>
                  <input
                    type="checkbox"
                    checked={confirmCreate}
                    onChange={(event) => setConfirmCreate(event.target.checked)}
                  />
                  Tôi xác nhận tạo ảnh chụp cho máy này.
                </label>
                <button
                  type="button"
                  disabled={pending !== null || !confirmCreate}
                  className={buttonClass}
                  onClick={() =>
                    void run("snapshot-create", async () => {
                      await post(`/api/vps/services/${serviceId}/snapshot`, { action: "create", confirm: true });
                    })
                  }
                >
                  {pending === "snapshot-create" ? "Đang tạo…" : "Tạo ảnh chụp"}
                </button>
              </div>
            ) : (
              <>
                <label className={`flex items-start gap-2 ${FORM_LABEL_CLASS}`}>
                  <input
                    type="checkbox"
                    checked={confirmRevert}
                    onChange={(event) => setConfirmRevert(event.target.checked)}
                  />
                  Tôi hiểu khôi phục ảnh chụp sẽ ghi đè dữ liệu hiện tại trên máy.
                </label>
                <label className={`flex items-start gap-2 ${FORM_LABEL_CLASS}`}>
                  <input
                    type="checkbox"
                    checked={confirmDelete}
                    onChange={(event) => setConfirmDelete(event.target.checked)}
                  />
                  Tôi hiểu xóa ảnh chụp sẽ bỏ bản lưu hiện có.
                </label>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={pending !== null || !confirmRevert}
                    className={buttonClass}
                    onClick={() =>
                      void run("snapshot-revert", async () => {
                        await post(`/api/vps/services/${serviceId}/snapshot`, {
                          action: "revert",
                          confirm: true,
                        });
                      })
                    }
                  >
                    {pending === "snapshot-revert" ? "Đang khôi phục…" : "Khôi phục ảnh chụp"}
                  </button>
                  <button
                    type="button"
                    disabled={pending !== null || !confirmDelete}
                    className={buttonClass}
                    onClick={() =>
                      void run("snapshot-delete", async () => {
                        await post(`/api/vps/services/${serviceId}/snapshot`, {
                          action: "delete",
                          confirm: true,
                        });
                      })
                    }
                  >
                    {pending === "snapshot-delete" ? "Đang xóa…" : "Xóa ảnh chụp"}
                  </button>
                </div>
              </>
            )}
          </div>
        ) : null}
        {snapshotHistory.length > 0 ? (
          <ul className="mt-3 space-y-1">
            {snapshotHistory.map((row) => (
              <li key={row} className={CARD_META_CLASS}>
                {row}
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      <section id="backup" className={CARD_PORTAL}>
        <h2 className={CARD_TITLE_CLASS}>Sao lưu</h2>
        <p className={`mt-1 ${CARD_META_CLASS}`}>
          {!readable
            ? "Chưa đọc được sao lưu của máy. KEYON hỗ trợ trong giờ làm việc."
            : backupState === "enabled"
              ? "Sao lưu tự động đang bật."
              : backupState === "disabled"
                ? "Máy chưa có sao lưu tự động."
                : "Chưa xác định được trạng thái sao lưu."}
        </p>
        {backupRetention ? <p className={`mt-1 ${CARD_META_CLASS}`}>Giữ bản sao lưu {backupRetention}.</p> : null}
        <p className={`mt-1 ${CARD_META_CLASS}`}>{backupFeeNote}</p>
        {usable && readable && backupState === "enabled" && restorePoints.length > 0 ? (
          <div className="mt-3 space-y-3">
            <label className={FORM_LABEL_CLASS}>
              Điểm sao lưu
              <select
                className={`mt-1 block rounded-xl border border-border bg-white px-3 py-2 ${INPUT_TEXT_CLASS}`}
                value={restorePoint}
                onChange={(event) => setRestorePoint(event.target.value)}
              >
                {restorePoints.map((point) => (
                  <option key={point} value={point}>
                    {new Date(point).toLocaleString("vi-VN")}
                  </option>
                ))}
              </select>
            </label>
            <label className={`flex items-start gap-2 ${FORM_LABEL_CLASS}`}>
              <input
                type="checkbox"
                checked={confirmRestore}
                onChange={(event) => setConfirmRestore(event.target.checked)}
              />
              Tôi hiểu khôi phục sao lưu sẽ ghi đè dữ liệu hiện tại trên máy.
            </label>
            <button
              type="button"
              disabled={pending !== null || !confirmRestore || !restorePoint}
              className={buttonClass}
              onClick={() =>
                void run("backup-restore", async () => {
                  await post(`/api/vps/services/${serviceId}/backup`, {
                    restorePoint,
                    confirm: true,
                  });
                })
              }
            >
              {pending === "backup-restore" ? "Đang khôi phục…" : "Khôi phục sao lưu"}
            </button>
          </div>
        ) : null}
        {readable && backupState === "enabled" && restorePoints.length === 0 ? (
          <p className={`mt-2 ${CARD_META_CLASS}`}>Chưa có điểm sao lưu để khôi phục.</p>
        ) : null}
      </section>
      <section id="reinstall" className={CARD_PORTAL}>
        <h2 className={CARD_TITLE_CLASS}>Cài lại máy</h2>
        <p className={`mt-1 ${CARD_META_CLASS}`}>
          Cài lại hệ điều hành sẽ xóa dữ liệu trên máy. Gửi yêu cầu hỗ trợ để KEYON xác nhận trước khi thực hiện.
        </p>
        <a href="#request" className={`mt-3 inline-flex ${LINK_ACCENT_CLASS}`}>
          Gửi yêu cầu cài lại máy
        </a>
      </section>
      {error ? (
        <p className={FORM_ERROR_CLASS}>
          {error}{" "}
          <a href="#request" className={LINK_ACCENT_CLASS}>
            Gửi yêu cầu hỗ trợ máy
          </a>
        </p>
      ) : null}
    </div>
  );
}

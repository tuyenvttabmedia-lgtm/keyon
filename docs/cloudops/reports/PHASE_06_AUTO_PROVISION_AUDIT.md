# Phase 6 — Audit tự cấp phát sau thanh toán

Verdict: `PASS_WITH_LIMITATIONS`

Đơn VPS pilot đã thanh toán được worker cấp phát. Lần quét sau không checkout lần hai. Đơn chưa thanh toán và SKU ngoài pilot không bị cấp phát. Thiếu phương thức thanh toán thì đơn vẫn `FULFILLING` và việc giao vẫn `WAITING_HUMAN`.

Webhook SePay, `markPaymentSucceeded` và fulfillment engine không gọi OVHcloud.

Chưa đặt máy thật. `GET /me/payment/method` vẫn trả 0. Lượt này không checkout trên production.

## Lệnh

- `npx tsx --env-file=.env.local --env-file=.env scripts/cloudops-phase6-exit.ts` — PASS
- `npx tsx --env-file=.env.local --env-file=.env scripts/cloudops-phase5-exit.ts` — PASS
- `npx tsc --noEmit` — PASS

## Không làm

- Không checkout thật.
- Không tự giao mật khẩu.
- Không start, stop, reboot, gia hạn.
- Không mở `vps.keyon.vn`.

# Phase 5 — Audit cấp phát do admin

Verdict: `PASS_WITH_LIMITATIONS`

Admin có thể bấm cấp phát trên đơn VPS pilot đã thanh toán. Hai lần cấp phát cùng một dòng đơn chỉ checkout một lần. Timeout checkout chuyển `UNKNOWN` và lần sau không checkout lại. Thiếu phương thức thanh toán thì dừng trước checkout.

Chưa đặt máy thật. Consumer key hiện chỉ có quyền đọc. `GET /me/payment/method` vẫn trả 0. Lượt này không checkout trên production.

## Lệnh

- `npx prisma migrate deploy` local — migration `20261224170000_cloudops_admin_provision`
- `npx tsx --env-file=.env.local --env-file=.env scripts/cloudops-phase5-exit.ts` — PASS
- `npx tsx --env-file=.env.local --env-file=.env scripts/cloudops-phase4-exit.ts` — PASS
- `npx tsx scripts/cloudops-phase2-exit.ts` — PASS
- `npx tsc --noEmit` — PASS
- Đọc quyền khóa và phương thức thanh toán — key chỉ `GET`, payment method `0`

## Không làm

- Không tự cấp phát sau thanh toán.
- Không checkout thật.
- Không start, stop, reboot, gia hạn.
- Không mở `vps.keyon.vn`.

# Phase 4 — Audit đọc và đồng bộ trạng thái

Verdict: `PASS_WITH_LIMITATIONS`

Phase 4 kết nối OVHcloud chỉ đọc và đồng bộ trạng thái máy đã ghi. Client từ chối catalog và mọi thao tác không phải `GET`. Timeout chuyển `UNKNOWN`. Máy không còn trên tài khoản chuyển `MISSING`. Khóa API được lưu mã hóa.

Tài khoản CloudOps đọc được: subsidiary `WE`, quốc gia `VN`, `GET /vps` trả 0 máy. Chưa có máy thử để đối chiếu Control Panel. Không đặt máy trong phase này. Không đọc lại catalog gói VPS.

## Lệnh

- `npx prisma migrate deploy` local — migration `20261224160000_cloudops_readonly_sync`
- `npx tsx --env-file=.env.local --env-file=.env scripts/cloudops-phase4-exit.ts` — PASS
- `npx tsx scripts/cloudops-phase2-exit.ts` — PASS
- `npx tsx --env-file=.env.local --env-file=.env scripts/cloudops-phase3-exit.ts` — PASS
- `npx tsc --noEmit` — PASS
- Đọc thật `GET /me` và `GET /vps` — subsidiary `WE`, 0 máy

## Không làm

- Không gọi API đặt máy, checkout, start, stop, reboot, gia hạn.
- Không mở `vps.keyon.vn`.
- Không đổi giá bán.

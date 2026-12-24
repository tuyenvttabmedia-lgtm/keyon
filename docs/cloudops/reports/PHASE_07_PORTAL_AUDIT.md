# Phase 7 — Audit portal VPS

Verdict: `PASS_WITH_LIMITATIONS`

Portal đổi phiên bằng vé một lần. Cookie cửa hàng không được nhận làm phiên portal. Khách B không reboot được máy khách A. Khách A reboot đúng máy của mình trên bản giả lập OVHcloud.

Chưa có máy thật trên tài khoản CloudOps. DNS công khai `vps.keyon.vn` chưa có bản ghi tại lúc viết báo cáo này.

## Lệnh

- `npx prisma migrate deploy` local — migration `20261224180000_cloudops_portal_session`
- `npx tsx --env-file=.env.local --env-file=.env scripts/cloudops-phase7-exit.ts` — PASS
- `npx tsc --noEmit` — PASS

## Không làm

- Không reinstall.
- Không console, snapshot, backup.
- Không gia hạn.
- Không hiện mật khẩu trên portal.

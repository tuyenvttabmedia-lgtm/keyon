# Phase 7 — Audit portal VPS

Verdict: `PASS_WITH_LIMITATIONS`

Portal đổi phiên bằng vé một lần. Cookie cửa hàng không được nhận làm phiên portal. Khách B không reboot được máy khách A. Khách A reboot đúng máy của mình trên bản giả lập OVHcloud.

`vps.keyon.vn` đã trỏ CNAME về `keyon.vn` và đi qua Cloudflare. Khách chưa đăng nhập bị chuyển về đăng nhập KEYON. API không có phiên portal trả 401. Trang có `noindex` và `Cache-Control: no-store`.

Chưa có máy thật trên tài khoản CloudOps, nên chưa đối chiếu start, stop, reboot trên máy thật.

## Lệnh

- `npx prisma migrate deploy` local — migration `20261224180000_cloudops_portal_session`
- `npx tsx --env-file=.env.local --env-file=.env scripts/cloudops-phase7-exit.ts` — PASS
- `npx tsc --noEmit` — PASS
- Origin smoke sau commit `2e0d21f`: `/` và `/auth/callback` chuyển về `https://keyon.vn/login?next=%2Fportal%2Fvps`; `POST /api/vps/services/missing/power` trả 401
- Public smoke sau khi Owner trỏ DNS: `https://vps.keyon.vn/` trả 307 về đăng nhập KEYON, `cf-cache-status: DYNAMIC`

## Không làm

- Không reinstall.
- Không console, snapshot, backup.
- Không gia hạn.
- Không hiện mật khẩu trên portal.

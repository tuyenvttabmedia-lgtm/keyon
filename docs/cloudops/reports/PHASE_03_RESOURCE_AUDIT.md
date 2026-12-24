# Phase 3 — Audit lưu máy và ownership

Verdict: `PASS_WITH_LIMITATIONS`

Phase 3 lưu `CloudService` và `CloudResource` khi giao VPS pilot. Khách A đọc được máy của mình. Khách B không đọc được máy đó. Mật khẩu không nằm trên bảng CloudOps.

Chưa có máy thật từ OVHcloud trong lượt này. Owner sẽ test thanh toán sau.

## Lệnh

- `npx prisma migrate deploy` local — migration `20261224150000_cloudops_resource_foundation`
- `npx tsx --env-file=.env.local --env-file=.env scripts/cloudops-phase3-exit.ts` — PASS
- `npx tsx scripts/cloudops-phase2-exit.ts` — PASS
- `npx tsc --noEmit` — PASS

## Không làm

- Không gọi API OVHcloud.
- Không lưu credential.
- Không mở portal `vps.keyon.vn`.

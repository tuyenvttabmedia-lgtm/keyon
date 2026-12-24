# Phase 8 — Audit gia hạn, hết hạn, đối soát

Verdict: `PASS_WITH_LIMITATIONS`

Khách tạo đơn gia hạn trên KEYON. Đơn chưa thanh toán không gọi OVHcloud. Đơn đã thanh toán gia hạn một lần trên bản giả lập. Timeout chuyển `UNKNOWN` và lần quét sau chỉ đối soát. Máy quá hạn chuyển `EXPIRED`, bị dừng, và không bật lại được. Hạn OVHcloud dài hơn không tự kéo hạn KEYON khi chưa có lần gia hạn đã trả.

Webhook SePay và fulfillment không gọi gia hạn OVHcloud. Đơn gia hạn không cấp phát máy mới.

Chưa chạy một chu kỳ gia hạn và một chu kỳ quá hạn trên máy thật. Tài khoản CloudOps vẫn chưa có phương thức thanh toán và chưa có máy. Lượt này không gọi gia hạn OVHcloud thật.

## Lệnh

- `npx prisma migrate deploy` local — migration `20261224190000_cloudops_renewal`
- `npx tsc --noEmit` — PASS
- `npx tsx --env-file=.env.local --env-file=.env scripts/cloudops-phase4-exit.ts` — PASS
- `npx tsx --env-file=.env.local --env-file=.env scripts/cloudops-phase7-exit.ts` — PASS
- `npx tsx --env-file=.env.local --env-file=.env scripts/cloudops-phase8-exit.ts` — PASS

## Không làm

- Không tự trừ tiền khách.
- Không gia hạn OVHcloud khi đơn KEYON chưa thanh toán.
- Không xóa máy khi hết hạn.
- Không console, snapshot, backup.

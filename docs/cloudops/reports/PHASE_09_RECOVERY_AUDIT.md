# Phase 9 — Audit console, ảnh chụp, sao lưu

Verdict: `PASS_WITH_LIMITATIONS`

Portal mở console, tạo ảnh chụp và khôi phục sao lưu chỉ sau khi server kiểm tra máy thuộc khách. Khách B bị từ chối và lệnh đó không gọi OVHcloud. URL console ngoài miền OVHcloud bị loại. Khôi phục khi chưa xác nhận không gọi OVHcloud. Máy hết hạn không mở console và không khôi phục.

Webhook SePay và fulfillment không gọi các lệnh này. Dedicated Server và Public Cloud chỉ audit, chưa mở bán.

Chưa mở console, chưa tạo ảnh chụp và chưa đọc sao lưu trên máy thật. Tài khoản CloudOps vẫn chưa có máy. Lượt này không gọi các lệnh đó trên OVHcloud thật.

## Lệnh

- `npx tsc --noEmit` — PASS
- `npx tsx --env-file=.env.local --env-file=.env scripts/cloudops-phase9-exit.ts` — PASS
- `npx tsx --env-file=.env.local --env-file=.env scripts/cloudops-phase7-exit.ts` — PASS

## Không làm

- Không reinstall.
- Không bật thêm sao lưu trả phí.
- Không bán Dedicated Server hoặc Public Cloud.
- Không đổi giá bán pilot.

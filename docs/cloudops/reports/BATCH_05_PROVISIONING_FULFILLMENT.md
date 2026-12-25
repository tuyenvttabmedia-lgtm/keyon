# Batch 05 — Provisioning & Fulfillment

Ngày: 2026-12-25. Chỉ local. Không deploy production. Không migrate production. Không bật cấp phát live hoặc tự động. Không gọi API có phí.

## Đã có từ trước, giữ nguyên

- Admin cấp phát đơn pilot đã thanh toán, idempotency theo OrderItem.
- Timeout checkout chuyển `UNKNOWN`, lần sau không checkout lại.
- Giao thủ công kiểm tra máy `running` và IPv4 trước khi lưu mật khẩu mã hóa.
- Webhook SePay và fulfillment engine không gọi OVHcloud.
- Auto và live gate mặc định tắt.

## Đã bổ sung

- Cổng thanh toán server-side trước intent, cấp phát và giao VPS.
- Intent `QUEUED` cho đơn đã thanh toán, không gọi provider.
- Claim lần cấp phát trước khi gọi OVHcloud. Crash trước checkout chuyển `FAILED`, không đặt máy.
- Kiểm tra mapping SKU, plan, region, OS, giá gói và tài khoản provider trước khi tạo request.
- Timeout sau lệnh tạo chuyển `UNKNOWN`. Đối soát theo mã đơn provider. Không retry checkout.
- READY yêu cầu máy tồn tại, `running`, IPv4 khớp, hạn máy đọc được, và không trùng dịch vụ khác.
- Không giao hoặc hiện mật khẩu trước READY và trước bàn giao.
- Xem credential VPS ghi audit, không ghi secret.
- Admin lọc và đối soát cấp phát. Nút cấp phát chỉ hiện khi live gate bật và lần cấp phát không cần đối soát.
- Khách thấy trạng thái cấp phát trên đơn và Tài khoản.

## Kiểm tra tập trung

`npx tsx --env-file=.env.local --env-file=.env scripts/cloudops-batch5-exit.ts` — PASS

- Payment verification
- Duplicate fulfillment / một OrderItem một máy
- Worker concurrency
- Worker crash recovery
- Provider create timeout
- UNKNOWN reconciliation
- Resource verification và READY
- Credential delivery guard
- Automatic gate OFF
- Live provisioning gate OFF
- Giá bán không đổi

`npx tsc --noEmit` — PASS

Manual fulfillment vẫn đi qua route giao hàng hiện có: kiểm tra READY trên provider trước khi lưu credential. Lượt này không bấm giao máy thật.

## BLOCKED_EXTERNAL

- Cấp phát OVHcloud live chưa chạy. Chưa có máy pilot và chưa được phép gọi lệnh có phí.
- OVHcloud chưa có payment method để đặt máy.
- Production chưa nhận code này.

# 17 — Phase 8, gia hạn, hết hạn, đối soát

## Quyết định lượt này

Owner yêu cầu làm tiếp Phase 8. Master plan: nhắc gia hạn, thu tiền, gia hạn nhà cung cấp, xử lý quá hạn, đối soát định kỳ.

Gia hạn thủ công. Khách trả KEYON theo giá bán đã chốt. KEYON không tự trừ tiền khách. KEYON chỉ tạo lệnh gia hạn OVHcloud sau khi đơn gia hạn đã thanh toán.

Thời hạn gia hạn dùng đúng ba SKU pilot. OVHcloud nhận `P1M`, `P6M`, `P1Y`.

Quá hạn: máy chuyển `EXPIRED`, hệ thống dừng máy, không xóa máy, không gia hạn OVHcloud.

Đồng bộ chỉ đọc không được kéo dài hạn KEYON chỉ vì hạn OVHcloud dài hơn, trừ khi đã có lần gia hạn KEYON thành công.

Tài khoản OVHcloud vẫn chưa có phương thức thanh toán và chưa có máy. Lượt này không gọi gia hạn thật.

## Làm

- Khách tạo đơn gia hạn từ Tài khoản KEYON. Đơn dùng checkout và SePay hiện có.
- Đơn gia hạn không cấp phát máy mới.
- Worker gia hạn máy sau thanh toán. Timeout thành `UNKNOWN`, lần sau chỉ đối soát.
- Nhắc email trước 7 ngày và trước 1 ngày.
- Quá hạn thì dừng máy.
- Admin thấy hạn KEYON, hạn OVHcloud và lần gia hạn.
- Webhook SePay không gọi OVHcloud.

## Không làm

- Không đổi `OrderStatus`, License Pool, hay webhook thanh toán.
- Không tự gia hạn khi khách chưa trả.
- Không xóa máy khi hết hạn.
- Không console, snapshot, backup.

## Nghiệm thu

- `npx tsx --env-file=.env.local --env-file=.env scripts/cloudops-phase8-exit.ts` PASS.
- Khách B không tạo được đơn gia hạn máy khách A.
- Đơn gia hạn chưa thanh toán không gọi OVHcloud.
- Đơn đã thanh toán gia hạn một lần. Lần quét sau không tạo đơn OVHcloud thứ hai.
- Máy quá hạn bị dừng và chuyển `EXPIRED`.
- Hạn OVHcloud dài hơn không tự kéo dài hạn KEYON khi chưa có gia hạn đã trả.

## Gate

Một chu kỳ gia hạn và một chu kỳ quá hạn trên máy thật. Chu kỳ thật chỉ chạy khi tài khoản CloudOps đã có máy và phương thức thanh toán.

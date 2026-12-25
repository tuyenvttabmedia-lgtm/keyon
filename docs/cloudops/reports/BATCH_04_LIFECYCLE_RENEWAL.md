# Batch 04 — Cloud Service Lifecycle & Renewal

Ngày: 2026-12-25. Chỉ local. Không deploy production. Không migrate production. Không gọi OVHcloud có phí.

## Đã có từ trước, giữ nguyên

- Tạo đơn gia hạn KEYON, chờ thanh toán, worker gia hạn sau đơn đã thanh toán.
- Timeout gia hạn chuyển `UNKNOWN` và lần quét sau chỉ đối soát.
- Nhắc D7/D1. Hết hạn chuyển `EXPIRED` và dừng máy. Không xóa lịch sử.
- Giá bán lấy từ variant đang mở. Không đổi giá.

## Đã bổ sung

- Tách trạng thái Order, Payment, CloudService, CloudResource và thao tác provider. Payment không thay trạng thái dịch vụ.
- Cổng thanh toán: cần `paidAt` và payment `SUCCEEDED` khi đơn có payment.
- Khóa một lần gia hạn mở, idempotency `cloudops-renew:{renewalId}`, claim trước khi gọi provider.
- Ghi `CloudOperation` cho `RENEW` và `EXPIRE_STOP`.
- Thông báo sắp hết hạn, đến hạn trong grace nếu grace > 0, thanh toán chưa xong, gia hạn thành công, gia hạn lỗi, đã hết hạn.
- Grace period đọc `CLOUDOPS_GRACE_HOURS`. Không đặt mặc định mới.
- Khôi phục sau thanh toán trễ khi hạn nhà cung cấp đã xác minh.
- Portal và Account: hạn, chu kỳ, gia hạn, thanh toán, grace nếu cấu hình > 0, nút gia hạn, lịch sử. Ownership kiểm tra phía server.
- Admin: sắp hết hạn, grace, hết hạn, hàng đợi, lỗi, UNKNOWN, đối soát và gửi lại có quyền fulfillment.

## Kiểm tra tập trung

`npx tsx --env-file=.env.local --env-file=.env scripts/cloudops-batch4-exit.ts` — PASS

- Ownership
- Không trùng lần gia hạn mở
- Chưa thanh toán không gọi OVHcloud
- Payment chưa SUCCEEDED không gia hạn
- Gia hạn sau thanh toán, gọi đồng thời chỉ một lệnh, có operation
- Timeout UNKNOWN, không đổi hạn
- Đối soát cập nhật hạn đã xác minh, không gửi lại lệnh
- Tạo đồng thời chỉ giữ một lần mở
- Hết hạn dừng máy, giữ tài nguyên
- Thanh toán trễ khôi phục dịch vụ
- Thông báo không gửi trùng
- Giá bán không đổi

`npx tsc --noEmit` — PASS

## BLOCKED_EXTERNAL

- Gia hạn OVHcloud live chưa chạy. Không có máy pilot và chưa được phép gọi lệnh có phí.
- Grace period khác 0 giờ chờ Owner. Cấu hình hiện tại là 0 giờ.
- Production chưa nhận code và migration này.

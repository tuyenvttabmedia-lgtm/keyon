# 11 — Phase 2, giao thủ công

## Quyết định lượt này

Owner yêu cầu làm Phase 2, bỏ qua kiểm tra phương thức thanh toán OVHcloud, viết code rồi audit luồng trước.

Lượt này không đặt máy trên OVHcloud và không gọi API tạo tài nguyên. Việc đặt máy thật vẫn do nhân viên làm trên console OVHcloud, sau khi đơn KEYON đã thanh toán.

## Làm

- Giữ fulfillment `MANUAL` cho SKU pilot. Đơn đã thanh toán vào `WAITING_HUMAN`.
- Inbox hiện tiêu đề đơn, gồm hệ điều hành khách đã chọn.
- Nhân viên ghi nhận máy đã tạo: tên máy, IPv4, hệ điều hành, datacenter Mumbai, tài khoản, mật khẩu, hạn dùng.
- Máy chủ từ chối bản ghi thiếu trường, sai hệ điều hành so với đơn, hoặc thiếu xác nhận đã tạo đúng một máy.
- Thông tin truy cập lưu trong `Delivery.payloadEnc`. `displayHint` chỉ có IPv4, không có mật khẩu.
- Khách xem thông tin truy cập ở đơn hàng và `/account/assets` sau khi đăng nhập đúng chủ đơn.
- Hủy thử dùng luồng hủy đơn `PENDING_PAYMENT` hiện có.
- Không thêm bảng CloudOps. Không mở `/admin/cloudops`. Đó là Phase 3.

## Không làm

- Không sửa webhook SePay, `OrderStatus`, License Pool.
- Không gọi `POST` đặt máy OVHcloud.
- Không hủy đơn đã thanh toán trong phase này. Hoàn tiền giữ nguyên quy trình hiện có.
- Không đổi giá bán.

## Nghiệm thu code

- `npx tsx scripts/cloudops-phase2-exit.ts` PASS.
- Payload pilot thiếu mật khẩu, sai IP, hoặc lệch hệ điều hành bị từ chối.
- Bản ghi giao cho khách không đưa mật khẩu vào `displayHint`.
- `CS` không có quyền fulfillment.
- Webhook SePay và `markPaymentSucceeded` không gọi OVHcloud.

## Gate Phase 2

Gate roadmap vẫn là một đơn thật đi hết luồng và một lần hủy thử. Audit lượt này chứng minh luồng code. Đơn máy thật chỉ chạy khi Owner yêu cầu đặt máy trên OVHcloud.

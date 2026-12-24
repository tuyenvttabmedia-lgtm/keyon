# 06 — Risk register

| ID | Mức | Khả năng | Ảnh hưởng | Rủi ro | Giảm thiểu | Owner / phụ thuộc |
|---|---|---|---|---|---|---|
| R1 | P0 | Trung bình | Mất tiền, tạo máy trùng | Retry queue fulfillment 5 lần nếu dùng lại cho lệnh checkout OVHcloud | Queue Cloud riêng. Timeout = `UNKNOWN`. Reconcile trước khi tạo lại. | Engineering, trước Phase 5 |
| R2 | P0 | Trung bình | Lộ toàn bộ máy khách | Token API quyền rộng, hoặc secret nằm trong log / client | Quyền hẹp, mã hóa khi lưu, không commit secret | Owner + Engineering |
| R3 | P0 | Trung bình | Khách A điều khiển máy khách B | Portal hoặc API không kiểm tra ownership phía server | Mọi API portal kiểm tra `userId` với `CloudService` | Engineering, Phase 7 |
| R4 | P1 | Còn lại ở billing | Không đặt được máy, hoặc vi phạm điều khoản | Subsidiary `WE`, 2FA và quyền đọc đã xác minh. Phương thức thanh toán OVHcloud vẫn 0 tại Phase 0. Owner bỏ qua kiểm tra này cho code và audit Phase 2. Partner Program vẫn chờ. | Không đặt máy thật trong lượt code Phase 2. | Owner |
| R5 | P1 | Trung bình | Webhook SePay chậm hoặc lỗi | Gọi OVHcloud trong webhook hoặc trong `markPaymentSucceeded` | Giữ webhook như hiện tại. Cấp phát ở worker. | Engineering |
| R6 | P1 | Trung bình | KEYON trả tiền OVHcloud khi khách đã hết hạn | Chưa có gia hạn và dừng máy theo hạn | Phase 8 trước khi bán số lượng lớn. Phase 2 đã có checklist tay. | Owner + Ops |
| R7 | P1 | Trung bình | Một đơn tạo nhiều máy ngoài ý muốn | Checkout cho quantity 1–5 với SKU không có rule riêng | Pilot khóa quantity 1 | Engineering, Phase 1 |
| R8 | P1 | Thấp đến trung bình | Cookie không sang được subdomain, hoặc cookie quá rộng | `keyon_session` không có `Domain`. Mở `*.keyon.vn` sẽ gửi cookie cửa hàng sang portal. | Session exchange. Không wildcard cookie. | Engineering, Phase 7 |
| R9 | P2 | Trung bình | Sai giá, lỗ | Giá bán đã chốt theo catalog `WE` và tỷ giá 26.150. Backup Standard trên catalog còn ghi phí, trong khi trang OVHcloud nói backup tuần được gồm. Giá Phase 1 chưa cộng backup. | Giá Phase 2 giữ nguyên. Đối chiếu phí backup khi đặt máy thật. Không đổi giá bán theo tỷ giá ngày. | Owner |
| R10 | P2 | Trung bình | Dedicated / Public Cloud bị thiết kế như VPS | Endpoint và chu kỳ phí khác nhau, Dedicated còn khác theo region | Adapter theo product family. Không live ngoài pilot. | Engineering |
| R11 | P2 | Trung bình | Mật khẩu root lộ khi giao thủ công | Nhân viên dán mật khẩu vào ghi chú hoặc email thường | Dùng `Delivery.payloadEnc`. Không log payload. | Ops |
| R12 | P2 | Thấp | Sự cố máy khách bị hiểu là sự cố keyon.vn | Dùng chung tài khoản production | Master plan: tài khoản CloudOps đã tách. Giữ nguyên. | Owner |
| R13 | P3 | Trung bình | Làm phình admin | Tạo menu cho tính năng chưa có | Không tạo UI placeholder | Engineering |

P0 = chặn LIVE. P1 = chặn phase tương ứng. P2 = phải có trước khi mở rộng. P3 = vệ sinh triển khai.

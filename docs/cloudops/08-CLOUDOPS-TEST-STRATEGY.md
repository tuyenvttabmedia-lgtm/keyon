# 08 — Chiến lược test

## Batch 00

Không có test hành vi mới vì không đổi code. Đã đọc repo và tài liệu. Không chạy lệnh ghi DB.

## Các batch sau

Mỗi batch ghi rõ môi trường: local, test, production. Không coi mock là LIVE.

| Lớp | Việc cần chứng minh |
|---|---|
| Hồi quy cửa hàng | Đơn license hiện tại vẫn PAID → fulfillment như cũ. Webhook SePay không gọi OVHcloud. |
| Manual | Đơn VPS vào `WAITING_HUMAN`. Giao một lần. Giao lại không tạo delivery thứ hai. |
| Ownership | Khách A không đọc được service của khách B. |
| Idempotency | Cùng một đơn, hai lần cấp phát, chỉ một máy. |
| Timeout | Provider không trả lời: trạng thái `UNKNOWN`, không checkout lần hai. |
| Secret | Response API và log không chứa token, mật khẩu máy. |
| Quyền admin | `CS` không cấp phát. Request không session bị từ chối. |
| Quantity | Pilot từ chối quantity khác 1 nếu Owner chốt một máy một đơn. |
| Portal | Cookie `keyon.vn` không tự xác thực `vps.keyon.vn` nếu chưa có session exchange. Trang portal có `noindex`. |

## Dữ liệu test

- Không dùng tài khoản OVHcloud production của KEYON.
- Lệnh có phí chỉ chạy trên tài khoản CloudOps, sau khi Owner duyệt batch đó.
- Máy thử phải hủy sau khi ghi nhận, để không phát sinh phí kéo dài.

## Không đạt nếu

- Chỉ có stub trả về thành công.
- Chưa có credential nhưng báo cáo ghi đã kết nối OVHcloud.
- Test local xanh nhưng chưa đối chiếu Control Panel trên máy thử, khi batch đó yêu cầu LIVE hoặc READ_ONLY thật.

# 13 — Phase 4, đọc và đồng bộ trạng thái

## Quyết định lượt này

Owner yêu cầu làm Phase 4 theo từng phase. Nếu việc còn lại chỉ là đọc production để lấy lại các gói VPS thì bỏ qua, vì catalog pilot đã chốt ở Phase 0 và Phase 1. Lượt này làm phần còn lại của Phase 4: kết nối OVHcloud chỉ đọc và đồng bộ trạng thái máy đã ghi nhận.

Không chuyển sang Phase 5. Chưa gọi API đặt máy, checkout, start, stop, reboot hay gia hạn.

## Làm

- Client OVHcloud chỉ nhận `GET`. Đường dẫn ngoài danh sách đọc bị từ chối trước khi gửi.
- Khóa Application Key, Application Secret, Consumer Key lấy từ môi trường máy chủ, rồi lưu mã hóa trên `CloudProviderCredential`. Bảng tài khoản không chứa secret.
- Đọc `GET /me`, `GET /vps`, và với từng máy đã ghi: thông tin máy, IP, hạn `serviceInfos`, datacenter, ảnh hệ điều hành đang cài.
- Đồng bộ IP, datacenter, hệ điều hành, trạng thái máy và hạn dùng vào `CloudResource` / `CloudService`.
- Timeout hoặc lỗi đọc chuyển tài nguyên sang `UNKNOWN`, giữ IP đã lưu, không tạo máy mới.
- Máy không còn trên tài khoản chuyển `MISSING`.
- Admin xem trạng thái đồng bộ tại `/admin/cloudops` và bấm đồng bộ. `CS` xem, không bấm đồng bộ.
- Worker đồng bộ chỉ đọc theo chu kỳ. Không gắn vào webhook SePay hay `markPaymentSucceeded`.
- Khách thấy IP, hạn và trạng thái máy đã đồng bộ ở `/account/assets`.

## Không làm

- Không đọc lại catalog gói VPS.
- Không `POST`, `PUT`, `DELETE` OVHcloud.
- Không đổi giá bán.
- Không mở `vps.keyon.vn`.
- Không đưa secret vào repo, log, hay response API.

## Nghiệm thu

- `npx tsx --env-file=.env.local --env-file=.env scripts/cloudops-phase4-exit.ts` PASS.
- Client từ chối đường dẫn catalog và mọi method khác `GET`.
- Đồng bộ một máy giả lập cập nhật IP, trạng thái và hạn.
- Timeout giữ `UNKNOWN`. Máy biến mất thành `MISSING`.
- Response đồng bộ không chứa khóa hay mật khẩu.
- `CS` không có quyền đồng bộ.

## Gate

Gate roadmap là trạng thái KEYON khớp Control Panel trên máy thử. Nếu tài khoản CloudOps chưa có máy, code và kết nối đọc vẫn làm xong; đối chiếu máy thật ghi là giới hạn, không đặt máy trong phase này.

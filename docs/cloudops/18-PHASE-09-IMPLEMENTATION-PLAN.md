# 18 — Phase 9, console, snapshot, backup

## Quyết định lượt này

Owner yêu cầu làm tiếp Phase 9. Roadmap ghi console, snapshot, backup, Dedicated Server và Public Cloud. Pilot VPS chưa có máy thật, nên lượt này chỉ làm lớp VPS trên portal và audit hai dòng sản phẩm kia.

Dedicated Server và Public Cloud không mở bán, không checkout, không dùng lại hàm đặt máy VPS.

Console, ảnh chụp và sao lưu chỉ chạy sau khi server kiểm tra máy thuộc khách đang đăng nhập. Máy hết hạn vẫn xem được trạng thái, nhưng không mở console, không tạo ảnh chụp, không khôi phục.

Khôi phục ảnh chụp, xóa ảnh chụp và khôi phục sao lưu ghi đè dữ liệu máy. Các lệnh đó cần xác nhận.

Không bật thêm tùy chọn sao lưu trả phí. Giá bán pilot giữ nguyên vì phí backup chưa đối chiếu trên máy thật.

Lượt này không gọi console, ảnh chụp hay khôi phục trên OVHcloud thật.

## Làm

- Portal mở console KVM bằng URL do OVHcloud trả về, chỉ khi URL là HTTPS và thuộc miền OVHcloud.
- Xem ảnh chụp hiện có, tạo ảnh chụp khi chưa có, khôi phục hoặc xóa sau khi xác nhận.
- Xem sao lưu tự động và các điểm khôi phục đang có. Khôi phục toàn bộ máy từ một điểm đã liệt kê.
- Khách B không thao tác được máy khách A.
- Webhook SePay không gọi các lệnh này.

## Không làm

- Không reinstall.
- Không đổi mật khẩu máy khi khôi phục.
- Không bán Dedicated Server hoặc Public Cloud.
- Không đổi giá bán, Order, Payment hay License Pool.

## Nghiệm thu

- `npx tsx --env-file=.env.local --env-file=.env scripts/cloudops-phase9-exit.ts` PASS.
- Khách B bị từ chối và lệnh đó không gọi OVHcloud.
- URL console ngoài miền cho phép bị loại.
- Khôi phục khi chưa xác nhận không gọi OVHcloud.
- Máy hết hạn không mở console và không khôi phục.

## Gate

Một lần mở console, một ảnh chụp và một lần đọc sao lưu trên máy thật. Chu kỳ thật chỉ chạy khi tài khoản CloudOps đã có máy.

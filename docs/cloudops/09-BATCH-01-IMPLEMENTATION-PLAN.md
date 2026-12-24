# 09 — Batch 01, đề xuất sau khi Owner duyệt

Batch 01 **chưa được làm**. File này chỉ là đề xuất.

## Mục tiêu

Hoàn tất Phase 0 ở mức đọc, và chốt đầu vào cho catalog. Vẫn chưa mua máy bằng code, chưa migration.

## Được làm nếu Owner duyệt

1. Owner xác nhận checklist tài khoản CloudOps: subsidiary, 2FA, billing, email công ty. Không dán secret vào chat hay repo.
2. Nếu Owner cấp quyền đọc tạm thời trên máy vận hành: gọi `GET /me` và đọc catalog VPS. Không checkout.
3. Đọc DB production chỉ SELECT: slug, SKU, `fulfillmentStrategy`, `deliverableType`, `priceVnd`, `costVnd` của `cloud-server`.
4. Chốt với Owner: một variant pilot, một region, quantity 1 hay không, giá bán.
5. Cập nhật tài liệu Batch 00 bằng số liệu đã xác minh.

## Không làm trong Batch 01

- Không sửa schema.
- Không thêm `/admin/cloudops`.
- Không đổi giá production nếu Owner chưa chốt giá.
- Không deploy vì Batch 01 này chưa có thay đổi runtime. Nếu Owner muốn đổi nội dung catalog thì đó là việc riêng, có commit và deploy theo quy trình KEYON.
- Không bật provisioning.

## File dự kiến

- Cập nhật `docs/cloudops/04-OVHCLOUD-API-FEASIBILITY.md` với kết quả đọc tài khoản.
- Cập nhật `docs/cloudops/01-CURRENT-SYSTEM-AUDIT.md` với strategy thật của variant VPS Linux.
- Thêm `docs/cloudops/reports/BATCH_01_READINESS_REPORT.md`.

## Nghiệm thu

- Có subsidiary và kiểu xác thực đã xác minh, hoặc ghi rõ vì sao chưa xác minh được.
- Có danh sách variant VPS Linux đang bán, lấy từ DB.
- Có một plan pilot được Owner chọn, hoặc ghi blocker.
- Không có lệnh tạo tài nguyên OVHcloud.

## Rollback

Batch 01 đề xuất không đổi runtime. Nếu lỡ có thay đổi catalog, rollback bằng bản ghi giá và nội dung trước đó.

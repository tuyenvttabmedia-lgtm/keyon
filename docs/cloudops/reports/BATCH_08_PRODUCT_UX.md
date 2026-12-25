# Batch 08 — Product UX Polish & Customer Experience Completion

Ngày: 2026-12-25. Chỉ local. Không deploy production. Không migrate production. Không bật cấp phát live hoặc tự động. Reinstall vẫn tắt. Không tạo VPS thật. Không gọi OVHcloud API có phí. Giá bán VPS giữ nguyên: 1 tháng 454.000, 6 tháng 2.583.000, 12 tháng 4.622.000. Dedicated Server và Public Cloud chưa mở bán.

Baseline: `28d4a6b`.

## Đã hoàn thiện

- Danh mục VPS Linux: chọn thời hạn, khu vực Mumbai, hệ điều hành, giá theo SKU.
- Checkout Cloud Services kiểm tra SKU, mapping đang bật, family VPS, plan, datacenter, hệ điều hành và số lượng 1. Giá lấy từ máy chủ.
- SKU cloud ngoài pilot bị từ chối khi đặt hàng. Catalog không hiện Dedicated hoặc Public Cloud như sản phẩm mua được.
- Trang xác nhận đơn tách thanh toán thành công khỏi cấp phát: chờ thanh toán, chờ cấp phát, đang cấp phát, đang xác minh, đã sẵn sàng, cần xử lý.
- Thông tin truy cập không hiện trước khi máy có tài nguyên đã ghi nhận.
- Tài khoản hiện danh sách dịch vụ theo family, trạng thái, ngày bắt đầu, hạn dùng, chu kỳ, gia hạn, thanh toán, thao tác và lịch sử gia hạn.
- Portal dịch trạng thái gia hạn, tài nguyên và thanh toán. Dedicated và Public Cloud chỉ hiện dữ liệu đã ghi, không có nút thao tác chưa có backend.
- Thông báo cấp phát sẵn sàng, cấp phát thất bại và cấp phát cần đối soát dùng email queue và `UserNotification`, không gửi trùng cùng tiêu đề và đường dẫn.
- Catalog local VPS Linux được khôi phục đủ 3 thời hạn và thông số đã chốt. Giá không đổi.

## Kiểm tra tập trung

`scripts/cloudops-batch8-exit.ts` — PASS local

- Cấu hình sản phẩm và mapping
- Giá phía máy chủ
- Checkout Cloud Services
- Checkout license hiện có
- Nhãn trạng thái đơn
- Không giao credential trước READY

`npx tsc --noEmit` — PASS

Không chạy lại Batch 01–07. Không chạy full Phase 1–9.

## Browser

- `/products/cloud-server`: chọn thời hạn 6 tháng, giá 2.583.000, khu vực Mumbai, hệ điều hành.
- `/categories/cloud`: chỉ VPS Linux.
- `/services/cloud-server`: Dedicated và Public Cloud ghi chưa mở bán tự phục vụ.
- Checkout đơn VPS local: cấu hình, giá máy chủ, copy cấp phát tách khỏi thanh toán.
- `/account/assets` với phiên local: lịch sử license vẫn hiện. Tài khoản này chưa có dịch vụ cloud.
- Mobile 390px trên trang VPS: cấu hình, thời hạn và nút đăng ký hiện đủ.
- Admin CloudOps chưa vào được vì tài khoản staff local chưa bật 2FA.
- Portal chưa xác minh: handoff local chuyển sang host portal.

## Chưa xác minh

- Portal sau đăng nhập.
- Admin CloudOps sau 2FA.
- Luồng thanh toán SePay thật.

## BLOCKED_EXTERNAL

- Dedicated Server: kiểm tra tồn kho và đặt máy.
- Public Cloud: tạo project và import usage live.
- Cấp phát VPS live vẫn tắt.

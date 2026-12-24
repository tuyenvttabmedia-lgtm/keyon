# 10 — Phase 1, catalog pilot và checkout

## Làm

- Trang `/products/cloud-server` bán một plan: VPS Linux VPS-2.
- Thời hạn 1 tháng, 6 tháng, 12 tháng. Giá cố định, đã gồm VAT.
- Khách chọn hệ điều hành. Hệ điều hành được ghi vào tiêu đề dòng đơn.
- Số lượng khóa 1, cả giao diện và checkout.
- Variant cũ tắt bán, không xóa.
- Fulfillment vẫn `MANUAL`. Đơn đã thanh toán chờ người xử lý.

## Không làm

- Không gọi API đặt máy OVHcloud.
- Không thêm bảng CloudOps.
- Không mở `/admin/cloudops`.
- Không đổi SePay, Order status, License Pool.

## Giá

| SKU | Thời hạn | Giá bán | Giá vốn |
|---|---|---|---|
| `KYN-CS-VPS2-1M` | 1 tháng | 454.000 | 274.575 |
| `KYN-CS-VPS2-6M` | 6 tháng | 2.583.000 | 1.565.483 |
| `KYN-CS-VPS2-1Y` | 12 tháng | 4.622.000 | 2.800.665 |

Tỷ giá chốt giá bán: 26.150. Giá vốn dùng cùng tỷ giá lần đầu. Các lần thống kê sau được lấy tỷ giá ngày, giá bán không đổi.

## Nghiệm thu

- `npx tsx scripts/cloudops-pilot-exit.ts` PASS.
- Trang sản phẩm hiện VPS-2, Mumbai, chọn hệ điều hành, không còn Basic / Standard / Business / Pro.
- Checkout từ chối số lượng khác 1 và từ chối hệ điều hành ngoài danh sách.
- Không có lệnh tạo máy OVHcloud.

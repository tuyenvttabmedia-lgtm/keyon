# 03 — Khoảng trống dữ liệu

Batch 00 **không** tạo schema và **không** migration. Phase 3 tạo `CloudProviderAccount`, `CloudPlanMapping`, `CloudService`, `CloudResource`. Mật khẩu máy không nằm trên các bảng này.

## Tái sử dụng

| Nhu cầu CloudOps | Model hiện có | Ghi chú |
|---|---|---|
| Khách | `User` | Đủ để gắn chủ sở hữu. |
| Đơn và dòng đơn | `Order`, `OrderItem` | Không thêm trạng thái Order. |
| Giá bán | `ProductVariant.priceVnd` | Giá khách trả. |
| Giá vốn gần đúng | `ProductVariant.costVnd` | Một số, không phải sổ chi phí theo từng lần đặt OVHcloud. |
| Nhà cung cấp | `Supplier` | Có thể thêm một supplier OVHcloud CloudOps sau này. |
| Hàng chờ giao | `FulfillmentJob` | Vẫn dùng cho việc giao thông tin cho khách. |
| Thông tin truy cập | `Delivery.payloadEnc` | Đã mã hóa. |
| Nhật ký | `AuditLog` | Dùng được cho hành động admin. Chưa đủ cho từng lần gọi provider. |

## Chưa có, cần ở batch sau

Đề xuất tối thiểu cho pilot VPS. Không tạo cả danh sách entity trong master plan ngay.

| Entity đề xuất | Việc cần lưu | Bắt buộc cho pilot |
|---|---|---|
| `CloudProviderAccount` | Tài khoản OVHcloud CloudOps, khu vực API, subsidiary | Có, trước khi gọi API |
| `CloudProviderCredential` | Secret đã mã hóa, không plaintext | Có, trước LIVE |
| `CloudPlanMapping` | Variant KEYON ↔ planCode, region, OS, duration OVHcloud | Có |
| `CloudService` | Dịch vụ bán cho khách, gắn `orderItemId`, hạn dùng, giá bán | Có |
| `CloudResource` | `serviceName` OVHcloud, IP, region, trạng thái provider | Có |
| `CloudProvisionAttempt` | Idempotency key, cart/order OVHcloud, trạng thái, lỗi, `UNKNOWN` | Có, trước khi đặt máy bằng API |
| `CloudCostRecord` | Chi phí provider theo lần đặt / gia hạn | Có bản tối thiểu trước đối soát |
| `CloudUsageSnapshot` | Public Cloud | Chưa |

## Ràng buộc phải có khi tạo bảng

- Một `orderItemId` không tạo hai `CloudService` đang hiệu lực, trừ khi quantity > 1 được thiết kế rõ.
- `providerResourceId` unique trong một `CloudProviderAccount`.
- Một `CloudService` có thể có nhiều `CloudResource` — cần cho Public Cloud sau này, pilot VPS thường là một máy.
- Trạng thái cấp phát không ghi đè `Order.status`.
- Secret và mật khẩu máy không lưu plaintext, không ghi log.

## Không đề xuất

- Không thêm cột vào `Order` cho IP hay `serviceName`.
- Không dùng `LicenseItem` để biểu diễn VPS.
- Không dùng `costVnd` làm nguồn đối soát duy nhất.

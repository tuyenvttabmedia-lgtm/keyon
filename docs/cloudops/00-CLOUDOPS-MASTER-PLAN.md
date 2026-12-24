# KEYON CloudOps — Master plan (đã áp dụng vào KEYON)

Nguồn: `KEYON_CLOUDOPS_MASTER_PLAN_v1.2.md` (Owner + GPT).  
Trạng thái: **Batch 00 only**. Chưa code, chưa migration, chưa gọi API OVHcloud có side effect.

Tài liệu này giữ các quyết định Owner đã chốt, và ghi những chỗ phải chỉnh khi áp vào repo KEYON hiện tại. Chi tiết bằng chứng nằm ở các file audit cùng thư mục.

## Quyết định giữ nguyên

| Hạng mục | Quyết định |
|---|---|
| Nhà cung cấp đầu tiên | OVHcloud |
| Tài khoản | Tài khoản CloudOps mới, tách khỏi tài khoản đang chạy production KEYON |
| Mô hình tài khoản | `single` — một tài khoản CloudOps cho giai đoạn đầu |
| Website bán | `keyon.vn` |
| Admin | `keyon.vn/admin` |
| CloudOps Admin | `keyon.vn/admin/cloudops` — chưa tạo trong Batch 00 |
| Portal khách | `vps.keyon.vn` — giai đoạn sau |
| Tài khoản khách | Dùng chung tài khoản KEYON |
| Pilot | 1 VPS Linux, 1 plan, 1 region, 1 workflow |
| Đích cuối | Tự động cấp phát sau thanh toán, bật theo từng SKU đã kiểm thử |

## Chỉnh khi áp vào KEYON

1. **Không viết lại Order, Payment, SePay, License Pool, fulfillment hiện tại.** CloudOps là domain riêng, liên kết `Order` / `OrderItem` / `User`.
2. **Không thêm trạng thái `OrderStatus`.** Trạng thái cấp phát nằm trên bản ghi CloudOps. `OrderStatus` hiện có: `DRAFT`, `PENDING_PAYMENT`, `PAID`, `FULFILLING`, `COMPLETED`, `CANCELLED`, `PAYMENT_FAILED`.
3. **Không nhét VPS vào License Pool.** VPS hiện giao thủ công qua `FulfillmentJob` + `Delivery`.
4. **Không dùng lại nguyên `SupplierProvisioner` của Pax8 cho VPS.** Interface đó trả một deliverable. VPS cần theo dõi tài nguyên, IP, hạn dùng, gia hạn. Có thể tái sử dụng ý tưởng `upstreamRequestId`, không tái sử dụng nguyên luồng.
5. **Queue fulfillment hiện retry 5 lần.** Lệnh đặt máy OVHcloud không được retry mù. Cloud job cần chính sách retry riêng.
6. **Cookie phiên hiện không gắn `Domain`.** `vps.keyon.vn` sẽ không nhận cookie `keyon_session` của `keyon.vn`. Cần session exchange, không mở cookie `*.keyon.vn` mặc định.
7. **Số lượng checkout mặc định 1–5.** Pilot VPS phải khóa số lượng 1 cho đến khi có quy tắc riêng. Một đơn quantity > 1 sẽ tạo nhiều máy nếu không kiểm soát.
8. **Xác thực OVHcloud chưa được giả định là Bearer.** Developer Hub đang hướng dẫn Bearer token. API cổ điển dùng Application Key, Application Secret, Consumer Key. Phải xác minh trên tài khoản CloudOps thật trước khi code adapter.
9. **Dedicated Server và Public Cloud chỉ audit khả năng.** Không live trong pilot. Endpoint đặt hàng Dedicated khác nhau theo khu vực tài khoản.
10. **Tài khoản CloudOps mới đã tách khỏi production.** Không còn coi việc dùng chung tài khoản là blocker. Trước LIVE vẫn phải xác minh billing, 2FA, quyền API, điều khoản, và quyền đặt hàng. Partner Program không phải bằng chứng đủ.

## Phạm vi Batch 00

Được làm: đọc repo, đọc tài liệu OVHcloud công khai, viết tài liệu trong `docs/cloudops/`.

Không làm: sửa source nghiệp vụ, schema, migration, ghi DB, deploy, thêm secret, gọi API tạo tài nguyên, đổi worker production.

Sau Batch 00: dừng để Owner duyệt Batch 01.

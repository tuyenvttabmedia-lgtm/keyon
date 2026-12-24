# Phase 9 — Audit Dedicated Server và Public Cloud

Verdict: `AUDIT_ONLY`

Dedicated Server và Public Cloud chưa mở bán trên KEYON. Không có SKU pilot, không có checkout, không có worker cấp phát.

## Dedicated Server

- Đặt hàng EU dùng `POST /order/cart/{cartId}/dedicated`, trạng thái Beta trên tài liệu OVHcloud.
- Guide US dùng `/order/cart/{cartId}/baremetalServers`.
- Endpoint khác VPS và khác theo khu vực tài khoản.
- Không dùng hàm đặt máy VPS cho Dedicated Server.

## Public Cloud

- Project tạo bằng giỏ `project.2018`, rồi checkout.
- Instance tạo bằng `POST /cloud/project/{serviceName}/instance`.
- Phí theo usage, khác VPS thuê theo tháng.
- Không mô hình hóa Public Cloud như một VPS một giá một tháng.

## Không làm

- Không thêm sản phẩm Dedicated hoặc Public Cloud vào catalog.
- Không gọi API tạo project, instance hay máy chủ riêng.
- Không đổi giá VPS pilot.

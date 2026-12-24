# 04 — Khả năng API OVHcloud

Batch 00 đọc tài liệu công khai. Phase 0 đã gọi API chỉ đọc bằng tài khoản CloudOps. Không tạo tài nguyên, không checkout.

Phân loại:

- **Verified docs**: có trong tài liệu hoặc API reference chính thức đã đọc.
- **Not verified on account**: chưa gọi bằng tài khoản CloudOps của KEYON.
- **Commercial**: cần xác nhận điều khoản / quyền đặt hàng.
- **Region-dependent**: endpoint khác nhau theo khu vực.

## Xác thực

| Mục | Kết luận | Mức |
|---|---|---|
| API cổ điển | Application Key, Application Secret, Consumer Key, chữ ký request | Verified docs — [First steps](https://docs.ovhcloud.com/en/guides/manage-and-operate/api/first-steps) |
| Developer Hub hiện tại | Bearer token tạo trong Console | Verified docs — [developers.eu.ovhcloud.com](https://developers.eu.ovhcloud.com/) |
| Cách tài khoản CloudOps KEYON đang dùng | Application Key, Application Secret, Consumer Key. `GET /me` trả 200. | Verified on account |
| Subsidiary | `WE`, quốc gia `VN`, tiền `USD` | Verified on account |
| Quyền khóa đọc | `GET /me`, `GET /me/*`, `GET /order/catalog/*`, `GET /vps`, `GET /vps/*` | Verified on account |
| Danh sách máy | `GET /vps` trả 200, hiện 0 máy | Verified on account |
| Catalog dùng để bán | `ovhSubsidiary=WE`, thuế 0%, VPS-2 tháng 10 USD | Verified catalog |
| 2FA | 1 TOTP. SMS 0. U2F 0. | Verified on account |
| Phương thức thanh toán | `GET /me/payment/method` trả 0 | Verified on account |

Adapter không được hard-code một kiểu xác thực trước khi thử đăng nhập đọc `GET /me` trên tài khoản CloudOps.

## VPS

Nguồn: [How to order a VPS](https://docs.us.ovhcloud.com/en/bare-metal-cloud/vps/order-vps) và API reference EU.

| Bước | Endpoint | Side effect | Mức |
|---|---|---|---|
| Tạo giỏ | `POST /order/cart` | Không mua máy | Verified docs |
| Gán giỏ | `POST /order/cart/{cartId}/assign` | Gắn giỏ vào tài khoản | Verified docs |
| Xem offer | `GET /order/cart/{cartId}/vps` | Đọc | Verified docs — API reference Bare Metal Cloud |
| Thêm VPS | `POST /order/cart/{cartId}/vps` | Thêm vào giỏ, chưa chắc đã trừ tiền | Verified docs |
| Cấu hình | `POST /order/cart/{cartId}/item/{itemId}/configuration` | Datacenter, OS | Verified docs — guide US |
| Xem checkout | `GET /order/cart/{cartId}/checkout` | Đọc điều khoản và giá | Verified docs |
| Đặt hàng | `POST /order/cart/{cartId}/checkout` | **Có thể phát sinh phí** nếu `autoPayWithPreferredPaymentMethod` | Verified docs |
| Quản lý máy | `/vps/{serviceName}` | Start/stop/reboot tùy operation | Verified docs ở mức tên route; từng operation chưa audit hết |
| Gia hạn | `GET /vps/{serviceName}/serviceInfos`, `POST /service/{serviceId}/renew` | **Phát sinh phí** | Verified docs — [Renewing services](https://docs.ovhcloud.com/en/guides/account-and-service-management/managing-billing-payments-and-services/renewing-service-via-api) |

Subsidiary và datacenter phụ thuộc tài khoản. Guide US dùng `ovhSubsidiary: US`. Tài khoản KEYON phải xác minh subsidiary thật trước khi map plan.

**Kết luận VPS:** Phase 1 dùng được plan `vps-2027-model2`, datacenter `YNM`, giá catalog `WE`. Chưa bật đặt máy: phương thức thanh toán OVHcloud vẫn 0, và Phase 1 không gọi checkout OVHcloud.

## Dedicated Server

| Mục | Kết luận | Mức |
|---|---|---|
| EU reference | `POST /v1/order/cart/{cartId}/dedicated`, trạng thái **Beta** | Verified docs — [Dedicated Servers order API](https://developers.eu.ovhcloud.com/reference/orders/bare-metal-cloud/dedicated-servers/) |
| US guide | `GET/POST /order/cart/{cartId}/baremetalServers` | Verified docs — [Order a dedicated server](https://docs.us.ovhcloud.com/en/bare-metal-cloud/dedicated-servers/order-dedicated-server) |
| Giao máy | Có thể lâu hơn VPS, phụ thuộc tồn kho | Assumption, cần đo trên tài khoản |
| Pilot | Không live | Quyết định plan |

Không dùng chung một hàm đặt hàng VPS cho Dedicated Server.

## Public Cloud

| Mục | Kết luận | Mức |
|---|---|---|
| Tạo project | Giỏ hàng `planCode` `project.2018`, rồi checkout | Verified docs — [Order Public Cloud project](https://docs.ovhcloud.com/en/guides/account-and-service-management/managing-billing-payments-and-services/order-project-api) |
| Tạo instance | `POST /cloud/project/{serviceName}/instance` | Verified docs — guide Public Cloud getting started |
| Discovery mode | Project đầu có thể chưa tạo được resource | Verified docs — [Create a Public Cloud project](https://docs.ovhcloud.com/en/guides/public-cloud/cross-functional/create-a-public-cloud-project) |
| Tính phí | Theo usage / giờ hoặc tháng, khác VPS thuê tháng | Verified ở mức mô hình sản phẩm; bảng giá tài khoản chưa đọc |
| Pilot | Không live | Quyết định plan |

Public Cloud không được mô hình hóa như một VPS một giá một tháng.

## Điều khoản và quyền bán

| Mục | Kết luận | Mức |
|---|---|---|
| Điều khoản chung quốc tế | Có tính đến dịch vụ dùng thay cho bên thứ ba; chủ tài khoản chịu trách nhiệm | Verified docs — General Terms, mục trách nhiệm của Client |
| Trang VPS reseller | OVHcloud hướng dẫn tham gia Partner Program | Verified docs — [VPS reseller](https://www.ovhcloud.com/en/vps/vps-reseller/) |
| Partner Program đã duyệt hay chưa | Owner chưa đưa bằng chứng vào batch này | Commercial |
| Tài khoản CloudOps đã tách production | Owner xác nhận trong master plan | Chưa kiểm tra đăng nhập trong Batch 00 |
| Quyền đặt hàng API trên tài khoản mới | Chưa thử | Not verified on account |

## Việc phải làm trước Batch có gọi API

1. Xác nhận subsidiary và endpoint của tài khoản CloudOps.
2. Đăng nhập chỉ đọc: `GET /me`, liệt kê quyền token.
3. Đọc catalog VPS, không checkout.
4. Xác nhận phương thức thanh toán và 2FA bằng checklist Owner, không đưa secret vào repo.
5. Ghi lại câu trả lời thương mại nếu đã hỏi OVHcloud.

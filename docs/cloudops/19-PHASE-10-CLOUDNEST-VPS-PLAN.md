# 19 — Phase 10, Cloud VPS Việt Nam qua CloudNest

## Quyết định đã duyệt (2026-12-28)

- Thêm dòng Cloud VPS Việt Nam chạy trên CloudNest. Giữ nguyên VPS quốc tế, Dedicated Server và Web Hosting của OVHcloud.
- Khách chỉ thấy thương hiệu KEYON. Tên nhà cung cấp chỉ hiện trong trang quản trị.
- KEYON nạp ví CloudNest qua tài khoản công ty, nên giá vốn gồm VAT 10%.
- Giá bán = giá cấp Đồng × 1,1 × 1,3, làm tròn lên đến nghìn đồng.
- Giá niêm yết đã bao gồm VAT, giống toàn bộ KEYON.
- Chu kỳ 1, 6 và 12 tháng. Chu kỳ 12 tháng tính trên giá vốn đã giảm 10% của CloudNest.
- Mỗi đơn một máy. Khách chọn khu vực `auto`, `hcm` hoặc `hn`.
- Cấu hình thêm khi đặt máy: CPU, RAM, ổ cứng theo bội số 10 GB, IPv4 và sao lưu 7 hoặc 30 ngày. Giá bán cấu hình thêm dùng cùng công thức với gói: giá vốn gồm VAT × 1,3, làm tròn lên đến nghìn đồng. Gia hạn tính lại phần thêm theo giá vốn hiện tại. Giám sát chưa bán vì cảnh báo đang về tài khoản nhà cung cấp, chưa về khách. Coolify và aaPanel chưa có trên API tạo máy.
- Windows dùng cùng giá với Linux, chỉ bán từ VN-3.

## Danh mục

| Gói | CloudNest | Cấu hình | Giá vốn gồm VAT/tháng | 1 tháng | 6 tháng | 12 tháng |
|---|---|---|---|---|---|---|
| VN-1 | `vpscb2` | 1 vCPU, 2 GB, 20 GB | 108.900 | 142.000 | 850.000 | 1.529.000 |
| VN-2 | `vpscb3` | 2 vCPU, 2 GB, 20 GB | 138.600 | 181.000 | 1.082.000 | 1.946.000 |
| VN-3 | `vpscb4` | 2 vCPU, 4 GB, 60 GB | 158.400 | 206.000 | 1.236.000 | 2.224.000 |
| VN-4 | `vpscb5` | 4 vCPU, 4 GB, 60 GB | 237.600 | 309.000 | 1.854.000 | 3.336.000 |
| VN-5 | `vpscb6` | 4 vCPU, 6 GB, 60 GB | 316.800 | 412.000 | 2.472.000 | 4.448.000 |
| VN-6 | `vpscb7` | 8 vCPU, 16 GB, 60 GB | 693.000 | 901.000 | 5.406.000 | 9.730.000 |

SKU dự kiến: `KYN-CS-VN1-1M` … `KYN-CS-VN6-1Y` và `KYN-VPSW-VN3-1M` … `KYN-VPSW-VN6-1Y`.

## Kết quả khảo sát sandbox (giai đoạn 0)

- `GET /api/v1/plans` trả 10 gói Cloud VPS (`vpscb1`–`vpscb10`) và 8 gói Doanh Nghiệp (`vpsdn1`–`vpsdn8`). Giá khớp cấp Đồng.
- Gói Doanh Nghiệp có `monitor_included` và `backup_included`. Để đợt 2.
- Hosting, Email và VPS nước ngoài chỉ có trong `GET /api/v1/categories`, không có gói trong `/plans`.
- `POST /api/v1/quote`: Windows không phụ thu; 6 tháng không giảm; 12 tháng giảm 10%.
- Chọn khu vực `hcm` hoặc `hn` phụ thu 10.000đ/tháng.
- Linux mở bán: Ubuntu 26.04, 24.04, 22.04, Ubuntu 24.04 Desktop, Debian 13, Debian 12, AlmaLinux 9, AlmaLinux 8, Alpine Linux 3.24.
- Windows mở bán: Windows Server 2022, 2019, 2016. Windows Server 2025 chỉ từ VN-5 (tối thiểu 3 vCPU, 6 GB, 60 GB).
- Không mở các hệ điều hành đã hết hỗ trợ. Không gửi `confirm_os_minimum: true`.

## Kiến trúc

Giữ luồng SePay → Payment → Fulfillment → CloudOps worker. Không đổi Order, Payment, Fulfillment, License Pool, Inventory.

- `web/src/server/cloudops/providers/`: giao diện chung cho báo giá, tạo máy, đọc trạng thái, gia hạn, bật tắt, đổi mật khẩu, cài lại, số liệu, console. OVHcloud được bọc lại, không viết lại.
- `CloudPlanMapping.providerAccountId`, dữ liệu cũ gán về OVHcloud.
- `CloudProvisionAttempt.providerAccountId` và `CloudService.providerAccountId` chốt khi bắt đầu cấp phát.
- Bảng khóa API mã hóa cho nhà cung cấp dùng bearer key.
- `CloudCatalogPlan` thêm nhà cung cấp vào khóa duy nhất.
- Bảng nhận webhook chống trùng theo `X-CloudNest-Delivery`.
- `CloudOperationType.PASSWORD_RESET`.
- Dòng mới đọc SKU, hệ điều hành, khu vực và chu kỳ từ `CloudPlanMapping`.
- Nhánh giá vốn VND trong báo cáo lợi nhuận.
- Công tắc riêng cho CloudNest, mặc định tắt.

## Vận hành

- Trước thanh toán: kiểm tra gói còn bán, hệ điều hành hợp lệ, số dư ví đủ.
- Trước khi tạo máy: báo giá lại; vượt ngưỡng giá vốn thì dừng và báo quản trị.
- `Idempotency-Key` cố định theo đơn. Tắt `auto_renew` phía CloudNest.
- Không rõ kết quả: `UNKNOWN`, đối soát thủ công. Không tự đổi nhà cung cấp sau thanh toán.
- Chỉ gia hạn sau khi khách đã trả tiền. Ngày hết hạn lấy từ phản hồi CloudNest.
- Nhắc trước hạn 7, 3, 1 ngày và trong 7 ngày chờ xóa.
- `/api/webhooks/cloudnest`: kiểm HMAC, lưu sự kiện, trả 2xx ngay, worker đọc lại trạng thái thật. Môi trường thật bỏ qua `mode: test`. Vẫn đồng bộ định kỳ.
- Mật khẩu máy chỉ nằm trong phần bàn giao đã mã hóa.

## Portal và quản trị đợt 1

- Trang mua 3 bước với bảng tóm tắt giá; hệ điều hành gom theo họ.
- Chi tiết máy: bật, tắt, khởi động lại, đổi mật khẩu, cài lại, biểu đồ tài nguyên, console.
- Console: mỗi khách một phiên, tự đóng khi không dùng, chạy trong khung cách ly.
- Ẩn chức năng nhà cung cấp không hỗ trợ.
- Thông báo máy sẵn sàng, thao tác hoàn tất, sắp hết hạn, tạm ngưng, sắp xóa.
- Quản trị: nhà cung cấp, số dư ví, cảnh báo Telegram, gán SKU, lợi nhuận, đối soát.

Đợt 2: hỗ trợ dạng hội thoại, giám sát bán thêm, nâng cấp cấu hình sau khi máy đã chạy, thông tin hóa đơn, tìm kiếm Ctrl+K, dòng Doanh Nghiệp. Sao lưu và cấu hình thêm lúc đặt máy đã mở cùng công thức giá của gói.
Đợt 3: báo giá PDF, bảo mật trong portal, thanh điều hướng điện thoại, Telegram cho khách.

## Lộ trình và điều kiện hoàn thành

| Giai đoạn | Nội dung | Điều kiện |
|---|---|---|
| 0 | Khảo sát sandbox | Đã xong |
| 1 | Nền tảng nhà cung cấp | Đã xong. Kiểm thử OVHcloud cũ cho kết quả như trước |
| 2 | Cấp phát, gia hạn, webhook | Đã xong. Chạy trọn luồng sandbox, không tạo trùng máy |
| 3 | Sản phẩm và portal | Đã xong. Mua và quản lý được trên máy tính và điện thoại |
| 4 | Thử một máy thật | Giao máy, thao tác và console chạy đúng |
| 5 | Mở bán | Không có đơn kẹt hoặc lệch tiền |

## Giai đoạn 1 đã triển khai

- Migration `20261228100000_cloudops_multi_provider`: tài khoản `cloudops-cloudnest` ở trạng thái chưa kích hoạt.
- `CloudProviderSecret` lưu khóa API và khóa webhook đã mã hóa. `CloudProviderWebhookEvent` chờ giai đoạn 2.
- `providers/`: `CloudProviderAdapter`, adapter CloudNest và lớp bọc OVHcloud.
- Công tắc `CLOUDOPS_CLOUDNEST_AUTO_PROVISION`, `_LIVE_PROVISION`, `_LIVE_RENEWAL`, `_LIVE_LIFECYCLE`, `_REINSTALL`.
- Luồng OVHcloud bỏ qua bản ghi thuộc nhà cung cấp khác.
- `npm run test:cloudops-phase10`.

## Giai đoạn 2 và 3 đã triển khai

- `web/src/server/cloudops/cloudnest/`: kiểm tra trước thanh toán, cấp phát, bàn giao tự động, gia hạn, nhắc hạn, thao tác máy, webhook và đồng bộ định kỳ trong `keyon-worker`.
- Ngưỡng giá vốn: giá dự kiến cộng `CLOUDOPS_CLOUDNEST_COST_TOLERANCE_PERCENT` (mặc định 5), không vượt điểm hòa vốn.
- Cảnh báo số dư thấp: `CLOUDOPS_CLOUDNEST_LOW_BALANCE_VND` (mặc định 1.000.000).
- Webhook `https://keyon.vn/api/webhooks/cloudnest`.
- Sản phẩm `cloud-vps-viet-nam` và `cloud-vps-windows-viet-nam`, tạo ở trạng thái tắt từ `/admin/cloudops/cloudnest`.
- Console chạy trong `/api/vps/console-frame` với CSP riêng và khung cách ly.
- `cloudops-vn-public.ts` giữ phần danh mục dùng ở trình duyệt; giá vốn chỉ nằm trong `cloudops-vn.ts`.
- `npm run test:cloudops-phase10b`. Đặt `CLOUDNEST_SANDBOX_KEY` để chạy với sandbox thật.
- Tắt bán một SKU cũng tắt biến thể, nên khách đang dùng SKU đó không gia hạn trực tuyến được.

### Chuẩn bị giai đoạn 4

1. Lưu khóa API thật và khóa ký webhook tại `/admin/cloudops/cloudnest`, rồi kích hoạt kết nối.
2. Đăng ký URL webhook trên CloudNest.
3. Tạo danh mục và bật riêng SKU dùng để thử.
4. Bật các công tắc CloudNest cần thử trên máy chủ.


## Bổ sung sau rà soát 31/12/2026

- VPS Việt Nam: khách phải đăng nhập trước khi đặt. Tạm ẩn Ubuntu 26.04, Debian 13, Alpine 3.24 (`customize=false`).
- Sao lưu: xem và khôi phục trên trang chi tiết máy, dùng công tắc `CLOUDOPS_CLOUDNEST_LIVE_LIFECYCLE`. Lỗi sao lưu, khôi phục, mở rộng ổ đĩa tạo cảnh báo.
- Gia hạn máy đã bán không phụ thuộc chỗ trống của khu vực; thiếu đơn giá thì dùng đơn giá gần nhất hoặc đơn giá tham chiếu.
- OVHcloud: `ovh-cost.ts` chặn đơn có giá vốn cao hơn giá bán trước khi thu tiền. Không đọc được tồn kho khi đang bán thật thì không nhận đơn.
- `ovh-autorenew.ts` tắt tự gia hạn Hosting và Dedicated sau khi cấp. Nếu OVHcloud chỉ cho chấm dứt khi hết hạn, nhân viên phải hủy lệnh đó khi khách gia hạn.
- Gói năm Hosting và Dedicated được nhắc trước 30 và 14 ngày.
- Tỷ giá vốn tự lấy giá bán USD của Vietcombank mỗi 12 giờ; tắt bằng `CLOUDOPS_FX_SOURCE=off`. Giá bán giữ nguyên.
- `npm run test:cloudops-phase11`.
- Console: trình duyệt chỉ tải script và mở websocket trên tên miền KEYON. nginx chuyển `/api/vps/console-relay` sang máy chủ. Tab thương hiệu trên CloudNest chỉ áp dụng cho slot treo game.

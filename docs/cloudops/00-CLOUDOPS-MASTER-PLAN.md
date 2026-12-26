# KEYON CloudOps — Master plan (đã áp dụng vào KEYON)

Nguồn: `KEYON_CLOUDOPS_MASTER_PLAN_v1.2.md` (Owner + GPT).  
Trạng thái: **Phase 9**. Portal mở console, ảnh chụp và sao lưu cho máy VPS đã giao. Dedicated Server và Public Cloud chỉ audit, chưa mở bán. Chưa có máy thật vì tài khoản OVHcloud chưa có phương thức thanh toán.

Tài liệu này giữ các quyết định Owner đã chốt, và ghi những chỗ phải chỉnh khi áp vào repo KEYON hiện tại. Chi tiết bằng chứng nằm ở các file audit cùng thư mục.

## Quyết định giữ nguyên

| Hạng mục | Quyết định |
|---|---|
| Nhà cung cấp đầu tiên | OVHcloud |
| Tài khoản | Tài khoản CloudOps mới, tách khỏi tài khoản đang chạy production KEYON |
| Mô hình tài khoản | `single` — một tài khoản CloudOps cho giai đoạn đầu |
| Website bán | `keyon.vn` |
| Admin | `keyon.vn/admin` |
| CloudOps Admin | `keyon.vn/admin/cloudops` — danh sách máy đã giao |
| Portal khách | `vps.keyon.vn` — xem máy, start, stop, reboot |
| Tài khoản khách | Dùng chung tài khoản KEYON |
| Pilot | Storefront bán 4 VPS Linux 2027: VPS-1 `vps-2027-model1`, VPS-2 `vps-2027-model2`, VPS-3 `vps-2027-model3`, VPS-4 `vps-2027-model4`. Khách chọn datacenter còn hàng từ catalog `WE`. Mapping gốc là Mumbai `YNM`. Cấp phát live vẫn tắt cho đến khi Owner bật. |
| Subsidiary tài khoản | `WE` — Rest of the world (English). Không dùng catalog `ASIA`. |
| API | `https://ca.api.ovh.com/1.0`. Xác thực Application Key, Application Secret, Consumer Key. |
| Tiền catalog | USD. Thuế catalog `WE` là 0%. |
| Số lượng pilot | 1 máy một đơn |
| Thời hạn pilot | 1 tháng, 6 tháng, 12 tháng. Không bán mốc 3 tháng vì catalog OVHcloud không có giá riêng. |
| Hệ điều hành | Khách chọn trên trang sản phẩm, từ danh sách Linux/BSD của catalog |
| Khu vực | Khách chọn datacenter trên trang sản phẩm. VPS Linux chỉ nhận khu vực catalog còn hàng cho plan và hệ điều hành đã chọn. Dedicated Server và VPS Windows chọn khu vực trên yêu cầu tư vấn. |
| Tỷ giá chốt giá bán | Giá bán USD Vietcombank ngày 2026-12-24: 26.150 VND. Giá bán giữ cố định. |
| Giá bán pilot | Đã gồm VAT. VPS-2 giữ giá đã chốt: 1 tháng 454.000; 6 tháng 2.583.000; 12 tháng 4.622.000. VPS-1, VPS-3 và VPS-4 dùng cùng công thức từ catalog `WE` ngày 2026-12-26: giá OVHcloud × 1,05 × 1,10 × 1,50 × 26.150, làm tròn lên hàng nghìn. Không cộng 9% vì catalog `WE` thuế 0. |
| Giá vốn thống kê | Giá OVHcloud × 1,05, đổi sang VND bằng tỷ giá ngày tính. Chưa gồm VAT đầu ra KEYON. Tỷ giá ngày chỉ cập nhật giá vốn, không đổi giá bán. |
| Xác thực hai lớp | Đã xác minh: 1 ứng dụng xác thực trên tài khoản CloudOps |
| Phương thức thanh toán OVHcloud | Vẫn 0 tại lần đọc Phase 0. Owner yêu cầu bỏ qua kiểm tra này để viết code Phase 2 và audit luồng. Chưa đặt máy thật. |
| Partner Program | Vẫn đang chờ. Không phải bằng chứng đủ để coi điều khoản đã xong. |
| Đích cuối | Tự động cấp phát sau thanh toán, bật theo từng SKU đã kiểm thử |

## Chỉnh khi áp vào KEYON

1. **Không viết lại Order, Payment, SePay, License Pool, fulfillment hiện tại.** CloudOps là domain riêng, liên kết `Order` / `OrderItem` / `User`.
2. **Không thêm trạng thái `OrderStatus`.** Trạng thái cấp phát nằm trên bản ghi CloudOps. `OrderStatus` hiện có: `DRAFT`, `PENDING_PAYMENT`, `PAID`, `FULFILLING`, `COMPLETED`, `CANCELLED`, `PAYMENT_FAILED`.
3. **Không nhét VPS vào License Pool.** VPS hiện giao thủ công qua `FulfillmentJob` + `Delivery`.
4. **Không dùng lại nguyên `SupplierProvisioner` của Pax8 cho VPS.** Interface đó trả một deliverable. VPS cần theo dõi tài nguyên, IP, hạn dùng, gia hạn. Có thể tái sử dụng ý tưởng `upstreamRequestId`, không tái sử dụng nguyên luồng.
5. **Queue fulfillment hiện retry 5 lần.** Lệnh đặt máy OVHcloud không được retry mù. Cloud job cần chính sách retry riêng.
6. **Cookie phiên hiện không gắn `Domain`.** `vps.keyon.vn` sẽ không nhận cookie `keyon_session` của `keyon.vn`. Cần session exchange, không mở cookie `*.keyon.vn` mặc định.
7. **Số lượng checkout mặc định 1–5.** Pilot VPS phải khóa số lượng 1 cho đến khi có quy tắc riêng. Một đơn quantity > 1 sẽ tạo nhiều máy nếu không kiểm soát.
8. **Tài khoản CloudOps đang dùng bộ ba Application Key, Application Secret, Consumer Key.** Không chuyển sang Bearer trong pilot. Secret nằm ngoài repo.
9. **Dedicated Server và Public Cloud chỉ audit khả năng.** Không live trong pilot. Endpoint đặt hàng Dedicated khác nhau theo khu vực tài khoản.
10. **Tài khoản CloudOps mới đã tách khỏi production.** Không còn coi việc dùng chung tài khoản là blocker. Trước LIVE vẫn phải xác minh billing, 2FA, quyền API, điều khoản, và quyền đặt hàng. Partner Program không phải bằng chứng đủ.

## Phạm vi Batch 00

Được làm: đọc repo, đọc tài liệu OVHcloud công khai, viết tài liệu trong `docs/cloudops/`.

Không làm: sửa source nghiệp vụ, schema, migration, ghi DB, deploy, thêm secret, gọi API tạo tài nguyên, đổi worker production.

## Sau Phase 0

Owner yêu cầu làm theo roadmap. Phase 1 được làm: catalog pilot, giá cố định, quantity 1, chọn hệ điều hành, checkout tạo đơn. Chưa mua máy bằng API.

Owner yêu cầu làm Phase 2 trước khi kiểm tra lại phương thức thanh toán: code giao thủ công và audit luồng. Không đặt máy OVHcloud trong lượt code này. Chi tiết: `11-PHASE-02-IMPLEMENTATION-PLAN.md`.

Owner yêu cầu làm Phase 4 và bỏ qua việc đọc lại catalog gói VPS. Phase 4 kết nối chỉ đọc và đồng bộ trạng thái máy đã ghi. Chi tiết: `13-PHASE-04-IMPLEMENTATION-PLAN.md`.

Owner yêu cầu làm tiếp Phase 5. Admin bấm cấp phát từ đơn đã thanh toán. Chi tiết: `14-PHASE-05-IMPLEMENTATION-PLAN.md`.

Owner yêu cầu làm tiếp Phase 6. Worker cấp phát đơn pilot sau thanh toán. Chi tiết: `15-PHASE-06-IMPLEMENTATION-PLAN.md`.

Owner yêu cầu làm tiếp Phase 7. Portal khách đổi phiên và điều khiển máy theo ownership. Chi tiết: `16-PHASE-07-IMPLEMENTATION-PLAN.md`.

Owner yêu cầu làm tiếp Phase 8. Gia hạn, hết hạn và đối soát. Chi tiết: `17-PHASE-08-IMPLEMENTATION-PLAN.md`.

Owner yêu cầu làm tiếp Phase 9. Console, ảnh chụp và sao lưu trên portal VPS. Dedicated Server và Public Cloud chỉ audit. Chi tiết: `18-PHASE-09-IMPLEMENTATION-PLAN.md`.

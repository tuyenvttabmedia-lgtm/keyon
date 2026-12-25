# CloudOps — Nhật ký triển khai core features

## Batch 08 — Product UX Polish & Customer Experience Completion

Đã hoàn thành trên local, baseline `28d4a6b`. Chi tiết: `docs/cloudops/reports/BATCH_08_PRODUCT_UX.md`.

- Checkout VPS kiểm tra mapping, family, khu vực, hệ điều hành và giá máy chủ.
- Trang xác nhận đơn tách thanh toán thành công khỏi cấp phát và không hiện thông tin truy cập trước khi máy sẵn sàng.
- Tài khoản và portal hiện trạng thái dịch vụ bằng tiếng Việt. Dedicated và Public Cloud không mở bán.
- Kiểm tra tập trung `scripts/cloudops-batch8-exit.ts` PASS. `npx tsc --noEmit` PASS.
- Production chưa deploy, chưa migrate.


Ngày: 2026-12-25. Phạm vi: code và database local. Không deploy production. Không migrate production. Không bật cấp phát live.

## Batch 04 — Cloud Service Lifecycle & Renewal

Đã hoàn thành trên local, baseline trước đó `d269bad`.

- Gia hạn nhà cung cấp chỉ chạy khi đơn `PAID`/`FULFILLING`/`COMPLETED`, có `paidAt`, và payment `SUCCEEDED` nếu đơn có payment.
- Một dịch vụ chỉ có một lần gia hạn đang mở. Tạo đơn dùng khóa hàng và unique index local `CloudRenewal_one_open_idx`.
- Worker nhận việc bằng `updateMany` trước khi gọi OVHcloud. Timeout chuyển `UNKNOWN`. Lần sau chỉ đối soát, không gửi lại lệnh khi chưa xác minh.
- Hạn `CloudService` chỉ đổi sau khi hạn nhà cung cấp đã xác minh dài hơn hạn trước.
- Hết hạn dùng `CLOUDOPS_GRACE_HOURS` hiện tại. Mặc định vẫn 0 giờ. Không terminate, không xóa lịch sử.
- Thanh toán trễ sau `EXPIRED` khôi phục `ACTIVE` và bật lại máy đã dừng sau khi hạn được xác minh.
- Thông báo dùng email queue và `UserNotification`, chống trùng bằng `CloudRenewalNotice`.
- Portal và Tài khoản hiện hạn, chu kỳ, trạng thái gia hạn, thanh toán, lịch sử, nút gia hạn khi đủ điều kiện.
- Admin có danh sách sắp hết hạn, grace, hết hạn, hàng đợi gia hạn, đối soát `UNKNOWN`/`RENEWING`, gửi lại lần `FAILED` khi có quyền fulfillment.

Kiểm tra tập trung: `scripts/cloudops-batch4-exit.ts` PASS trên mock local. `npx tsc --noEmit` PASS. Migration local `20261225130000_cloudops_renewal_open_lock` đã apply. Production chưa deploy, chưa migrate.

BLOCKED_EXTERNAL: gia hạn OVHcloud live, grace period khác 0 giờ nếu Owner chưa chốt, máy pilot thật.

## Batch 05 — Provisioning & Fulfillment

Đã hoàn thành trên local, baseline trước đó `4e0a9ff`.

- Cấp phát chỉ chạy khi đơn đã thanh toán, có `paidAt`, và payment `SUCCEEDED` nếu đơn có payment.
- Worker ghi intent `QUEUED` cho đơn đã thanh toán. Intent không gọi OVHcloud.
- Một OrderItem chỉ có một lần cấp phát và một CloudService. Claim trước khi gọi provider. Checkout timeout chuyển `UNKNOWN` và không đặt lại.
- READY chỉ khi máy `running` và IPv4 khớp. Không gắn một máy provider vào hai dịch vụ.
- Credential chỉ hiện khi đã có bàn giao và tài nguyên đã ghi. Xem credential có audit, không ghi mật khẩu.
- Manual và automatic dùng chung cổng thanh toán, live gate và lịch sử thao tác. `CLOUDOPS_AUTO_PROVISION` và `CLOUDOPS_LIVE_PROVISION` vẫn tắt mặc định.
- Admin có lọc chờ cấp phát, đang cấp phát, đối soát, thất bại, READY. Đối soát không đặt máy lại.
- Khách thấy trạng thái chờ cấp phát, đang xử lý, đang xác minh, READY hoặc thất bại. Không báo thành công trước khi xác minh.

Kiểm tra tập trung: `scripts/cloudops-batch5-exit.ts` PASS trên mock local. `npx tsc --noEmit` PASS. Production chưa deploy, chưa migrate.

BLOCKED_EXTERNAL: cấp phát OVHcloud live, payment method OVHcloud, máy pilot thật.

## Batch 06 — Reinstall & Resource Management

Đã hoàn thành trên local, baseline trước đó `d830452`.

- Tài nguyên tách dữ liệu nhà cung cấp và dữ liệu KEYON. Đồng bộ không ghi đè hạn và hệ điều hành KEYON. Máy mất được đánh dấu, không xóa lịch sử.
- Power, snapshot, backup restore dùng khóa thao tác chung, timeout `UNKNOWN`, và đối soát trước khi gửi lại.
- Console không lưu URL. Restore không báo xong trước khi đối soát. Reinstall vẫn tắt và không gọi provider.
- Admin thấy lệch đồng bộ, lịch sử thao tác theo máy, và đối soát `UNKNOWN`/`RUNNING`.

Kiểm tra tập trung: `scripts/cloudops-batch6-exit.ts` PASS trên mock local. `npx tsc --noEmit` PASS. Production chưa deploy, chưa migrate.

BLOCKED_EXTERNAL: thao tác máy trên OVHcloud live, console live, reinstall live, phí Backup Standard.

## Batch 07 — Product Family Expansion

Đã hoàn thành trên local, baseline trước đó `98e2fab`.

- CloudService có family VPS, Dedicated Server và Public Cloud. Một dịch vụ Public Cloud gắn nhiều CloudResource.
- Mapping và catalog provider tách family. Giá bán VPS không đổi.
- Usage lưu lịch sử, dedupe, không ghi đè và không thu tiền khách.
- Workflow VPS không chạy trên Dedicated hoặc Public Cloud.
- Capability Dedicated và Public Cloud live vẫn BLOCKED_EXTERNAL hoặc NOT_SUPPORTED.

Kiểm tra tập trung: `scripts/cloudops-batch7-exit.ts` PASS. `npx tsc --noEmit` PASS. Migration local `20261225140000_cloudops_product_families`. Production chưa deploy, chưa migrate.

Baseline: `docs/cloudops/reports/CLOUDOPS_FEATURE_BY_FEATURE_AUDIT.md`.

## Đã làm

1. `CLOUDOPS_AUTO_PROVISION` và `CLOUDOPS_LIVE_PROVISION` mặc định tắt. Thêm phương thức thanh toán không tự bật cấp phát.
2. Thêm `CloudOperation`, `CloudOpsAlert`, `CloudFxSnapshot`, `CloudCatalogPlan`, `CloudCostSnapshot`. Migration local: `20261225020000_cloudops_operations_foundation`.
3. Timeout trước checkout thành `UNKNOWN`, không còn `FAILED` để thử lại mù.
4. Power, console, snapshot, backup ghi operation. Timeout thành `UNKNOWN` và chặn gửi lại khi chưa đối soát xong.
5. Giao máy thủ công gọi OVHcloud và chỉ lưu mật khẩu khi máy `running` và IPv4 khớp.
6. Nút cấp phát admin đọc preview và hỏi xác nhận phí trước khi POST.
7. Mở `/admin/cloudops` không còn backfill. Backfill là lệnh riêng, có quyền và audit.
8. `/admin/cloudops` có các mục tổng quan, đơn, dịch vụ, tài nguyên, thao tác, nhà cung cấp, catalog/giá, gia hạn, cảnh báo. CS không thấy giá vốn.
9. Đồng bộ catalog VPS WE tách khỏi catalog bán. Giá bán không đổi.
10. Snapshot tỷ giá chốt 26.150 ngày 2026-12-24. Tỷ giá cũ hơn 36 giờ thì cảnh báo stale. Không tự lấy tỷ giá ngày từ nguồn chưa duyệt.
11. Sync không còn ghi hạn OVHcloud đè hạn KEYON.
12. Grace period mặc định 0 giờ qua `CLOUDOPS_GRACE_HOURS`.
13. Reinstall có route và flag `CLOUDOPS_REINSTALL` mặc định tắt. Kể cả khi bật, lệnh vẫn từ chối vì chưa nghiệm thu trên máy thật.
14. Worker có queue BullMQ `cloudops`. Sweeper hiện tại vẫn chạy để trạng thái đọc lại được từ DB.
15. Portal hiện hostname, gói, khu vực, vòng đời và thao tác gần đây. Tắt máy và khởi động lại cần xác nhận.

## Kiểm tra đã chạy

- `npx tsc --noEmit` — PASS
- `scripts/cloudops-safety-exit.ts` — PASS
- Phase 1–9 exit local/mock — PASS
- `test:payment-window` — PASS
- Local `/admin/cloudops` chưa đăng nhập trả 307 `/login`
- Local `/products/cloud-server` trả 200, có VPS-2 và giá 454.000

## Known issues

- Production vẫn chạy commit `6215f25`. Code mới chưa lên production, nên production vẫn bật auto-provision mặc định.
- Chưa có máy VPS thật, chưa có đơn pilot đã thanh toán, OVHcloud vẫn 0 payment method.
- Catalog sync chưa gọi live trong lượt này. Parser theo catalog public đã đọc trước đó; cần đối chiếu lại khi Owner cho đọc catalog.
- Nguồn FX ngày chưa được Owner duyệt. Job chỉ giữ snapshot và cảnh báo stale.
- Phí Backup Standard vẫn unknown. Margin chưa đầy đủ.
- Đối soát tự động cho snapshot revert/delete và backup restore khi `UNKNOWN` mới dừng ở mức chặn gửi lại. Chưa có bước reconcile provider hoàn chỉnh cho các lệnh đó.
- Tách khóa mã hóa credential OVH khỏi `DELIVERY_ENCRYPTION_KEY` chưa làm. `CLOUDOPS_CREDENTIAL_KEY` mới được ghi chú, chưa đổi đường mã hóa đang chạy.
- `test:sepay` local dừng ở P2 vì `Invalid SePay PG IPN secret`. Code Payment/SePay không bị sửa trong lượt này. Phase 2 vẫn xác nhận webhook không gọi OVHcloud.
- Không đăng nhập được admin local trong browser, nên chưa có screenshot bàn vận hành sau đăng nhập.
- Reinstall, VPS Windows, Dedicated Server và Public Cloud chưa mở live.
- `keyon-worker` production vẫn online 9 giờ, 46 restart lịch sử, 0 unstable restart. Log gần nhất chỉ có sync chỉ đọc, 0 máy.

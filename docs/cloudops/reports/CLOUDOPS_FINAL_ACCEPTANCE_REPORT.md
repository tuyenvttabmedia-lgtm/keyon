# KEYON CloudOps — Final Acceptance Report

Ngày nghiệm thu: 2026-12-25  
Phạm vi: một đợt audit tổng thể sau Batch 01–08  
Môi trường đã chạy: repository local, PostgreSQL local, Redis local, Next.js local  
Không thực hiện: deploy production, migrate production, bật live/auto provision, tạo VPS thật, gọi API OVHcloud có phí, thanh toán SePay thật

## 1. Executive Summary

KEYON CloudOps trên baseline `01adf4d` đã có luồng VPS local: catalog và giá server-side, checkout chưa thanh toán, cổng thanh toán trước cấp phát, provision/renewal/resource operation trên mock, Admin Operations Center và Customer Portal sau đăng nhập local.

Kết quả này là **PASS_LOCAL**. Chưa có staging. Chưa có máy pilot. Production chưa được xác minh lại bằng SSH trong lượt này. Trang public production vẫn chưa có copy Batch 08, nên production không được coi là đang chạy `01adf4d`.

Không có P0. Có một P1 về an toàn release: worker gia hạn và dừng máy khi hết hạn gọi OVHcloud khi đã có credential, không đi qua `CLOUDOPS_LIVE_PROVISION`. P1 này chưa được sửa trong đợt nghiệm thu vì đó là quyết định vận hành, không phải lỗi kỹ thuật nhỏ.

Dedicated Server và Public Cloud chưa sẵn sàng mở bán.

## 2. Final Verdict

**`NOT_READY_FOR_RELEASE`**

Không dùng `LIVE_READY`. Không đề xuất deploy production, migrate production, bật `CLOUDOPS_LIVE_PROVISION` hoặc `CLOUDOPS_AUTO_PROVISION`.

Lý do chính:

- P1 chưa xử lý: gia hạn và dừng máy hết hạn có thể gọi OVHcloud khi worker chạy với credential, kể cả khi live provision đang tắt.
- Chưa có VPS pilot thật, chưa có payment method OVHcloud, chưa có `PASS_LIVE`.
- Production chưa deploy và chưa migrate code CloudOps hiện tại. SSH production thất bại trong lượt này nên HEAD, migration và số lần restart worker production là `NOT_VERIFIED`.
- Bộ test SePay local dừng ở P2 vì secret IPN không khớp. Không giả lập `PASS_LIVE`.
- Worker local không được khởi động trong nghiệm thu vì database local có credential nhà cung cấp; runtime worker là `NOT_VERIFIED`.

Local VPS có thể dùng làm cơ sở cho một vòng sửa P1 và chuẩn bị staging. Chưa đủ điều kiện release.

## 3. Repository Baseline

| Hạng mục | Kết quả | Mức xác minh |
|---|---|---|
| Branch | `main`, khớp `origin/main` | PASS_LOCAL |
| HEAD thực tế | `01adf4d70773fb874d2c9fbc9938419a73f47693` | PASS_LOCAL |
| Working tree trước báo cáo | Sạch, trừ các file CMS `.bak-copy-20261220` không thuộc CloudOps | PASS_LOCAL |
| Thay đổi chưa push trước báo cáo | Không có commit CloudOps chưa push | PASS_LOCAL |
| Production HEAD | SSH `All configured authentication methods failed` | NOT_VERIFIED |

Lịch sử commit thực tế, mới nhất trước:

| Commit | Nội dung |
|---|---|
| `01adf4d` | Batch 08 Product UX |
| `28d4a6b` | Batch 07 Product Family |
| `98e2fab` | Batch 06 Reinstall & Resource Management |
| `d830452` | Batch 05 Provisioning & Fulfillment |
| `4e0a9ff` | Batch 04 Lifecycle & Renewal |
| `d269bad` | Batch 01–03 đến Customer Portal |
| `b4ff858` | Catalog & Pricing |
| `6754e2b` | Admin Operations |

Các mốc trong yêu cầu khớp lịch sử. HEAD hiện tại đúng `01adf4d`.

Production public, kiểm tra chỉ đọc:

- `https://keyon.vn/api/health` trả `healthy`.
- `https://keyon.vn/products/cloud-server` có giá `454` và `2.583.000`, nhưng không có câu Batch 08 `IPv4 được cấp khi máy sẵn sàng`.
- Báo cáo readiness trước đó ghi production runtime `6215f25`. Lượt này không đọc lại được Git trên VPS.

## 4. Scope Audited

Đã kiểm tra code, schema, migration local, script exit, API/webhook, Admin sau đăng nhập staff, Account khách sau đăng nhập, checkout chưa thanh toán, portal session local, và giao diện desktop/tablet/mobile.

Không kiểm tra live provider, staging, production worker, hoặc thanh toán thật.

Không sửa code sản phẩm trong đợt này. Không đổi giá bán, grace period, hay feature flag.

## 5. Architecture Findings

CloudOps nằm ở outer layer: `web/src/server/cloudops`, `/admin/cloudops`, `/vps`, queue `cloudops`.

Luồng đã thiết kế vẫn giữ:

`SePay webhook` → `markPaymentSucceeded` / queue payment → fulfillment. File `web/src/app/api/webhooks/sepay/route.ts` không import CloudOps hay OVHcloud. `web/src/server/payment/money.ts` không gọi CloudOps.

Provision chỉ chạy sau payment gate. Worker có queue riêng `cloudops` trong `web/src/server/queue/index.ts` và `workers.ts`.

Cờ an toàn trong `web/src/server/cloudops/gates.ts`:

- `CLOUDOPS_LIVE_PROVISION` chỉ bật khi env đúng `1`.
- `CLOUDOPS_AUTO_PROVISION` chỉ bật khi env đúng `1`.
- `CLOUDOPS_REINSTALL` chỉ bật khi env đúng `1`.
- `CLOUDOPS_GRACE_HOURS` mặc định `0`.

Local `.env` và `.env.local` không đặt các cờ này. Admin overview local hiển thị live tắt, auto tắt, grace `0` giờ.

Giới hạn kiến trúc: `renewal.ts` gọi OVHcloud khi `resolveOvhCredentials()` có dữ liệu. Không kiểm tra `cloudOpsLiveProvisionEnabled()`. Xem P1.

`cloudOpsFamilyAllowsVpsWorkflow()` trả về true nếu family trống hoặc `VPS`. Schema hiện tại bắt buộc family, default `VPS`. Đây là khoảng hở phòng thủ P3, chưa thấy dữ liệu family trống trên schema hiện tại.

## 6. Database & Migration Findings

`npx prisma validate`: schema hợp lệ.  
`npx prisma migrate status` trên PostgreSQL local `keyon`: 37 migration, database up to date.

Migration CloudOps local, theo thứ tự:

1. `20261224150000_cloudops_resource_foundation`
2. `20261224160000_cloudops_readonly_sync`
3. `20261224170000_cloudops_admin_provision`
4. `20261224180000_cloudops_portal_session`
5. `20261224190000_cloudops_renewal`
6. `20261225020000_cloudops_operations_foundation`
7. `20261225110000_cloudops_pricing_management`
8. `20261225120000_cloudops_portal_parent_session`
9. `20261225130000_cloudops_renewal_open_lock`
10. `20261225140000_cloudops_product_families`

Ràng buộc đã thấy trên schema:

- `CloudService.orderItemId` unique.
- `CloudProvisionAttempt.orderItemId` và `idempotencyKey` unique.
- `CloudResource` unique `(providerAccountId, providerResourceId)`.
- `CloudRenewal.orderItemId` unique.
- `CloudRenewal_one_open_idx` unique một renewal mở cho mỗi service, trạng thái `PENDING_PAYMENT`, `PAID`, `RENEWING`, `UNKNOWN`.
- `CloudUsageRecord.dedupeKey` unique.
- `CloudOperation.idempotencyKey` unique.

Lịch sử khi máy mất: `sync.ts` đánh `MISSING`, không xóa `CloudService`, `CloudResource`, `CloudOperation`.

Cascade: `CloudResource.cloudService` và `CloudUsageRecord.cloudService` là `onDelete: Cascade`. Nếu một hàng `CloudService` bị xóa thì tài nguyên và usage của hàng đó mất. Không thấy luồng sync xóa `CloudService`. P3.

Migration product family thêm cột `NOT NULL DEFAULT 'VPS'`. Phù hợp dữ liệu VPS hiện có. Không đổi giá bán. Chưa chạy trên production.

Rollback production chưa được diễn tập. Các migration thêm enum, cột và unique index. Rollback thủ công có rủi ro nếu đã có dữ liệu Dedicated/Public Cloud.

Migration chỉ được kiểm tra trên database local.

## 7. Payment & SePay Findings

Payment gate trong `payment-gate.ts`:

- Đơn phải `PAID`, `FULFILLING` hoặc `COMPLETED`.
- Phải có `paidAt`.
- Nếu có `PaymentAttempt`, phải có ít nhất một `SUCCEEDED`.

Payment success không tự chuyển CloudService sang máy READY. Checkout browser local tạo đơn `KO000256`, trạng thái `Chờ thanh toán`, giá `2.583.000`. Không bấm thanh toán.

`test:payment-window`: W1–W5 PASS.

`test:sepay`: FAIL tại P2, `Invalid SePay PG IPN secret`. Local đang ở payment gateway; script P2 dùng webhook secret và bỏ API key. Không đổi cấu hình SePay production. Kết quả SePay live: `BLOCKED_EXTERNAL`.

License Pool E1–E9 PASS. Inventory I1–I6 PASS. Batch 08 exit tạo thêm một đơn license local và giữ giá server-side.

`nextOrderCode()` dùng `order.count() + 1`. Hai checkout đồng thời có thể đụng mã. Renewal có retry `P2002`; checkout thường không có retry này. Đây là Core hiện hữu, không sửa trong nghiệm thu. P2.

## 8. Provisioning & Fulfillment Findings

`provision.ts`:

- Kiểm tra payment trước khi cấp phát.
- Quantity phải bằng 1.
- Family khác VPS bị từ chối: provisioner VPS không dùng cho dòng khác.
- Live gate chạy trước lệnh đặt máy.
- `checkoutStartedAt` hoặc `UNKNOWN` chuyển sang reconcile, không đặt lại.
- READY chỉ sau `verifyCloudOpsMachineReady()`.

`ready.ts` yêu cầu đọc được máy, IPv4 khớp, state `running`.

Batch 05 exit: `CLOUDOPS_BATCH5_EXIT_PASS` trên database local, transport mock. Live checkout bị chặn khi cờ tắt. Concurrent provision chỉ một checkout. Timeout thành UNKNOWN và không đặt lại.

Credential: không giao trước READY trong exit Batch 05. Admin order detail local không hiện mật khẩu. Portal local của service chưa gắn máy ghi thông tin truy cập nằm ở Tài khoản KEYON, không hiện mật khẩu.

Chưa có máy thật nên READY live là `BLOCKED_EXTERNAL`.

## 9. Resource Management Findings

Batch 06 exit: `CLOUDOPS_BATCH6_EXIT_PASS` trên mock local.

Đã thấy trên code và exit:

- Ownership trước thao tác.
- Khóa thao tác đồng thời.
- Start idempotent.
- UNKNOWN phải reconcile trước retry.
- Backup restore cần xác nhận và không retry mù.
- Reinstall giữ cờ OFF.
- Console URL không được lưu.
- Sync giữ lịch sử và không ghi đè hạn KEYON.

P2: `admin-reconcile.ts` với `SNAPSHOT_REVERT` và `BACKUP_RESTORE` đánh `SUCCEEDED` nếu máy `running` sau 5 giây. Máy đang chạy không chứng minh restore đã xong.

Portal local của máy chưa gắn tài nguyên: nút Bật, Tắt, Khởi động lại và Gia hạn bị `disabled`.

Reinstall production/local flag: OFF. Không bật trong nghiệm thu.

## 10. Lifecycle & Renewal Findings

Batch 04 exit: `CLOUDOPS_BATCH4_EXIT_PASS`.

- Webhook và fulfillment không gọi gia hạn OVHcloud.
- Renewal chưa thanh toán hoặc payment không `SUCCEEDED` không gọi provider.
- Một renewal mở cho mỗi service.
- Timeout thành UNKNOWN, hạn không đổi trước khi reconcile.
- Hết hạn dừng máy, không xóa lịch sử.
- Late payment có đường khôi phục.
- Notice có khóa chống trùng.

Admin renewals local hiển thị grace `0` giờ và câu máy không bị xóa khi hết hạn.

P1: `runPaidCloudRenewals` và `expireOverdueCloudServices` gọi OVHcloud khi credential tồn tại. Không bị `CLOUDOPS_LIVE_PROVISION` chặn. Nếu deploy worker hiện tại lên môi trường có credential, gia hạn đã thanh toán có thể tạo lệnh OVHcloud, và máy quá hạn có thể bị stop, trước khi Owner bật pilot.

Grace không bị đổi. Giá trị local là mặc định `0`.

## 11. Catalog & Pricing Findings

Admin pricing local, sau đăng nhập staff:

| SKU | Giá bán | Plan | Region | Kỳ hạn |
|---|---:|---|---|---|
| `KYN-CS-VPS2-1M` | 454.000 đ | `vps-2027-model2` | YNM | 1 tháng |
| `KYN-CS-VPS2-6M` | 2.583.000 đ | `vps-2027-model2` | YNM | 6 tháng |
| `KYN-CS-VPS2-1Y` | 4.622.000 đ | `vps-2027-model2` | YNM | 12 tháng |

PDP local cho chọn 1 tháng, 6 tháng, 12 tháng, Mumbai, OS từ danh sách hỗ trợ. Giá 6 tháng trên PDP và checkout là `2.583.000`.

`sellable.ts` kiểm tra quantity 1, plan, datacenter và OS phía server. Giá lấy từ variant, không lấy từ browser. Batch 08 exit xác nhận giá checkout `454000`.

FX local: Vietcombank USD sell `26150`, snapshot `2026-12-24`. Admin ghi chưa có nguồn tỷ giá ngày được duyệt.

Phí Backup Standard: chưa xác minh, amount trống. Catalog provider: chưa đồng bộ. Margin trên bảng mapping: `Chưa đủ chi phí`.

P2: overview Admin vẫn hiện `Lợi nhuận tạm tính` từ tổng giá bán trừ giá vốn đã ghi, kèm chú thích chưa gồm Backup Standard. Bảng mapping không hiện margin khi thiếu chi phí, nhưng KPI overview vẫn hiện số lợi nhuận.

Không đổi giá bán.

## 12. Product Family Findings

Catalog local `/categories/cloud` chỉ hiện 1 sản phẩm: VPS Linux, `454.000`. Dedicated Server và Public Cloud không mở bán.

Capability trên Admin, khớp `capabilities.ts`:

| Dòng | Capability | Trạng thái nghiệm thu |
|---|---|---|
| VPS | Cấp phát, gia hạn, nguồn, snapshot, backup, console | IMPLEMENTED trên code local; live vẫn tắt |
| Dedicated | Tồn kho, đặt hàng | BLOCKED_EXTERNAL |
| Dedicated | Cài đặt, mạng, gia hạn | NOT_SUPPORTED |
| Public Cloud | Tạo project, import usage live | BLOCKED_EXTERNAL |
| Public Cloud | Instance, volume, network, IP | NOT_SUPPORTED |

Batch 07 exit: `CLOUDOPS_BATCH7_EXIT_PASS`. Public Cloud local có nhiều `CloudResource` trên một service. Dedicated không đi provisioner VPS. Usage mock không được ghi. `cloudUsageMayChargeCustomer()` trả về `false`.

Không báo Dedicated hoặc Public Cloud `LIVE_READY`.

Dữ liệu local có fixture Batch 07. Đó là dữ liệu test local, không phải catalog bán.

## 13. Admin UI Findings

Staff local chưa có 2FA bị chuyển từ `/admin/cloudops` sang `/account/security?reason=admin_2fa`. Sau khi bật TOTP bằng quy trình thật, tài khoản FULFILLMENT local vào được CloudOps. Không bypass 2FA. Không bật 2FA trên tài khoản owner.

Đã mở sau đăng nhập:

- Tổng quan KPI, cờ live/auto, grace, lần đồng bộ.
- Đơn và giao máy, tìm `KA79297253`, chi tiết đơn.
- Dịch vụ và chi tiết dịch vụ chưa gắn máy.
- Tài nguyên, gồm VPS, Dedicated, Project, Instance, Volume, Network, Public IP.
- Thao tác UNKNOWN, chi tiết thao tác, câu không gửi lại khi chưa xác định.
- Nhà cung cấp: secret không hiện.
- Catalog và giá, capability, margin chưa đủ chi phí.
- Gia hạn và hết hạn.
- Cảnh báo và nhật ký CloudOps.

Không bấm Đồng bộ, Đối soát, Cấp phát, hoặc xác nhận cảnh báo, vì các nút đó có thể gọi provider hoặc đổi dữ liệu vận hành.

FULFILLMENT xem được giá vốn. CS không được kiểm tra riêng trong browser lượt này: `NOT_VERIFIED` cho vai trò CS.

P3: bộ lọc dòng sản phẩm hiện trên trang đơn, nhưng `loadCloudOpsOrders()` không áp `query.family`.

Admin mobile 390px hiện KPI, không tràn ngang.

## 14. Customer Portal Findings

Customer A local thấy VPS trên `/account/assets`: Ubuntu 24.04, chưa gắn máy, không có credential.

Customer B local: `/account/assets` không hiện máy của A. Mở URL đơn của A bị chuyển về danh sách đơn của B. `getCustomerCloudService` từ chối B đọc service của A.

Portal local không mở bằng trình duyệt trên `vps.keyon.vn`, vì `CLOUDOPS_PORTAL_URL` local chưa đặt và mặc định là host production. Không gửi ticket local sang production.

Kiểm tra local bằng Host `vps.keyon.vn` trên `127.0.0.1:3001`:

- Ticket một lần đổi thành cookie `keyon_vps_session`.
- Cookie `HttpOnly`, `SameSite=Lax`. `Secure` không bật vì local không phải production.
- Trang chủ portal và chi tiết service của A trả về 200, `X-Robots-Tag: noindex, nofollow`.
- Chi tiết hiện Ubuntu 24.04, Mumbai, chưa gắn máy, không hiện mật khẩu.
- Customer B mở cùng service id nhận 404, không lộ OS.

Portal visual trên trình duyệt host `vps.keyon.vn`: `NOT_VERIFIED`. Session và ownership portal local: `PASS_LOCAL`.

Logout portal và thu hồi session production: `NOT_VERIFIED`.

## 15. Security Findings

Đã xác minh local:

- Staff phải có session và TOTP trước Admin.
- Customer ownership trên Account và portal host local.
- Ticket portal hash, dùng một lần, hết hạn 60 giây.
- Cookie portal host-only theo cấu hình hiện tại; không dựa vào robots.txt để phân quyền.
- Admin và portal không hiện mật khẩu máy trên các trang đã mở.
- Webhook SePay không gọi OVHcloud.
- Thao tác UNKNOWN không được gửi lại từ màn hình chi tiết Admin đã mở.

Chưa xác minh live: console token thật, credential delivery thật, rate limit dưới tải, production cookie `Secure`.

P2: credential OVHcloud mã hóa bằng `DELIVERY_ENCRYPTION_KEY`, dùng chung khóa với delivery. Chưa có khóa CloudOps riêng.

Không thấy P0.

## 16. Worker & Queue Findings

Code worker: `web/scripts/worker.ts` khởi động queue, license TTL, payment abandon, CloudOps sync, auto-provision, renewal, heartbeat.

BullMQ có queue `cloudops`. Redis local trả `PONG`.

`SIGINT` và `SIGTERM` gọi `process.exit(0)` ngay. Không có graceful shutdown. P3.

Local `/api/health` trả 503 `degraded` vì worker local không chạy. Nghiệm thu không khởi động worker local: database local có credential OVHcloud, và renewal/expiry sweeper có thể gọi provider.

Production worker: `NOT_VERIFIED` trong lượt này vì SSH thất bại. Báo cáo trước ghi worker production từng restart nhiều lần. Không kết luận worker production ổn định. Không khởi động hay sửa worker production.

`tsc` PASS và `next build` PASS không được dùng để kết luận worker ổn định.

## 17. E2E Results

Customer journey local, Customer A:

1. `/categories/cloud` chỉ hiện VPS Linux.
2. PDP chọn được thời hạn, Mumbai, Ubuntu 24.04.
3. Giá 1 tháng `454.000`, 6 tháng `2.583.000`, 12 tháng `4.622.000`.
4. Checkout tạo `KO000256`, tổng `2.583.000`, trạng thái chờ thanh toán.
5. Không thanh toán. Không theo dõi cấp phát live. Không có máy READY thật.

Các bước sau thanh toán, cấp phát, quản lý máy thật và gia hạn live: `BLOCKED_EXTERNAL`.

Admin journey local sau TOTP: đã xem KPI, đơn, thao tác UNKNOWN, tài nguyên, renewal, cảnh báo. Đối soát UNKNOWN không chạy vì có thể gọi provider.

## 18. Regression Results

| Kiểm tra | Kết quả | Mức |
|---|---|---|
| `npx tsc --noEmit` | PASS | PASS_LOCAL |
| `npx prisma validate` | PASS | PASS_LOCAL |
| `npx prisma migrate status` local | up to date | PASS_LOCAL |
| `npm run build` | PASS, còn warning | PASS_LOCAL |
| `npm run lint` | 4 error ở script ngoài app CloudOps; warning unused ở `provision.ts` | FAIL lint repo, không phải lỗi runtime CloudOps |
| `cloudops-batch4-exit.ts` | `CLOUDOPS_BATCH4_EXIT_PASS` | PASS_LOCAL mock |
| `cloudops-batch5-exit.ts` | `CLOUDOPS_BATCH5_EXIT_PASS` | PASS_LOCAL mock |
| `cloudops-batch6-exit.ts` | `CLOUDOPS_BATCH6_EXIT_PASS` | PASS_LOCAL mock |
| `cloudops-batch7-exit.ts` | `CLOUDOPS_BATCH7_EXIT_PASS` | PASS_LOCAL mock |
| `cloudops-batch8-exit.ts` | `BATCH8_EXIT_PASS` | PASS_LOCAL |
| `cloudops-safety-exit.ts` | `CLOUDOPS_SAFETY_EXIT_PASS` | PASS_LOCAL |
| License Pool E1–E9 | ALL PASS | PASS_LOCAL |
| Inventory I1–I6 | ALL PASS | PASS_LOCAL |
| Payment window W1–W5 | PASS | PASS_LOCAL |
| SePay exit | FAIL P2 IPN secret | FAIL local suite; live BLOCKED_EXTERNAL |

Script Batch 4–8 từ chối database không phải localhost. Batch 4–6 dùng transport mock khi gọi provider. Không chạy lại các script này sau khi đã PASS trong cùng đợt nghiệm thu.

## 19. Browser Verification

Local, không dùng production login:

- Desktop: catalog, PDP, checkout, đơn chưa thanh toán, Account A/B, Admin CloudOps sau TOTP.
- Tablet 768px: PDP VPS, không tràn ngang. Thanh CTA che một phần câu datacenter. P3.
- Mobile 390px: PDP, chi tiết đơn, Admin overview. Không tràn ngang trên các trang đã đo.

Copy đơn VPS chưa thanh toán vẫn dùng timeline license: `Xác nhận & giao license`, badge `Bảo hành: 12 tháng`. P2.

Service fixture có CloudService nhưng chưa có resource vẫn có thể nhận nhãn `Đã sẵn sàng...` từ `cloudCustomerProvisionLabel()`. P2.

Không đánh dấu portal browser `PASS_BROWSER` trên host production.

## 20. Known Limitations

- Live provision, auto provision và reinstall đang tắt.
- Chưa có máy VPS thật để xác minh READY, IP, credential delivery, power, snapshot, backup, console.
- Renewal live và expire-stop live chưa chạy trong nghiệm thu.
- Catalog OVHcloud chưa đồng bộ trên Admin local tại thời điểm xem.
- FX ngày chưa có nguồn được Owner duyệt.
- Backup fee chưa có số liệu xác minh.
- Usage live chưa có nguồn. Không thu tiền usage.
- Dedicated Server và Public Cloud chưa mở bán.
- Worker local và worker production chưa được xác minh runtime trong lượt này.
- Production Git, migration và PM2 chưa đọc lại được.

## 21. External Blockers

| Blocker | Trạng thái |
|---|---|
| Staging environment | BLOCKED_EXTERNAL |
| Production deploy và migrate | Chưa làm, đúng chỉ thị |
| SSH production | NOT_VERIFIED, authentication failed |
| OVHcloud payment method | BLOCKED_EXTERNAL |
| VPS pilot thật | BLOCKED_EXTERNAL |
| SePay CloudOps thật | BLOCKED_EXTERNAL |
| SePay local suite | FAIL cấu hình test local |
| FX daily source | BLOCKED_EXTERNAL, chờ Owner |
| Backup Standard fee | BLOCKED_EXTERNAL |
| Dedicated availability/order API | BLOCKED_EXTERNAL |
| Public Cloud project create và usage live | BLOCKED_EXTERNAL |
| Public Cloud instance/volume/network/IP | NOT_SUPPORTED |

## 22. P0/P1/P2/P3 Findings

### P0

Không phát hiện.

### P1

**P1-01 — Gia hạn và dừng máy hết hạn không bị cổng live provision chặn**

- File: `web/src/server/cloudops/renewal.ts`
- Bằng chứng: `resolveOvhCredentials()` được gọi trong renewal, reconcile renewal và expire-stop. `gates.ts` chỉ được provision path dùng cho live checkout.
- Ảnh hưởng: deploy worker có credential có thể gọi OVHcloud để gia hạn hoặc stop máy dù `CLOUDOPS_LIVE_PROVISION` đang tắt.
- Đề xuất: Owner quyết định có đưa renewal và expire-stop sau một cổng live riêng, mặc định tắt, trước staging có credential.
- Trạng thái: chưa sửa trong nghiệm thu.

### P2

**P2-01 — Timeline đơn VPS vẫn dùng copy license và badge bảo hành 12 tháng**  
File: `web/src/app/(storefront)/account/orders/[orderId]/page.tsx`, `web/data/cms/account.json`. Browser đơn `KO000256`.

**P2-02 — Nhãn khách có thể báo sẵn sàng khi đã có CloudService nhưng chưa có máy READY**  
File: `web/src/server/cloudops/provision-view.ts`.

**P2-03 — Reconcile restore/snapshot revert có thể SUCCEEDED chỉ vì máy đang chạy**  
File: `web/src/server/cloudops/admin-reconcile.ts`.

**P2-04 — Credential OVHcloud dùng chung `DELIVERY_ENCRYPTION_KEY`**  
File: `web/src/server/cloudops/credentials.ts`, `web/src/lib/crypto.ts`.

**P2-05 — Mã đơn `count()+1` có thể đụng khi checkout đồng thời**  
File: `web/src/lib/audit.ts`. Core hiện hữu. Không sửa trong nghiệm thu.

**P2-06 — Overview Admin hiện lợi nhuận tạm tính khi backup fee và catalog cost chưa đủ**  
File: `web/src/app/admin/cloudops/page.tsx`. Bảng mapping thì không hiện margin thiếu dữ liệu.

**P2-07 — Payment gate chấp nhận đơn đã `paidAt` khi không có PaymentAttempt**  
File: `web/src/server/cloudops/payment-gate.ts`. Đúng điều kiện “nếu có PaymentAttempt”, nhưng đơn fixture local `COMPLETED` không có payment row vẫn qua cổng.

### P3

**P3-01 — Worker thoát ngay khi nhận SIGINT/SIGTERM**  
File: `web/scripts/worker.ts`.

**P3-02 — Xóa hàng CloudService sẽ cascade resource và usage**  
File: `web/prisma/schema.prisma`. Sync khi mất máy không xóa lịch sử.

**P3-03 — Lọc dòng sản phẩm trên danh sách đơn Admin không được query áp dụng**  
File: `web/src/server/cloudops/admin-query.ts`, `loadCloudOpsOrders`.

**P3-04 — `cloudOpsFamilyAllowsVpsWorkflow` cho family trống đi tiếp**  
File: `web/src/server/cloudops/family.ts`. Schema hiện tại không cho family null.

**P3-05 — Lint repo còn 4 error ngoài CloudOps app**  
`scripts/copy-sanitize-products.cjs`, `scripts/inventory-exit.ts`.

**P3-06 — PDP tablet bị thanh CTA che một phần câu khu vực**  
Browser 768px.

## 23. Production Migration Plan

Chưa chạy.

Nếu Owner duyệt sau này, thứ tự đề xuất là 10 migration CloudOps ở mục 6, sau khi backup database production và xác nhận production chưa có các bảng này.

Cần đánh giá lại trên production trước khi chạy:

- Production hiện có bảng CloudOps hay chưa: `NOT_VERIFIED` trong lượt này.
- Unique index renewal mở có thể fail nếu dữ liệu production đã có nhiều renewal mở. Cần đếm trước.
- Migration family thêm cột default `VPS`, không đổi giá.
- Thời gian chạy chưa đo trên production.
- Rollback không tự động. Cần backup trước. Không drop bảng nếu đã có đơn hoặc service.

Không apply migration production trong đợt này.

## 24. Deployment & Rollback Plan

Chưa deploy.

Điều kiện trước khi bàn deploy:

1. Xử lý hoặc Owner chấp nhận rõ P1-01.
2. Có backup database.
3. Xác nhận production HEAD, migration hiện tại, và biến môi trường. Không in secret.
4. Giữ `CLOUDOPS_LIVE_PROVISION=0`, `CLOUDOPS_AUTO_PROVISION=0`, reinstall tắt.
5. Build artifact từ commit đã duyệt.
6. Web và worker phải cùng commit, vì worker mới chạy queue CloudOps.
7. Health check `/api/health`, smoke trang VPS, Admin chưa đăng nhập phải về login.
8. Rollback code về commit production trước đó nếu web hoặc worker lỗi. Database rollback chỉ làm từ backup, không tự reverse migration khi đã có dữ liệu.

Commit đang nghiệm thu: `01adf4d`. Báo cáo này sẽ tạo commit mới chỉ gồm tài liệu. Commit release nếu có phải do Owner chọn sau review.

## 25. VPS Pilot Plan

Chưa tạo máy.

Pilot đề xuất, chỉ sau Owner duyệt:

- Một SKU: `KYN-CS-VPS2-1M`.
- Một region: Mumbai / YNM.
- Một OS đã có trong mapping, đề xuất Ubuntu 24.04.
- Một máy.
- Giá bán giữ `454.000`.
- Live provisioning do Owner bật và kiểm soát từng lệnh.
- Auto provision vẫn tắt.
- Reinstall vẫn tắt.

Điều kiện còn thiếu:

- OVHcloud payment method.
- Quyền API đủ cho đúng thao tác pilot.
- Xác minh giá vốn.
- Quyết định phí Backup Standard.
- Quyết định nguồn FX ngày.
- Xử lý P1 trước khi worker production được phép gọi renewal hoặc stop.
- Phê duyệt Owner.

## 26. Owner Decisions Required

1. Có sửa P1 để renewal và expire-stop mặc định không gọi OVHcloud khi live flag tắt hay không.
2. Có cho phép chuẩn bị staging sau khi P1 được xử lý hay không.
3. Nguồn FX ngày dùng cho giá vốn.
4. Phí Backup Standard: chờ số liệu thật, không điền số giả.
5. Thời điểm thêm payment method OVHcloud. Việc thêm payment method không được tự bật provision.
6. Có duyệt pilot một máy VPS Linux Mumbai hay chưa.
7. Có giữ Dedicated Server và Public Cloud ngoài catalog bán hay không. Nghiệm thu này xác nhận chúng chưa sẵn sàng mở bán.
8. Có sửa các P2 copy đơn VPS, nhãn sẵn sàng, reconcile restore, và KPI lợi nhuận trước release hay không.

Dừng tại đây để Owner review.

Không deploy. Không migrate production. Không bật live provisioning. Không bật auto provisioning. Không tạo VPS thật. Không gọi OVHcloud API có phí.

# KEYON CloudOps — Staging Readiness Assessment

Ngày: 2026-12-25  
Phạm vi: kiểm tra code và môi trường local, lập điều kiện staging. Không triển khai staging, không đụng production.  
Git: `main`, HEAD `59c1e2269f517ad7558d29dc36baab14d98e0888`, khớp `origin/main` lúc bắt đầu đánh giá.  
Hotfix verdict trước đó: `HOTFIX_PARTIAL`.

## Verdict

**`STAGING_PREPARATION_PARTIAL`**

Hồ sơ staging đã lập. Code local có đủ cổng an toàn, migration hotfix và tách cookie portal để chuẩn bị staging. Staging chưa sẵn sàng để triển khai vì chưa có hạ tầng riêng, Owner chưa cấu hình khóa mã hóa CloudOps, chưa có domain/HTTPS staging, và chưa có phê duyệt migrate.

Không dùng `LIVE_READY`, `RELEASE_READY` hoặc `PASS_LIVE`.

## Những gì đã kiểm tra thực tế

| Hạng mục | Kết quả | Mức |
|---|---|---|
| Branch / HEAD / `origin/main` | `main`, `59c1e22`, khớp remote sau `git fetch` | Đã kiểm tra |
| Working tree | Chỉ còn file CMS `.bak-copy-20261220` không thuộc CloudOps | Đã kiểm tra |
| Commit hotfix | `02f0ae1` và các commit báo cáo sau đó vẫn trên `origin/main` | Đã kiểm tra |
| `npx prisma validate` | Schema hợp lệ | Đã kiểm tra local |
| `npx prisma migrate status` | PostgreSQL local `keyon` up to date, 39 migration | Đã kiểm tra local |
| Encryption code | Dual-read legacy/`ck1.`, key tối thiểu 32 ký tự | Đã đọc code |
| Local `CLOUDOPS_CREDENTIAL_ENCRYPTION_KEY` | Chưa đặt | Đã kiểm tra, không in giá trị |
| Local live flags | Cả 5 cờ đều unset; code coi unset là OFF | Đã kiểm tra |
| Local credential rows | `0` | Đã kiểm tra |
| SePay webhook | Route chỉ gọi Payment Domain, không import CloudOps/OVH | Đã đọc code |
| Portal cookie / ticket / noindex | Đã đọc code | Đã kiểm tra code, chưa chạy staging HTTPS |
| Production HEAD, DNS, DB, Redis | Không truy cập trong lượt này | `NOT_VERIFIED` |

## Những gì chỉ là đề xuất

- Kiến trúc staging riêng: một app, PostgreSQL riêng, Redis riêng, worker riêng, domain riêng, secret store riêng.
- Domain staging tách khỏi `keyon.vn` và `vps.keyon.vn`.
- Thứ tự backup → preflight → migrate staging sau khi Owner phê duyệt.
- Không gắn credential OVHcloud lên staging ở giai đoạn đầu.

## Owner configuration — Encryption

Tài liệu: `docs/cloudops/CLOUDOPS_CREDENTIAL_KEY_ROTATION.md`.

Đã xác nhận trên code:

- `CLOUDOPS_CREDENTIAL_ENCRYPTION_KEY` được đọc trong `web/src/lib/crypto.ts`.
- Key mới, nếu đặt, phải dài ít nhất 32 ký tự. Key ngắn làm seal và giải mã `ck1.` fail closed.
- Blob không prefix vẫn giải mã bằng `DELIVERY_ENCRYPTION_KEY`.
- Blob `ck1.` chỉ giải mã bằng khóa CloudOps. Thiếu khóa CloudOps thì không giải mã `ck1.`, không bịa khóa.
- Nếu khóa CloudOps chưa đặt, ghi credential mới vẫn dùng `DELIVERY_ENCRYPTION_KEY` để bản cài hiện tại tiếp tục seal. Đây là tương thích ngược, chưa phải rotation.
- `DELIVERY_ENCRYPTION_KEY` phải được giữ trong giai đoạn chuyển đổi.
- `credentials.ts` không log plaintext. Giải mã lỗi trả về chuỗi rỗng.
- `.env.example` có `CLOUDOPS_CREDENTIAL_ENCRYPTION_KEY=` trống và các cờ live `0`.

Môi trường local hiện tại: khóa CloudOps **chưa cấu hình**. Trạng thái: `OWNER_CONFIGURATION_PENDING`.

Owner tự tạo và lưu secret. Lượt này không tạo, không ghi, không commit, không in secret. Không rotation production.

## Ứng dụng

CloudOps nằm trong cùng Next.js app:

- Storefront và Account: host ứng dụng chính.
- Admin: `/admin/cloudops`, layout yêu cầu staff. Thao tác vận hành cần capability `fulfillment`.
- Portal khách: host riêng, cookie riêng `keyon_vps_session`.
- Đổi phiên: `/portal/vps` tạo ticket, portal `/auth/callback` đổi ticket lấy session.

Đề xuất production host `keyon.vn` / `vps.keyon.vn` / `/admin/cloudops` khớp code hiện tại. Staging không được dùng hai domain production đó và không đổi DNS production.

`CLOUDOPS_PORTAL_URL` mặc định là `https://vps.keyon.vn`. Local hiện chưa đặt biến này. Staging bắt buộc đặt portal URL staging; nếu để mặc định, callback portal sẽ đi về host production.

## Domain và session

| Kiểm tra | Kết quả code | Staging |
|---|---|---|
| Host-only cookie | `keyon_session` và `keyon_vps_session` không đặt `Domain` | Phù hợp. Không dùng wildcard cookie |
| HttpOnly | Có | Phù hợp |
| Secure | Chỉ khi `NODE_ENV=production` | Staging HTTPS phải chạy `NODE_ENV=production` |
| SameSite | `lax` | Phù hợp cho điều hướng top-level |
| Ticket một lần | `usedAt` và `updateMany` chỉ thành công một lần | Đã đọc code |
| Ticket hết hạn | 60 giây | Đã đọc code |
| Revocation | Session portal cần jti còn hiệu lực; có `parentJti` thì session storefront cũng phải còn hiệu lực. Logout portal revoke cả hai | Đã đọc code |
| Cách ly khách | `getCustomerCloudService` gọi `customerCanAccessOrder` | Đã đọc code |
| Portal noindex | Layout portal dùng `noindexMetadata`; middleware gắn `X-Robots-Tag: noindex, nofollow` | Đã đọc code |

CSRF allowlist gồm `keyon.vn`, `www.keyon.vn`, `vps.keyon.vn`, host của `NEXT_PUBLIC_APP_URL` và host portal. Staging host được chấp nhận khi hai URL staging được đặt đúng. Không cần cookie dùng chung hai domain.

## Database

Migration CloudOps theo thứ tự:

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
11. `20261225150000_order_code_sequence`
12. `20261225151000_cloudops_history_restrict`

Ràng buộc chính: `Order.code` unique, `CloudService.orderItemId` unique, `CloudResource (providerAccountId, providerResourceId)` unique, `CloudRenewal.orderItemId` unique, `CloudRenewal_one_open_idx`, `CloudOperation.idempotencyKey` unique, `CloudProvisionAttempt.orderItemId` và `idempotencyKey` unique.

Hotfix đổi `CloudResource` và `CloudUsageRecord` sang `ON DELETE RESTRICT`. `CloudRenewalNotice` vẫn cascade theo service.

Local đã apply đủ 39 migration. Production chưa được kiểm tra và chưa được migrate.

Backup bắt buộc trước mọi migrate staging. Prisma không rollback tự động. Rollback staging là restore bản dump trước migrate. Không `migrate reset` trên database đã có dữ liệu cần giữ.

Preflight staging đề xuất, chưa chạy vì chưa có database staging:

- Đếm migration đã apply.
- Mã `KO` lớn nhất trước khi tạo `Order_code_seq`.
- Service có nhiều hơn một renewal đang mở, vì unique index sẽ fail.
- Không có yêu cầu xóa dữ liệu hiện hữu.

## Redis và worker

Worker `web/scripts/worker.ts` chạy queue `payment`, `fulfillment`, `email`, `cloudops`, cùng sweeper sync, auto-provision và renewal. Shutdown dừng nhận việc mới, đóng worker/queue/Redis/Prisma, timeout mặc định 20 giây.

CloudOps sweep retry 3 lần ở tầng BullMQ. Thao tác provider `UNKNOWN` bị `cloudOperationBlocksRetry` chặn gửi lại. Renewal `UNKNOWN` chỉ đối soát đọc.

Khi live gates OFF, code chặn POST tạo máy, gia hạn, stop, power, snapshot, restore và console. Read-only sync vẫn có thể GET OVHcloud nếu process giải được credential. Vì vậy staging giai đoạn đầu không nên gắn credential provider.

Lượt này không khởi động worker. Local hiện không có hàng credential và không có biến OVH, nhưng task này không chạy worker.

`/api/health` cần database, Redis và heartbeat worker. Chưa có worker staging thì health sẽ degraded.

## Payment và provider isolation

- `web/src/app/api/webhooks/sepay/route.ts` gọi `markPaymentSucceeded` / enqueue payment. Không import CloudOps.
- Payment success enqueue fulfillment. CloudOps worker sau đó mới tạo provision intent, và chỉ khi payment gate thấy Payment `SUCCEEDED`.
- Live provision vẫn cần `CLOUDOPS_LIVE_PROVISION=1`. Mặc định OFF.
- `PAYMENT_PROVIDER=stub` bị từ chối khi `NODE_ENV=production`.
- SePay sandbox trên `NODE_ENV=production` chỉ được cấu hình khi có merchant credential; health phải cảnh báo đây không phải thu tiền live.

Local đang `PAYMENT_PROVIDER=sepay`, `SEPAY_ENVIRONMENT=sandbox`. Final Audit trước đó ghi SePay local FAIL vì IPN secret. Lượt này không gọi payment và không sửa SePay production.

Staging nếu cần thử thanh toán: chỉ SePay sandbox hoặc mock nội bộ, ghi rõ mức xác minh. Không ghi `PASS_LIVE`.

## Checklist

| Mục | Trạng thái | Lý do |
|---|---|---|
| Application deployment | `NOT_READY` | Chưa có instance staging |
| Database backup | `OWNER_ACTION_REQUIRED` | Chưa có DB staging để backup; quy trình đã ghi trong runbook |
| Migration preflight | `NOT_READY` | Chưa có DB staging. Local đã up to date |
| Migration execution approval | `OWNER_ACTION_REQUIRED` | Chưa được Owner duyệt migrate staging |
| Redis | `NOT_READY` | Chưa có Redis staging |
| Worker | `NOT_READY` | Chưa có process staging. Không start worker trong lượt này |
| Encryption | `OWNER_ACTION_REQUIRED` | `OWNER_CONFIGURATION_PENDING` cho khóa CloudOps |
| Domain/HTTPS | `BLOCKED_EXTERNAL` | Chưa có domain staging và chứng chỉ. Không đổi DNS production |
| Session | `NOT_VERIFIED` | Code host-only/HttpOnly/ticket đã đọc; chưa chạy trên HTTPS staging |
| Admin access | `NOT_VERIFIED` | Code yêu cầu staff; chưa có staging |
| Customer portal | `NOT_VERIFIED` | Code ticket/cookie/noindex đã đọc; chưa có host staging |
| Payment isolation | `NOT_VERIFIED` | Code webhook không gọi OVH; chưa chạy staging |
| CloudOps safety gates | `READY` | Code đọc trong lượt này mặc định OFF. Hotfix report ghi focused test local PASS. Lượt staging này không chạy lại test đó và chưa xác minh runtime staging |
| Monitoring | `NOT_READY` | Health/heartbeat có trong code; chưa có staging |
| Rollback | `NOT_READY` | Chưa diễn tập restore staging |
| Credential OVHcloud staging | `OWNER_ACTION_REQUIRED` | Không tự thêm. Local hiện 0 hàng credential |
| Production | `NOT_VERIFIED` | Không truy cập production trong lượt này |

`READY` ở cổng an toàn chỉ nói code local, không nói staging đã chạy.

## Việc còn chờ Owner

1. Tạo `CLOUDOPS_CREDENTIAL_ENCRYPTION_KEY` riêng cho staging, tối thiểu 32 ký tự, không dùng lại secret production nếu staging là môi trường riêng.
2. Giữ `DELIVERY_ENCRYPTION_KEY` staging trong lúc dual-read.
3. Chọn domain staging, DNS và HTTPS. Không đổi `keyon.vn` / `vps.keyon.vn`.
4. Cấp PostgreSQL, Redis và secret store staging, tách production.
5. Duyệt migrate staging sau backup.
6. Quyết định staging thanh toán bằng SePay sandbox hay chưa thử payment.
7. Quyết định staging có credential OVHcloud chỉ đọc hay chưa gắn credential.
8. Giữ 5 cờ live ở `0`.

## External dependencies

- DNS và chứng chỉ HTTPS cho host staging.
- PostgreSQL và Redis không dùng chung production.
- SePay sandbox nếu Owner muốn thử thanh toán.
- OVHcloud chỉ khi Owner chủ động gắn credential. Không bắt buộc cho staging an toàn ban đầu.

## Phê duyệt trước khi triển khai

- Owner duyệt hồ sơ này.
- Owner duyệt tạo hạ tầng staging.
- Owner duyệt secret staging.
- Owner duyệt backup và migrate staging.
- Không triển khai production trong bước staging.

Tài liệu kèm theo:

- `docs/cloudops/STAGING_ENVIRONMENT_VARIABLES.md`
- `docs/cloudops/STAGING_DEPLOYMENT_RUNBOOK.md`
- `docs/cloudops/STAGING_INFRASTRUCTURE_PLAN.md`

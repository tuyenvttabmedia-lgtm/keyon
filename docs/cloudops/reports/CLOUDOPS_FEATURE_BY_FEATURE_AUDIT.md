# CloudOps — Audit từng tính năng (Batch A0)

Ngày audit: 2026-12-25. Phạm vi: đọc code, đọc production, chạy exit local. Không sửa application code. Không deploy. Không migrate. Không gọi lệnh có phí hoặc mất dữ liệu trên OVHcloud.

Nguồn yêu cầu: `KEYON_CLOUDOPS_PRODUCTION_READINESS_v1.0.md`, Batch A0. Báo cáo kế hoạch cũ: `docs/cloudops/reports/CLOUDOPS_PLAN_AUDIT.md`.

## Executive verdict

`NOT_READY_FOR_LIVE_PILOT`

Không phát hiện P0 security hoặc data-integrity đang mở trên production. Production hiện có 0 `CloudService`, 0 lần cấp phát, 0 lần gia hạn. OVHcloud đọc được subsidiary `WE`, quốc gia `VN`, 0 máy, 0 phương thức thanh toán. Vì chưa có máy thật, không tính năng vận hành nào đạt `PASS_LIVE`.

Code Phase 0–9 đang chạy trên production commit `6215f25`. Exit local Phase 1–9 vừa chạy lại trên HEAD local `eee0833` và đều in `PASS`. Các exit đó dùng database local và transport giả. Chúng là `PASS_MOCK` hoặc `PASS_LOCAL`, không phải `PASS_LIVE`.

Cấp phát tự động đang bật trên production vì `CLOUDOPS_AUTO_PROVISION` không được đặt, và code mặc định bật. Lệnh checkout chưa đi được vì tài khoản OVHcloud chưa có phương thức thanh toán. Khi Owner thêm phương thức thanh toán, worker sẽ đặt máy cho đơn pilot đã thanh toán nếu không tắt cờ này trước.

## 1. HEAD, production, working tree

| Mục | Giá trị | Bằng chứng |
|---|---|---|
| Repo local | `main` @ `eee08332888208e198ca21457c474389f43a156c` | `git rev-parse HEAD` |
| Working tree local | Sạch, trừ file CMS `.bak-copy-20261220` không thuộc CloudOps | `git status --short` |
| Production runtime | `6215f252dbeb8ead6cd81453f59022ce595d9234` trên `/opt/keyon`, branch `main` | SSH read |
| Khác biệt local và production | Chỉ `docs/cloudops/reports/CLOUDOPS_PLAN_AUDIT.md` | `git diff --stat 6215f25..eee0833` |
| Process | `keyon-web` online 9h, `keyon-worker` online 9h, user `keyon`, `pm2-keyon.service` active | `sudo -u keyon pm2 status`, `ps` |
| Health | `https://keyon.vn/api/health` trả `healthy` lúc `2026-12-25T02:29:36.557Z`. Loopback `127.0.0.1:3000/api/health` cũng `healthy` | HTTP |
| Env CloudOps | `OVH_*`, `CLOUDOPS_SYNC_MS`, `CLOUDOPS_PORTAL_URL` có mặt. `CLOUDOPS_AUTO_PROVISION`, `CLOUDOPS_LIVE`, `CLOUDOPS_PILOT` không có | Tên biến, không in giá trị |

Deploy của `eee0833` chưa chạy. Commit đó chỉ thêm báo cáo kế hoạch, nên runtime CloudOps trên production vẫn là code `6215f25`.

## 2. Route smoke

| URL | Kết quả | Ghi chú |
|---|---|---|
| `https://keyon.vn/products/cloud-server` | 200 | Có `VPS-2`, `Mumbai`, `Ubuntu 24.04`, `454.000`, `2.583.000`, `4.622.000` |
| `https://keyon.vn/admin/cloudops` | 307 `/login` | Chưa đăng nhập staff |
| `https://keyon.vn/account/assets` | 307 `/login` | Chưa đăng nhập khách |
| `https://keyon.vn/portal/vps` | 307 `/login?next=/portal/vps` | Đổi phiên cần session KEYON |
| `https://vps.keyon.vn/` | 307 về đăng nhập KEYON | Portal không có admin UI |

## 3. Inventory

### Schema và migration

Models: `CloudProviderAccount`, `CloudProviderCredential`, `CloudPlanMapping`, `CloudService`, `CloudResource`, `CloudProvisionAttempt`, `CloudCostRecord`, `CloudPortalTicket`, `CloudRenewal`, `CloudRenewalNotice`. File `web/prisma/schema.prisma`.

Migrations:

- `web/prisma/migrations/20261224150000_cloudops_resource_foundation/migration.sql`
- `web/prisma/migrations/20261224160000_cloudops_readonly_sync/migration.sql`
- `web/prisma/migrations/20261224170000_cloudops_admin_provision/migration.sql`
- `web/prisma/migrations/20261224180000_cloudops_portal_session/migration.sql`
- `web/prisma/migrations/20261224190000_cloudops_renewal/migration.sql`

Không có bảng operation history. Không có bảng FX snapshot. `CloudService.orderItemId` unique. `CloudProvisionAttempt.orderItemId` và `idempotencyKey` unique. `CloudResource` unique theo `(providerAccountId, providerResourceId)`.

Production counts lúc audit: plan mappings 3, provider accounts 1, credentials 1, services 0, resources 0, attempts 0, renewals 0, portal tickets 0.

### Services

`web/src/server/cloudops/credentials.ts`, `ovh-client.ts`, `sync.ts`, `sync-worker.ts`, `provision.ts`, `auto-provision.ts`, `handoff.ts`, `access.ts`, `power.ts`, `renewal.ts`, `recovery.ts`, `portal-session.ts`.

### Routes và UI

- Storefront: `web/src/app/(storefront)/products/[slug]/page.tsx` phục vụ `/products/cloud-server`.
- Account: `web/src/app/(storefront)/account/assets/page.tsx`, `renew-panel.tsx`.
- Admin: `web/src/app/admin/cloudops/page.tsx`, `provision-button.tsx`, `sync-button.tsx`.
- Portal: `web/src/app/portal/vps/route.ts`, `web/src/app/vps/auth/callback/route.ts`, `web/src/app/vps/page.tsx`, `web/src/app/vps/[id]/page.tsx`.
- API: `/api/admin/cloudops/provision`, `/api/admin/cloudops/sync`, `/api/admin/fulfillment/complete`, `/api/account/cloud-services/[id]/renew`, `/api/vps/services/[id]/power|console|snapshot|backup`.
- Host gate: `web/src/middleware.ts`. Portal host chỉ mở `/api/health` và `/api/vps/*`.

### Workers

`web/scripts/worker.ts` khởi động sync sweeper, auto-provision sweeper, renewal sweeper. Sync mặc định 300000 ms. Auto-provision và renewal mặc định 30000 ms.

### Payment integration

`web/src/app/api/webhooks/sepay/route.ts` gọi `markPaymentSucceeded`. `web/src/server/payment/money.ts` đánh `PAID` rồi `processFulfillmentForOrder`. Webhook không import CloudOps và không gọi OVHcloud. SKU pilot dùng strategy `MANUAL`, `web/src/server/fulfillment/strategies/manual.ts` chỉ đặt job `WAITING_HUMAN`. Worker CloudOps mới đọc job đó.

### Tests

| Script | Loại | Kết quả lần này |
|---|---|---|
| `web/scripts/cloudops-pilot-exit.ts` | `PASS_LOCAL` | `CLOUDOPS_PILOT_EXIT_PASS 4` |
| `web/scripts/cloudops-phase2-exit.ts` | `PASS_LOCAL` | `CLOUDOPS_PHASE2_EXIT_PASS 9` |
| `web/scripts/cloudops-phase3-exit.ts` | `PASS_LOCAL` | `CLOUDOPS_PHASE3_EXIT_PASS` |
| `web/scripts/cloudops-phase4-exit.ts` | `PASS_MOCK` | `CLOUDOPS_PHASE4_EXIT_PASS` |
| `web/scripts/cloudops-phase5-exit.ts` | `PASS_MOCK` | `CLOUDOPS_PHASE5_EXIT_PASS` |
| `web/scripts/cloudops-phase6-exit.ts` | `PASS_MOCK` | `CLOUDOPS_PHASE6_EXIT_PASS` |
| `web/scripts/cloudops-phase7-exit.ts` | `PASS_MOCK` | `CLOUDOPS_PHASE7_EXIT_PASS` |
| `web/scripts/cloudops-phase8-exit.ts` | `PASS_MOCK` | `CLOUDOPS_PHASE8_EXIT_PASS` |
| `web/scripts/cloudops-phase9-exit.ts` | `PASS_MOCK` | `CLOUDOPS_PHASE9_EXIT_PASS` |
| `web/scripts/cloudops-phase4-live-read.ts` trên production | đọc thật, không phải máy khách | `subsidiary WE`, `country VN`, `vpsCount 0` |

Không có `PASS_STAGING`. Không có `PASS_LIVE` cho cấp phát, giao máy, power, console, snapshot, backup, renewal, expiry.

## 4. Feature matrix

| Feature | UI route/component | API/service | DB model | Worker/job | Tests | Security/ownership | Side-effect/cost risk | Live evidence | Verdict | Files needing changes |
|---|---|---|---|---|---|---|---|---|---|---|
| Provider account/credentials | `/admin/cloudops` chỉ hiện đã kết nối hoặc chưa đọc được | `resolveOvhCredentials`, `sealOvhCredentialsFromEnv`, `readCloudOpsConnection` | `CloudProviderAccount`, `CloudProviderCredential` | Sync gọi `GET /me` | Phase 4 mock; live read `/me` | Secret mã hóa AES-256-GCM bằng `DELIVERY_ENCRYPTION_KEY`. Admin không hiện key | Không side effect khi đọc | Production có 1 account, 1 credential. `/me` WE/VN | `IMPLEMENTED_NOT_VERIFIED` cho least privilege. Đọc tài khoản là live read, chưa phải pilot | `credentials.ts`, admin provider panel |
| Provider catalog/plan sync | Không có màn catalog provider | Không có job đọc catalog. Plan nằm trong mapping seed và `cloudops-pilot.ts` | `CloudPlanMapping` | Không | Pilot exit kiểm SKU/OS local | Không public secret | Không | Catalog WE chưa được job đồng bộ lại trong A0 | `NOT_IMPLEMENTED` cho catalog sync. Mapping pilot đã seed | catalog sync service, admin catalog |
| Product mapping | PDP `/products/cloud-server`, inbox OS | `provisionPaidCloudOrder` đọc mapping theo SKU | `CloudPlanMapping` | Auto-provision chỉ SKU pilot | Pilot exit; phase 5 mock | Mapping không chứa secret | Sai mapping có thể đặt sai plan | Production có 3 mapping `vps-2027-model2` / `YNM` / 1, 6, 12 tháng | `PASS_LOCAL` cho seed và giá trang. Chưa đặt máy | giữ mapping; thêm admin view ở A2 |
| Pricing/cost/FX/margin | Admin hiện giá bán và `costVnd` trên bảng máy | `saveCost` ghi checkout OVH vào `CloudCostRecord`. Không có job FX ngày | `CloudCostRecord`, `CloudService.salePriceVnd`, `costVnd`, `ProductVariant.costVnd` | Không | Không có exit FX | Admin CS thấy giá vốn trên trang CloudOps | Margin chưa gồm backup fee và FX ngày | Giá production 454000 / 2583000 / 4622000. Vốn 274575 / 1565483 / 2800665. 0 cost record | `IMPLEMENTED_NOT_VERIFIED` cho giá chốt lần đầu. FX ngày `NOT_IMPLEMENTED`. Backup fee `BLOCKED_EXTERNAL` | `provision.ts`, variant cost job, admin pricing |
| Checkout/order integration | PDP, checkout KEYON, quantity 1 | `variant-quantity-rules.ts`, order title giữ OS | `Order`, `OrderItem`, `Payment` | Fulfillment `MANUAL` | Pilot exit; phase 2 xác nhận webhook không gọi OVH | Đơn theo customer/org access hiện có | Thanh toán KEYON tách khỏi checkout OVH | Đơn pilot: `KO000039` `PENDING_PAYMENT`, `KO000040` `CANCELLED`. Đơn pilot đã thanh toán: 0 | `PASS_LOCAL` cho quantity và webhook boundary. Live paid order chưa có | không đổi Core Order/Payment |
| Manual fulfillment | Inbox admin, `/api/admin/fulfillment/complete` | `parseCloudOpsManualInput`, `completeManualDelivery`, `recordCloudOpsHandoff` | `Delivery`, `CloudService`, `CloudResource` | Không | Phase 2 local | Cần capability `fulfillment`. Audit không chứa mật khẩu. Khách chỉ xem delivery khi email đã xác thực | Staff có thể giao mật khẩu khi máy chưa được server xác minh READY | Chưa có delivery pilot trên production | `PASS_LOCAL` cho parse và RBAC. READY check `NOT_IMPLEMENTED` | `complete/route.ts`, `handoff.ts` |
| CloudService/CloudResource persistence | Account assets, portal, admin table | `recordProvisionedMachine`, `recordCloudOpsHandoff`, `listCustomerCloudServices` | `CloudService`, `CloudResource` | Backfill khi mở `/admin/cloudops` | Phase 3 local: một service mỗi order item, resource không lưu mật khẩu | `getCustomerCloudService` dùng `customerCanAccessOrder` | Một service đang lấy resource đầu tiên | Production 0 service, 0 resource | `PASS_LOCAL`. Live persistence chưa có | `access.ts` nếu cần nhiều resource |
| Read-only sync | Nút đồng bộ trên `/admin/cloudops` | `syncCloudOpsResources`, `ovhGet` allowlist | `CloudResource.status`, `providerState`, `providerExpiresAt` | `startCloudOpsSyncSweeper` | Phase 4 mock: timeout `UNKNOWN`, máy thiếu `MISSING` | API sync cần `fulfillment`, rate limit, audit | Sync không tạo máy. Có thể ghi lại hạn KEYON | Production `GET /vps` = 0. Chưa đối chiếu Control Panel | `PASS_MOCK` cho sync giả. Live sync máy `BLOCKED_EXTERNAL` vì chưa có máy | `sync.ts` |
| Admin-triggered provisioning | Nút `Cấp phát máy` | `POST /api/admin/cloudops/provision` → `provisionPaidCloudOrder` | `CloudProvisionAttempt` | Không bắt buộc worker | Phase 5 mock: không checkout lần hai, thiếu payment method thì dừng, timeout checkout thành `UNKNOWN` | Cần `fulfillment`. CS không bấm được | Có phí khi checkout. Nút chưa có hộp xác nhận phí | Chưa bấm trên đơn thật. Payment method 0 | `PASS_MOCK`. Live provision `BLOCKED_EXTERNAL` | `provision-button.tsx`, `provision.ts` |
| Automatic provisioning | Admin copy nói đơn đã thanh toán được cấp phát tự động | `runPaidCloudAutoProvisions`, `cloudOpsAutoProvisionEnabled` | `CloudProvisionAttempt` | `startCloudOpsAutoProvisionSweeper` mỗi 30s | Phase 6 mock: thanh toán pilot cấp phát một lần | Worker không nhận input khách | Mặc định bật. Production không đặt `CLOUDOPS_AUTO_PROVISION` | Worker online. Chưa có đơn pilot đã thanh toán. Payment method 0 nên checkout bị chặn trước khi đặt | `PASS_MOCK`. Live auto `BLOCKED_EXTERNAL`. Cờ live đang bật trong code | `auto-provision.ts` |
| Customer assets/portal/SSO | `/account/assets`, `/portal/vps`, `vps.keyon.vn` | `createPortalTicket`, `consumePortalTicket`, `readPortalSession` | `CloudPortalTicket`, `AuthSession` | Không | Phase 7 mock: vé một lần, cookie KEYON không thành phiên portal, khách B không điều khiển máy khách A | Cookie `keyon_vps_session` httpOnly, SameSite=Lax, Secure ở production, không Domain, 7 ngày. Session kiểm `jti` và `disabledAt` | Vé đi trên query string 60 giây | Portal public chuyển về login. Chưa có máy để khách xem | `PASS_MOCK` cho SSO và IDOR giả. Live portal máy `BLOCKED_EXTERNAL` | `portal-session.ts`, callback route |
| Start/stop/reboot | `web/src/app/vps/[id]/power-actions.tsx` | `POST /api/vps/services/[id]/power` → `runCustomerCloudPower` | Cập nhật `CloudResource.providerState` | Không | Phase 7 mock ownership và reboot | Portal session, ownership, máy `ACTIVE` và chưa hết hạn, rate limit 20, audit | Timeout trả 502, không ghi `UNKNOWN`. Khách có thể bấm lại | Chưa start/stop/reboot máy thật | `PASS_MOCK`. Live `BLOCKED_EXTERNAL`. Timeout reconcile `NOT_IMPLEMENTED` | `power.ts`, power route |
| Console | Nút console trên portal detail | `POST /api/vps/services/[id]/console` → `openCustomerCloudConsole` | Không lưu URL | Không | Phase 9 mock: URL ngoài allowlist bị loại, máy hết hạn bị chặn | Ownership, rate limit 10, audit chỉ `{ opened: true }` | `getConsoleUrl` là POST. URL về browser, không ghi log URL | Chưa mở console máy thật | `PASS_MOCK`. Live `BLOCKED_EXTERNAL` | `recovery.ts` |
| Snapshot | `recovery-actions.tsx` | `POST /api/vps/services/[id]/snapshot` → `runCustomerCloudSnapshot` | Không có operation row | Không | Phase 9 mock: tạo một lần, revert/delete cần confirm, khách B bị chặn | Ownership, confirm server-side cho revert/delete | Timeout trả 502. Revert lặp lại có thể mất dữ liệu nếu lệnh đầu đã chạy | Chưa tạo snapshot máy thật. Phí snapshot chưa có evidence checkout | `PASS_MOCK` cho confirm và ownership. Live `BLOCKED_EXTERNAL`. UNKNOWN `NOT_IMPLEMENTED` | `recovery.ts`, snapshot route |
| Backup | `recovery-actions.tsx` | `POST /api/vps/services/[id]/backup` → `restoreCustomerCloudBackup` | Không có operation row | Không | Phase 9 mock: chỉ restore điểm đã liệt kê, cần confirm | Ownership, confirm, máy hết hạn bị chặn | Restore full có thể mất dữ liệu. Timeout không thành `UNKNOWN` | Chưa đọc restore point máy thật. Phí Backup Standard chưa đối chiếu | `PASS_MOCK` cho confirm. Live restore `BLOCKED_EXTERNAL`. Fee `BLOCKED_EXTERNAL` | `recovery.ts`, backup route |
| Renewal | `/account/assets` renew panel | `POST /api/account/cloud-services/[id]/renew` → `createCloudRenewalOrder`, worker `renewPaidCloudService` | `CloudRenewal` | `startCloudOpsRenewalSweeper` | Phase 8 mock: chưa trả tiền không gọi OVH, trả rồi chỉ một đơn provider, timeout chỉ đối soát, khách B không gia hạn máy khách A | Customer session role `CUSTOMER`, ownership, rate limit | Gia hạn OVH có phí sau khi KEYON đã thu tiền | 0 renewal. Chưa có chu kỳ thật | `PASS_MOCK`. Live `BLOCKED_EXTERNAL` | `renewal.ts` |
| Expiration/suspend/terminate | Portal chặn thao tác khi hết hạn | `expireOverdueCloudServices` đánh `EXPIRED` và `stop`. Không xóa máy. Không có terminate | `CloudService.status` | Renewal sweeper | Phase 8 mock: quá hạn dừng máy và chặn bật lại | Power từ chối máy hết hạn | Stop là side effect. Terminate chưa làm | Chưa có máy quá hạn thật | Stop khi quá hạn: `PASS_MOCK`. Terminate `NOT_IMPLEMENTED`. Suspend riêng `NOT_IMPLEMENTED` | `renewal.ts` sau khi Owner duyệt policy |
| Reinstall | Không có UI | Không có service | Không | Không | Không | Không | Xóa dữ liệu | Không | `NOT_IMPLEMENTED` | feature flag, portal, admin, recovery |
| RBAC | `/admin/cloudops` thấy được bởi ADMIN, FULFILLMENT, CS | Mutation cần `requireStaffSession({ capability: "fulfillment" })`. CS giao hàng bị phase 2 từ chối | `AuditLog` | Không | Phase 2, 4, 5 local/mock | `staffCanSeeAdminPath` cho CS xem CloudOps. API vẫn chặn fulfillment | CS xem được email, IP, giá bán, giá vốn | Chưa kiểm live bằng tài khoản CS/FULFILLMENT trong A0 | `PASS_LOCAL` cho rule code. Live RBAC session `IMPLEMENTED_NOT_VERIFIED` | `staff-access.ts` nếu thu hẹp quyền xem giá vốn |
| Audit logs | Không có màn audit CloudOps | `audit()` ghi `AuditLog` | `AuditLog` | Không | Exit kiểm một phần audit không chứa mật khẩu | Không có UI sửa audit trong CloudOps | Meta hiện không chứa secret trong các action đã đọc | Chưa có audit row vận hành máy thật | `IMPLEMENTED_NOT_VERIFIED` | admin audit view |
| Operation history | Không | Không có model | Không | Không | Không | Không | Không đối soát được lần bấm power/snapshot/backup | Không | `NOT_IMPLEMENTED` | schema operation, writers trong power/recovery/provision/renewal |
| Monitoring/alerts | `/admin/monitoring` không có CloudOps | `fireAlert` không được CloudOps gọi | Không | Worker chỉ `log.warn` / `log.info` | Không | Không | Provision `UNKNOWN`, sync fail, renewal fail không đẩy alert | Không | `NOT_IMPLEMENTED` | `monitoring/alerts.ts`, sweepers |
| VPS Windows | Catalog `vps-windows` vẫn active, 16 variant | Không có mapping CloudOps | Không | Không | Phase 9 product-line audit | Không | Không | Production catalog vẫn bán legacy | `NOT_IMPLEMENTED` cho CloudOps. Catalog cũ đang active | A6 audit, chưa bật live |
| Dedicated Server | Catalog `dedicated-server` vẫn active, 16 variant | Không | Không | Không | `PHASE_09_PRODUCT_LINE_AUDIT.md` | Không | API khác VPS | Chưa mở CloudOps | `NOT_IMPLEMENTED` | A6 |
| Public Cloud | Không có SKU CloudOps | Không | `CloudService` có quan hệ nhiều `CloudResource` nhưng flow VPS lấy resource đầu | Không | Product-line audit | Không | Usage billing | Chưa mô hình | `NOT_IMPLEMENTED` | A6 model riêng |

## 5. Audit từng nhóm

### Provider account/credentials

`resolveOvhCredentials` đọc credential đã mã hóa, rồi mới fallback env. `ovhCredentialsConfigured` không trả secret. Trang admin chỉ nói đã kết nối và số máy provider. `GET /me` trên production trả WE/VN. Quyền API tối thiểu, billing owner và reseller terms chưa có evidence trong repo. Verdict đọc tài khoản: live read thành công. Verdict least privilege: `IMPLEMENTED_NOT_VERIFIED`.

### Provider catalog/plan sync

Không có worker đọc lại catalog OVHcloud. OS pilot là danh sách cứng trong `web/src/lib/cloudops-pilot.ts`. Verdict: `NOT_IMPLEMENTED`.

### Product mapping

Migration seed 3 SKU. Production khớp seed. Provision từ chối SKU ngoài pilot, quantity khác 1, đơn gia hạn, đơn chưa `PAID`/`FULFILLING`/`COMPLETED`. Verdict seed: đọc production thành công. Đặt máy theo mapping: `PASS_MOCK` ở phase 5, chưa live.

### Pricing/cost/FX/margin

Giá bán và giá vốn production khớp số đã chốt. `CloudCostRecord` chỉ ghi khi có checkout OVH. Không có nguồn FX, timestamp FX, backup fee, hay cảnh báo margin thiếu cấu phần. Giá bán không bị job nào tự đổi trong code đã đọc. Verdict FX ngày: `NOT_IMPLEMENTED`. Backup fee: `BLOCKED_EXTERNAL`.

### Checkout/order integration

Webhook SePay → `markPaymentSucceeded` → fulfillment. Phase 2 và phase 6 exit xác nhận webhook/fulfillment không gọi OVHcloud. Verdict boundary: `PASS_LOCAL` / `PASS_MOCK`. Chưa có đơn pilot `PAID`.

### Manual fulfillment

Parser bắt buộc xác nhận đã thanh toán, đã tạo máy, đúng một máy, đúng OS. Complete route lưu delivery mã hóa rồi `recordCloudOpsHandoff`. Không có `GET /vps/{serviceName}` trước khi giao mật khẩu. Verdict READY verification: `NOT_IMPLEMENTED`.

### CloudService/CloudResource persistence

Provision chỉ tạo service khi đã có tên máy và IPv4. `readMachine` lấy `state` nhưng `reconcileCloudProvision` không bắt `state` phải là running. Khách có thể thấy IP trước khi staff giao mật khẩu. Mật khẩu vẫn nằm ở `Delivery`, không ở `CloudResource`. Phase 3 exit: resource không lưu mật khẩu. Verdict: `PASS_LOCAL`. Live: chưa có row.

### Read-only sync

`ovhGet` chỉ cho path đọc đã liệt kê. Sync không checkout. Nếu hạn OVH dài hơn hạn KEYON quá 2 ngày và không có renewal `SUCCEEDED`, sync không kéo dài hạn KEYON. Trong khoảng 2 ngày, code vẫn ghi hạn provider vào `CloudService.expiresAt`. Phase 8 mock kiểm case lệch lớn, hạn KEYON giữ `2027-01-31` khi provider là `2027-06-01`. Verdict: `PASS_MOCK`. Live máy: `BLOCKED_EXTERNAL`.

### Admin-triggered provisioning

`provisionPaidCloudOrder` tạo attempt unique theo `orderItemId`. Nếu `checkoutStartedAt` đã có, lần sau chuyển `UNKNOWN` và reconcile, không checkout lại. Thiếu payment method thì `FAILED` trước checkout. Nút admin không hỏi xác nhận phí. Verdict: `PASS_MOCK`. Live: `BLOCKED_EXTERNAL`.

### Automatic provisioning

`cloudOpsAutoProvisionEnabled` bật khi env khác `"0"`. Production không đặt biến này, nên worker đang bật. `canAutoStart` chỉ chạy lại `FAILED` khi `checkoutStartedAt` null và đã qua 60 giây. `UNKNOWN` và `WAITING_MACHINE` không bị auto checkout lại. Verdict code path: `PASS_MOCK`. Trạng thái live: cờ đang bật, checkout bị chặn bởi payment method 0.

### Customer assets/portal/SSO

`/portal/vps` tạo vé rồi redirect `vps.keyon.vn/auth/callback?code=`. Callback tiêu vé, tạo session portal riêng. `readPortalSession` từ chối user bị khóa và session không còn active. Assets chỉ giải mã delivery khi `emailVerifiedAt` có. Verdict: `PASS_MOCK`. Live login máy: chưa có máy.

### Start/stop/reboot

Server kiểm ownership trước khi gọi OVH. Máy hết hạn bị từ chối. Không có duplicate-action lock và không có operation history. Lỗi provider trả cùng một câu. Verdict: `PASS_MOCK` cho ownership. Timeout: `NOT_IMPLEMENTED`.

### Console

`safeConsoleUrl` chỉ nhận HTTPS và host OVH đã liệt kê. Audit không lưu URL. Verdict: `PASS_MOCK`. Live: `BLOCKED_EXTERNAL`.

### Snapshot

Create bị chặn nếu đã có snapshot. Revert và delete cần `confirm: true` ở server. Không ghi operation, không chuyển timeout thành `UNKNOWN`. Verdict confirm/ownership: `PASS_MOCK`. Live và phí: `BLOCKED_EXTERNAL`.

### Backup

Restore chỉ nhận restore point đang available, cần confirm, type `full`, `changePassword: false`. Không bật thêm backup trả phí trong code này. Verdict: `PASS_MOCK` cho guard. Live restore và phí: `BLOCKED_EXTERNAL`.

### Renewal

Đơn gia hạn tạo qua checkout KEYON. Worker chỉ gọi OVH sau khi order `PAID`/`FULFILLING`/`COMPLETED`. `renewStartedAt` được ghi trước POST thật. Lỗi sau mốc đó thành `UNKNOWN` và chỉ reconcile. Sync không lấy hạn provider để tự gia hạn KEYON khi lệch quá 2 ngày. Verdict: `PASS_MOCK`. Live: `BLOCKED_EXTERNAL`.

### Expiration/suspend/terminate

Quá hạn: `CloudService` thành `EXPIRED`, máy bị `stop`, không xóa, không terminate, không tự renew OVH. Không có grace period riêng. Không có unsuspend ngoài việc renewal thành công thì start lại nếu máy đang `stopped`. Verdict stop: `PASS_MOCK`. Terminate: `NOT_IMPLEMENTED`.

### Reinstall

Không có route, service, hay flag. Verdict: `NOT_IMPLEMENTED`.

### RBAC, audit, operation history, monitoring

Admin page yêu cầu staff session qua `web/src/app/admin/layout.tsx`. Mutation CloudOps yêu cầu `fulfillment`. Audit ghi actor, action, entity, meta. Không có operation history. Không có alert CloudOps. Mở `/admin/cloudops` gọi `backfillCloudOpsHandoffs`, tức GET trang admin có thể ghi `CloudService` từ delivery cũ. Verdict history và monitoring: `NOT_IMPLEMENTED`.

## 6. Findings

Không có P0 đang mở. Các mục dưới đây chưa được sửa trong A0.

### P1

1. Cấp phát tự động đang bật mặc định trên production. File: `web/src/server/cloudops/auto-provision.ts`, `cloudOpsAutoProvisionEnabled`. Production không có `CLOUDOPS_AUTO_PROVISION`. Rủi ro: thêm payment method OVH là worker có thể checkout đơn pilot đã thanh toán. Hiện payment method count = 0 nên checkout dừng trước khi đặt máy.
2. Timeout hoặc mất response ở power, snapshot, backup, console không ghi `UNKNOWN` và không có operation để reconcile. File: `web/src/server/cloudops/power.ts`, `recovery.ts`. Khách nhận 502 và có thể gửi lại. Revert, delete snapshot và restore backup là lệnh mất dữ liệu.
3. Giao máy thủ công không xác minh máy READY trên OVHcloud trước khi lưu mật khẩu. File: `web/src/app/api/admin/fulfillment/complete/route.ts`, `web/src/server/cloudops/handoff.ts`. Staff xác nhận bằng checkbox, server không gọi provider.
4. Timeout trước `checkoutStartedAt` bị ghi `FAILED`, rồi auto-provision được phép thử lại sau 60 giây. File: `provision.ts` catch trước checkout, `auto-provision.ts` `canAutoStart`. Nếu OVH đã nhận request tạo giỏ hoặc thêm máy mà response mất, lần sau có thể tạo giỏ mới. Checkout vẫn được bảo vệ bởi `checkoutStartedAt`.
5. Không có operation history cho create, power, console, snapshot, backup, renew. Admin không biết lệnh nào được retry hay phải reconcile. Readiness mục 6 và 10 yêu cầu history này trước khi vận hành.
6. Nút cấp phát admin không xác nhận máy, SKU, region và phí dự kiến. File: `web/src/app/admin/cloudops/provision-button.tsx`. Đây là lệnh có phí.

### P2

1. Trang `/admin/cloudops` là một danh sách, chưa phải bàn vận hành: không có work queue UNKNOWN, không tách provider state với commercial status, không có pricing history, không có audit view.
2. FX ngày chưa cập nhật giá vốn. `costVnd` vẫn là snapshot lần đầu. Không có cảnh báo margin thiếu backup fee.
3. Reconcile coi máy đã có IPv4 là đủ để `SUCCEEDED`, chưa kiểm tra provider state READY.
4. Sync được ghi hạn provider vào hạn KEYON khi lệch không quá 2 ngày. Case lệch lớn đã được phase 8 mock giữ hạn KEYON.
5. CSRF chặn `sec-fetch-site: cross-site` và Origin lạ, nhưng request không có Origin vẫn đi tiếp. Cookie portal là SameSite=Lax. Đây là lớp phòng thủ còn thiếu, chưa thấy đường lấy session chéo site trong A0.
6. Vé portal nằm trên query string trong 60 giây. Vé dùng một lần và lưu hash.
7. Credential OVH và delivery khách dùng chung `DELIVERY_ENCRYPTION_KEY`.
8. CS xem được trang CloudOps, gồm email khách, IP, giá bán, giá vốn. CS không gọi được sync, provision, hay complete.
9. Mở trang admin CloudOps có thể backfill handoff.
10. CloudOps không gọi `fireAlert`. Lỗi sync, `UNKNOWN`, renewal fail chỉ nằm ở log worker.
11. `keyon-worker` có 46 lần restart trong cửa sổ PM2 đang hiện. A0 chưa đọc log để kết luận nguyên nhân.

### P3

1. Portal và admin chưa có empty/error/stale state theo chuẩn bàn vận hành ở readiness mục 7.
2. Chưa có screenshot desktop/mobile vì A0 không đổi UI.
3. `CloudService` flow VPS chỉ dùng resource đầu tiên. Đúng với pilot một máy, chưa đủ cho Public Cloud.

## 7. Evidence

- Local HEAD `eee0833`, production `6215f25`, health healthy, `keyon-web` và `keyon-worker` online.
- Production DB: 3 mapping, 1 provider account, 1 credential, 0 service, 0 resource, 0 attempt, 0 renewal, 0 ticket.
- Pilot variants active, strategy `MANUAL`, deliverable `ACCOUNT`, giá và vốn như bảng catalog ở mục 4.
- `vps-windows` active 16 variant. `dedicated-server` active 16 variant. `cloud-server` active 3 variant.
- OVH production read: `{"me":"ok","subsidiary":"WE","country":"VN","vpsCount":0}`, `{"paymentMethodCount":0}`.
- Exit local ngày 2026-12-25: pilot, phase 2, 3, 4, 5, 6, 7, 8, 9 đều PASS trên database local. Phase 4–9 dùng `setOvhTransportForTest`.
- Route smoke ở mục 2.
- Không in secret, mật khẩu, hay nội dung key.

## 8. External blockers

Các mục này Owner xử lý. A0 không thao tác.

- OVHcloud payment method: production đọc được 0.
- Partner approval: không có evidence trong repo.
- Reseller/API ordering rights trên máy thật: chưa có lần đặt máy.
- Least-privilege API permissions: key đang dùng được cho `/me` và `/vps`, chưa có bản đối chiếu quyền tối thiểu.
- Billing/charges confirmed: chưa có invoice pilot.
- Backup Standard fee: chưa có checkout hoặc invoice.
- FX source/policy: giá bán đã chốt theo Vietcombank 26.150 ngày 2026-12-24. Job cập nhật giá vốn ngày chưa có. Cần Owner duyệt nguồn FX nếu làm A3.
- Pilot SKU/region/OS live: mapping có, máy thật chưa có.
- Failed provisioning/refund policy: chưa thấy policy Owner duyệt trong repo.
- Một máy pilot thật đi hết đặt máy, giao, sync, power, console, snapshot, backup, renewal, expiry: chưa có.

## 9. Đề xuất batch A1–A7

Chưa làm các batch này. Chờ Owner duyệt. Không deploy và không migrate production trong lúc chờ.

Thứ tự giữ theo readiness: A1, A2, A3, A4, A5, A6, A7. A1 đi trước vì các P1 nằm ở side effect, giao credential và cờ cấp phát tự động.

### A1 — P0/P1 correctness và security

Scope: cờ cấp phát live, timeout/`UNKNOWN`, xác minh READY trước khi giao mật khẩu, xác nhận lệnh có phí, ownership đã có thì giữ nguyên và bổ sung test còn thiếu.

Non-goals: không làm lại admin IA, không đổi giá bán, không reinstall, không tạo máy thật.

Files:

- `web/src/server/cloudops/auto-provision.ts`
- `web/src/server/cloudops/provision.ts`
- `web/src/server/cloudops/power.ts`
- `web/src/server/cloudops/recovery.ts`
- `web/src/app/api/admin/fulfillment/complete/route.ts`
- `web/src/server/cloudops/handoff.ts`
- `web/src/app/admin/cloudops/provision-button.tsx`
- `web/src/app/api/vps/services/[id]/power/route.ts`
- `web/src/app/api/vps/services/[id]/snapshot/route.ts`
- `web/src/app/api/vps/services/[id]/backup/route.ts`
- exit mới hoặc mở rộng `web/scripts/cloudops-phase5-exit.ts`, `cloudops-phase7-exit.ts`, `cloudops-phase9-exit.ts`

Schema: chưa bắt buộc nếu A1 chỉ ghi `UNKNOWN` trên attempt hiện có. Operation history đầy đủ có thể sang A2 nếu Owner muốn A1 nhỏ. Nếu A1 thêm bảng operation, đó là migration mới và vẫn chờ Owner duyệt trước khi chạy production.

Acceptance:

- Production default không tự checkout. Cấp phát live chỉ chạy khi Owner đặt cờ rõ ràng. Đề xuất mặc định `CLOUDOPS_AUTO_PROVISION` tắt cho đến khi pilot được duyệt.
- Timeout trước và sau checkout đều không tạo checkout thứ hai. Pre-checkout timeout có cart id thì reconcile hoặc giữ trạng thái chờ, không đánh `FAILED` để auto retry mù.
- Power, snapshot create/revert/delete, backup restore khi timeout thành `UNKNOWN` hoặc trạng thái chờ đối soát. Lần bấm sau đọc provider trước khi gửi lại lệnh mất dữ liệu.
- Manual complete gọi đọc máy provider. Không lưu delivery nếu chưa thấy máy, IP và trạng thái READY đã định nghĩa.
- Nút cấp phát admin hiện SKU, OS, Mumbai, quantity 1 và yêu cầu xác nhận trước POST.
- Exit mock bao phủ timeout từng lệnh trên. IDOR khách B vẫn không gọi OVH.
- Không đổi Order, Payment, SePay webhook, License Pool.

Tests: exit local/mock. Không `PASS_LIVE`.

Depends on: Owner duyệt A1 và duyệt việc tắt auto-provision mặc định.

### A2 — Admin Operations UX

Scope: `/admin/cloudops` thành bàn vận hành theo readiness mục 5–7, chỉ module đã có dữ liệu thật. KPI lấy từ DB, click vào danh sách đã lọc. Không fake số.

Files:

- `web/src/app/admin/cloudops/page.tsx` và component con mới trong cùng thư mục
- `web/src/server/cloudops/access.ts`, `provision.ts`, `sync.ts`, `renewal.ts`
- `web/src/lib/staff-access.ts` nếu tách quyền xem giá vốn
- audit list đọc `AuditLog` action `cloudops.*`
- typography/effects tokens hiện có

Schema: nên thêm operation history nếu A1 chưa thêm. Cần Owner duyệt migration trước production.

Acceptance:

- Trả lời được đơn chờ, attempt `UNKNOWN`/`FAILED`, máy sắp hết hạn, lần sync cuối, việc nhân viên cần làm.
- Empty state production khi 0 máy.
- CS không thấy giá vốn nếu Owner chọn tách quyền.
- Không hiện secret.
- Screenshot desktop và mobile sau khi Owner duyệt deploy. A2 chưa tự deploy.

Depends on: A1 xong phần trạng thái `UNKNOWN`, nếu không work queue sẽ hiện sai.

### A3 — Pricing, cost, FX

Scope: giá vốn theo currency gốc, nguồn FX, timestamp, backup fee chỉ khi có evidence, margin, lịch sử. Không đổi giá bán. Không sửa `salePriceVnd` của đơn đã bán.

Files:

- `web/src/server/cloudops/provision.ts` `saveCost`
- job giá vốn mới, không đụng checkout KEYON
- admin pricing view thuộc A2 hoặc trang con CloudOps
- `ProductVariant.costVnd` chỉ cập nhật thống kê khi Owner duyệt rule

Acceptance:

- FX lỗi thì giữ giá vốn cũ và hiện cảnh báo, không im lặng.
- Thiếu backup fee thì margin ghi là chưa đủ.
- Giá bán pilot giữ 454000 / 2583000 / 4622000 cho đến khi Owner duyệt giá mới.

Depends on: Owner chọn nguồn FX. Backup fee chờ checkout hoặc invoice thật, có thể vẫn `BLOCKED_EXTERNAL` sau A3.

### A4 — Provider operations hardening

Scope: sync, start/stop/reboot, console, snapshot, backup. Duplicate guard, refresh state, thông báo lỗi, retention/phí chỉ hiện khi có evidence.

Files: `sync.ts`, `power.ts`, `recovery.ts`, portal actions, các route `/api/vps/services/[id]/*`.

Acceptance:

- Mỗi lệnh có operation id nếu A2 đã thêm bảng.
- Console URL không lưu DB, không vào log.
- Snapshot và backup không mở như tính năng đã nghiệm thu live khi chưa có máy thật.
- Restore/delete vẫn cần confirm, cộng thêm reconcile sau timeout từ A1.

Depends on: A1 timeout rules. Live verify chờ máy pilot và Owner duyệt thao tác.

### A5 — Renewal và expiration

Scope: lifecycle `CloudService`, nhắc hạn, thứ tự KEYON đã thu tiền rồi mới renew OVH, grace period, late payment. Không thêm terminate. Không đổi rule stop quá hạn khi Owner chưa duyệt policy mới.

Files: `web/src/server/cloudops/renewal.ts`, `sync.ts`, renew route, account renew panel, admin renewal list.

Acceptance:

- `UNKNOWN` renewal chỉ reconcile.
- Sync không kéo dài hạn KEYON nếu chưa có renewal `SUCCEEDED`, kể cả lệch trong 2 ngày, trừ khi Owner duyệt cửa sổ lệch ngày.
- Quá hạn vẫn không xóa máy.

Depends on: A1 và A2 để admin thấy renewal `UNKNOWN`. Live cycle chờ máy thật và payment method.

### A6 — Reinstall và các dòng sản phẩm khác

Scope: reinstall sau flag mặc định OFF, confirmation, audit. Windows, Dedicated, Public Cloud chỉ feasibility. Catalog legacy giữ nguyên.

Files: recovery/portal mới nếu Owner duyệt thiết kế. Không dùng `provisionPaidCloudOrder` cho Dedicated hoặc Public Cloud.

Acceptance:

- Reinstall không gọi được khi flag OFF.
- Windows/Dedicated/Public Cloud không có nút cấp phát live.
- Public Cloud không bị nhét vào giá VPS theo tháng.

Depends on: A1–A4. Không bắt đầu live family mới trong A6.

### A7 — Controlled pilot readiness

Scope: runbook, alert, incident, refund khi cấp phát lỗi, checklist Owner. Không tự thêm payment method, không tự tạo máy.

Files: `docs/cloudops/` runbook mới, `web/src/server/monitoring/alerts.ts`, worker sweepers để bắn alert `UNKNOWN`/sync fail.

Acceptance: đủ 11 điều kiện pilot gate ở readiness mục 16, hoặc ghi rõ điều kiện nào còn `BLOCKED_EXTERNAL`. Owner duyệt đúng SKU, quantity 1, Mumbai, OS và mức phí trước mọi lệnh tạo máy.

Depends on: A1–A5, payment method, và các blocker mục 8 mà Owner đã đóng.

## 10. Dừng tại A0

A0 không sửa application code, không deploy, không migrate, không tạo server, không bật thêm cấp phát live, không renew, không stop/start máy thật, không reinstall, không restore.

Chờ Owner duyệt thứ tự A1–A7 và các quyết định: tắt hay giữ cấp phát tự động mặc định, nguồn FX, và thời điểm thêm phương thức thanh toán OVHcloud.

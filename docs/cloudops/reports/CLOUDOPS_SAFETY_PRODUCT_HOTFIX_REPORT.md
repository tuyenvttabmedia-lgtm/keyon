# KEYON CloudOps — Safety & Product Hotfix Report

Ngày: 2026-12-25  
Phạm vi: hotfix sau `CLOUDOPS_FINAL_ACCEPTANCE_REPORT.md`  
Môi trường đã chạy: repository local, PostgreSQL local, Redis local, Next.js local  
Không thực hiện: deploy production, migrate production, gọi API OVHcloud thật, tạo VPS thật, thanh toán thật, bật live/auto provision

## A. Executive Summary

**Verdict: `HOTFIX_PARTIAL`**

P1-01 và các mục P2/P3 trong phạm vi hotfix đã được sửa trên code local và có focused test PASS. Các cổng live mặc định vẫn tắt. Worker không được khởi động. Production không được deploy hoặc migrate.

Hotfix chưa được coi là hoàn tất vận hành local vì trong lượt kiểm tra trước đó, hàng `CloudProviderCredential` local đã bị ghi đè bằng credential giả rồi bị xóa. Ciphertext gốc không còn để khôi phục. Database local hiện có `credentialRows = 0`. Owner cần nhập lại credential OVHcloud local nếu còn dùng môi trường này. Không sao chép secret production vào báo cáo hoặc database local.

Những vấn đề đã xử lý:

- Cổng `CLOUDOPS_LIVE_PROVISION`, `CLOUDOPS_LIVE_RENEWAL`, `CLOUDOPS_LIVE_LIFECYCLE`, `CLOUDOPS_AUTO_PROVISION`, `CLOUDOPS_REINSTALL` độc lập, mặc định OFF, chặn ở server-side.
- Worker, retry Admin, expire-stop, start sau gia hạn, power, snapshot, restore và console không gọi provider khi cổng tương ứng tắt.
- UNKNOWN không bị gửi lại. Restore/revert không SUCCEEDED chỉ vì máy đang chạy.
- Timeline đơn VPS, nhãn READY, payment gate, mã đơn đồng thời, lợi nhuận Admin, encryption key CloudOps, family validation, filter đơn Admin, graceful shutdown, Restrict lịch sử CloudOps, lint hai script, và CTA tablet PDP.

Những vấn đề còn tồn tại:

- Credential OVHcloud local chưa được Owner nhập lại.
- `CLOUDOPS_CREDENTIAL_ENCRYPTION_KEY` chưa được Owner đặt. Rotation chưa chạy.
- Hai migration mới chỉ apply trên PostgreSQL local. Production chưa migrate.
- Không có `PASS_LIVE`. Không dùng verdict `LIVE_READY` hoặc `RELEASE_READY`.

## B. Finding Status

| Finding | Status | Files changed | Evidence |
|---|---|---|---|
| P1-01 | FIXED | `gates.ts`, `renewal.ts`, `power.ts`, `recovery.ts`, `auto-provision.ts`, `admin/cloudops/page.tsx`, `.env.example` | Hotfix exit: provision OFF không tạo VPS; renewal OFF và retry không gọi `/renew`; lifecycle OFF không stop, không snapshot/restore; `CLOUDOPS_LIVE_PROVISION=1` không mở gia hạn; worker `runPaidCloudRenewals` không bypass; UNKNOWN không gửi lại; read-only GET vẫn chạy khi live gate OFF |
| P2-01 | FIXED | `account/orders/[orderId]/page.tsx`, `OrderDetailView.tsx` | Đơn license `KO000114` vẫn hiện “Xác nhận & giao license” và “Bảo hành: 12 tháng”. Đơn gia hạn VPS `KO000234` hiện “Gia hạn máy”, không hiện bảo hành license. `account.json` giữ badge license; trang đơn VPS truyền `warrantyBadge: null` |
| P2-02 | FIXED | `provision-view.ts`, account/assets, checkout success, `access.ts` | “Đã sẵn sàng” chỉ khi `resourceReady && hasDelivery`. Resource chưa `SYNCED` không được coi READY |
| P2-03 | FIXED | `admin-reconcile.ts`, `ovh-client.ts` | Restore reconcile với máy `running` và task cũ năm 2020 không thành SUCCEEDED. Note ghi “Không gửi lại lệnh”. Task GET nằm trong allowlist chỉ đọc |
| P2-04 | FIXED | `crypto.ts`, `credentials.ts`, `docs/cloudops/CLOUDOPS_CREDENTIAL_KEY_ROTATION.md`, `.env.example` | Dual-read legacy và `ck1.`. Key ngắn fail closed. Key mới chưa đặt thì vẫn đọc blob cũ bằng `DELIVERY_ENCRYPTION_KEY`, không tự tạo khóa. Rotation chưa chạy vì Owner chưa cấp key |
| P2-05 | FIXED | `audit.ts`, `checkout.ts`, migration `20261225150000_order_code_sequence` | `nextOrderCode()` dùng `nextval('"Order_code_seq"')`, giữ dạng `KO######`. Checkout retry khi `P2002`. Test 8 mã và 6 đơn local đồng thời không trùng |
| P2-06 | FIXED | `admin-query.ts`, `admin/cloudops/page.tsx` | Overview chỉ hiện cost/profit khi mọi service có cost > 0, snapshot `marginComplete`, backup fee `RECORDED`, FX không stale. Local Admin hiện “Chưa đủ dữ liệu chi phí” |
| P2-07 | FIXED | `payment-gate.ts`, renewal payment check, order page cloud paid check | Cổng yêu cầu ít nhất một Payment `SUCCEEDED`. Checkout hiện tại luôn tạo Payment. SePay/PayOS/MegaPay/stub đi qua `markPaymentSucceeded`, hàm này đặt Payment `SUCCEEDED` rồi mới ghi `paidAt`. Đơn `paidAt` không có Payment trên DB local là fixture/IR, không phải luồng checkout hiện tại. Production DB không được truy vấn |
| P3-01 | FIXED | `scripts/worker.ts`, `queue/shutdown.ts`, `queue/index.ts`, sweepers | Shutdown dừng sweeper, đóng worker/queue/Redis/Prisma, timeout fallback. Test helper PASS. Worker process không được start trên DB |
| P3-02 | FIXED | `schema.prisma`, migration `20261225151000_cloudops_history_restrict` | `CloudResource` và `CloudUsageRecord` đổi `onDelete` từ Cascade sang Restrict. Không xóa dữ liệu hiện hữu |
| P3-03 | FIXED | `admin-query.ts` | `loadCloudOpsOrders` lọc family ở query và count. Browser Admin `family=DEDICATED` hiện 2 dòng, phân trang `1–2 / 2` |
| P3-04 | FIXED | `family.ts` | Chỉ `VPS` được đi workflow VPS. `null`, `undefined`, `DEDICATED` bị từ chối |
| P3-05 | FIXED | `scripts/copy-sanitize-products.cjs`, `scripts/inventory-exit.ts` | Thêm eslint disable cho `require` và đổi `let migHit` thành `const`. ESLint các file đã sửa PASS |
| P3-06 | FIXED | `CloudPdpView.tsx` | PDP 768px: ghi chú datacenter không bị CTA che, padding đáy 112px. Mobile 390 và desktop 1280 không bị che; sticky CTA ẩn từ `lg` |

## C. Safety Gate Evidence

Mặc định, một cổng chỉ bật khi biến môi trường đúng chuỗi `1`. Thiếu biến hoặc giá trị khác `1` thì OFF.

| Cổng | Worker / retry | Khi OFF | Khi cổng khác bật |
|---|---|---|---|
| `CLOUDOPS_LIVE_PROVISION` | `provisionPaidCloudOrder`, auto-provision | Không POST cart tạo VPS | Không mở renewal hoặc lifecycle |
| `CLOUDOPS_AUTO_PROVISION` | `runPaidCloudAutoProvisions` | Auto-provision trả `started: 0` nếu auto hoặc live provision tắt | Cần cả hai cổng |
| `CLOUDOPS_LIVE_RENEWAL` | `runPaidCloudRenewals`, `renewPaidCloudService`, `retryFailedCloudRenewal` | Không POST `/renew`. Retry Admin trả `RENEWAL_LIVE_OFF` | Bật provision không mở gia hạn |
| `CLOUDOPS_LIVE_LIFECYCLE` | expire-stop, start sau gia hạn, power, snapshot, restore, console | Không POST stop/start/snapshot/restore/console. Expire vẫn ghi `EXPIRED` local | Bật provision và renewal không mở stop |
| `CLOUDOPS_REINSTALL` | `requestCustomerCloudReinstall` | Cài lại máy bị từ chối trước khi ghi thao tác provider | Độc lập với các cổng khác |

Đối soát chỉ đọc vẫn chạy khi live gate OFF: `reconcileCloudRenewal`, `syncCloudOpsResources`, đọc task restore. Các hàm này GET provider, không POST lệnh mới.

UNKNOWN:

- `renewPaidCloudService` gặp `UNKNOWN` hoặc `renewStartedAt` thì chỉ `reconcileCloudRenewal`, không POST lại.
- `retryFailedCloudRenewal` từ chối UNKNOWN với yêu cầu đối soát trước.
- Bật `CLOUDOPS_LIVE_RENEWAL=1` sau đó vẫn không gửi lại renewal đang UNKNOWN. Test hotfix xác nhận số POST `/renew` không tăng.
- Restore/revert chỉ SUCCEEDED khi có task provider khớp loại lệnh, trạng thái `done`/`success`, và thời điểm task không cũ hơn lúc bắt đầu thao tác. Máy `running` không đủ bằng chứng.

Admin đăng nhập không tự mở live operation. Retry gia hạn dùng cùng cổng renewal. Không có cơ chế ủy quyền live riêng cho Admin trong kiến trúc hiện tại, nên Admin cũng bị chặn khi cổng tắt.

Queue consumer `cloudOpsWorker` gọi cùng các hàm đã gắn cổng: provision intent, auto-provision, renewal, expire-stop, reconcile. Sweeper renewal gọi `runPaidCloudRenewals` rồi `expireOverdueCloudServices`. Test gọi trực tiếp các hàm này. Worker process không được start.

## D. Test Results

| Lệnh | Kết quả |
|---|---|
| `npx tsx --env-file=.env.local --env-file=.env scripts/cloudops-hotfix-exit.ts` | PASS. Các dòng: payment gate; payment gate chặn cấp phát khi không có Payment SUCCEEDED; provision OFF không tạo VPS; renewal OFF và retry không gia hạn VPS; cổng provision không mở gia hạn; UNKNOWN không tự gửi lại; lifecycle OFF chặn stop kể cả khi provision và renewal bật; lifecycle OFF không stop VPS, DB local vẫn cập nhật; lifecycle OFF chặn snapshot/restore và worker không bypass cổng; read-only vẫn chạy khi live gate OFF; restore reconcile không SUCCEEDED chỉ vì máy running; nhãn READY; family validation; encryption compatibility; tạo đơn đồng thời không trùng mã; admin orders family filter; worker graceful shutdown |
| `npx tsc --noEmit --pretty false` | PASS |
| `npx eslint` trên các file hotfix đã sửa, gồm `scripts/copy-sanitize-products.cjs` và `scripts/inventory-exit.ts` | PASS |
| `npx prisma validate` | PASS |
| `npx prisma migrate status` trên PostgreSQL local `keyon` | Database schema is up to date. 39 migrations |
| Browser local `http://localhost:3002` | Đơn license, đơn VPS chưa thanh toán, đơn gia hạn VPS, Admin overview, Admin orders Dedicated, PDP 768/390/1280 |

Test chưa chạy:

- Final Audit toàn diện: không chạy lại theo yêu cầu hotfix.
- Batch exit 04/06/08 đầy đủ: chỉ chỉnh điều kiện test cho khớp cổng mới, không chạy lại cả batch.
- Worker process thật: không start vì yêu cầu không khởi động worker khi chưa chứng minh runtime production, và local vừa mất credential row.
- API OVHcloud thật, tạo VPS, renewal/stop/restore thật, thanh toán thật: không chạy.
- Production health sau deploy: không deploy.

Mock transport PASS không được dùng làm `PASS_LIVE`.

## E. Migration & Data Safety

Migration mới:

1. `web/prisma/migrations/20261225150000_order_code_sequence/migration.sql`  
   Tạo `Order_code_seq`, đặt giá trị theo mã `KO` lớn nhất hiện có. Không đổi mã đơn lịch sử.
2. `web/prisma/migrations/20261225151000_cloudops_history_restrict/migration.sql`  
   Đổi FK `CloudResource.cloudServiceId` và `CloudUsageRecord.cloudServiceId` sang `ON DELETE RESTRICT`.

Đã validate schema. Đã apply hai migration này trên PostgreSQL local. Không apply production.

Backward compatibility:

- Mã đơn cũ giữ nguyên.
- Credential cũ không prefix vẫn giải mã bằng `DELIVERY_ENCRYPTION_KEY`.
- Blob `ck1.` chỉ giải mã khi `CLOUDOPS_CREDENTIAL_ENCRYPTION_KEY` hợp lệ.
- Nếu key CloudOps chưa đặt, hệ thống không tạo khóa thay thế. Ghi credential mới vẫn dùng delivery key cho đến khi Owner rotation theo `docs/cloudops/CLOUDOPS_CREDENTIAL_KEY_ROTATION.md`.
- Xóa CloudService sẽ bị Restrict nếu còn resource hoặc usage. Không có thao tác xóa dữ liệu hiện hữu trong hotfix.

Sự cố local: hàng credential OVHcloud local bị ghi đè trong một lần test trước, sau đó bị xóa vì không giải mã lại được ciphertext gốc. Lần chạy hotfix sau đó không còn hàng credential, test tạo credential tạm rồi xóa. Trạng thái cuối: 0 hàng credential, 0 user/order hotfix sót lại.

## F. Git

- Branch: `main`
- HEAD trước hotfix: `3229825eeeaad17e6454e9617cba5cdd555acaa6`
- `origin/main` trước hotfix: `3229825eeeaad17e6454e9617cba5cdd555acaa6`
- Không reset về baseline CloudOps `01adf4d`
- Không revert Batch 01–08
- File CMS `*.bak-copy-20261220` giữ untracked, không commit
- Commit hotfix: `02f0ae1afa406df93373f5af6e81cd373fe73142`
- Commit cập nhật hash trong báo cáo: `ec8d5463027ed8e41ff410b2e31aacc043380b0f`
- Push: `origin/main` đã nhận hotfix và các commit báo cáo. HEAD hiện tại được ghi ở dòng cuối. Không deploy production.

Files changed:

- `web/.env.example`
- `web/prisma/schema.prisma`
- `web/prisma/migrations/20261225150000_order_code_sequence/migration.sql`
- `web/prisma/migrations/20261225151000_cloudops_history_restrict/migration.sql`
- `web/scripts/cloudops-hotfix-exit.ts`
- `web/scripts/cloudops-batch4-exit.ts`
- `web/scripts/cloudops-batch6-exit.ts`
- `web/scripts/cloudops-batch8-exit.ts`
- `web/scripts/copy-sanitize-products.cjs`
- `web/scripts/inventory-exit.ts`
- `web/scripts/worker.ts`
- `web/src/lib/audit.ts`
- `web/src/lib/crypto.ts`
- `web/src/server/checkout.ts`
- `web/src/server/cloudops/*` trong phạm vi hotfix
- `web/src/server/queue/index.ts`
- `web/src/server/queue/shutdown.ts`
- các trang Account, Admin, PDP và success đã nêu
- `docs/cloudops/CLOUDOPS_CREDENTIAL_KEY_ROTATION.md`
- `docs/cloudops/reports/CLOUDOPS_SAFETY_PRODUCT_HOTFIX_REPORT.md`

## G. Remaining Blockers

1. Owner nhập lại credential OVHcloud trên database local nếu tiếp tục dùng môi trường này. Không lấy secret từ production để dán vào báo cáo.
2. Owner đặt `CLOUDOPS_CREDENTIAL_ENCRYPTION_KEY` rồi rotation theo tài liệu. Giữ `DELIVERY_ENCRYPTION_KEY` đến khi mọi blob CloudOps có prefix `ck1.`.
3. Production chưa deploy và chưa migrate. Hai migration mới cần backup và kiểm tra production trước khi Owner duyệt.
4. Các cờ live vẫn phải giữ `0` cho đến khi Owner quyết định riêng. Hotfix này không bật chúng.
5. Chưa có staging, chưa có máy pilot, chưa có payment method OVHcloud, chưa có `PASS_LIVE`.
6. Payment gate mới dựa trên luồng code hiện tại và dữ liệu local. Production payment rows chưa được đối chiếu trong lượt này.
7. Sau khi Owner review báo cáo này, chưa tự triển khai staging hoặc production.

Commit hotfix: `02f0ae1afa406df93373f5af6e81cd373fe73142`  
HEAD sau khi ghi trạng thái push: `4c9b2f7ce7f695fe92788660ceb6af7ffb6a7faa`  
Push status: `origin/main` khớp HEAD `4c9b2f7`. Không deploy production. Commit ghi chú cuối này được tạo sau mốc đó và sẽ được push cùng báo cáo.

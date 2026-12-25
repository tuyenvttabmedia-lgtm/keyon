# KEYON CloudOps — Staging Deployment Report

Ngày: 2026-12-25  
Phạm vi: triển khai staging CloudOps trên VPS production hiện tại, cô lập ứng dụng, database, Redis, worker và secrets  
Không thực hiện: migrate production, restart PM2 production, sửa `.env` production, sửa server block production, tạo VPS, thanh toán thật, gọi API OVHcloud

## Verdict

**`STAGING_DEPLOYMENT_BLOCKED`**

Staging chưa hoạt động. Không ghi `STAGING_DEPLOYED`. Không ghi `PASS_LIVE`, `RELEASE_READY` hoặc `PRODUCTION_READY`.

Đã dừng đúng hai cổng bắt buộc:

1. DNS staging chưa tạo được vì không có quyền Cloudflare. `staging.keyon.vn` và `vps-staging.keyon.vn` hiện `NXDOMAIN`.
2. Migration staging chưa chạy. Preflight đã xong. Cần Owner xác nhận rõ ràng trước `prisma migrate deploy` trên database staging.

Production không bị restart, migrate, hay đổi checkout.

## Git

| Mục | Giá trị |
|---|---|
| Thời điểm bootstrap | `2026-12-25T09:07:04Z` |
| Staging directory | `/opt/keyon-staging` |
| Staging commit | `6ab2efa3e81cd6f1b66a5872495e25bd261786e3` |
| Staging ref | detached `HEAD`, checkout từ `origin/main` |
| Commit message | Document CloudOps staging readiness without deploying staging or production. |
| Production checkout | `/opt/keyon` |
| Production commit | `6215f252dbeb8ead6cd81453f59022ce595d9234` |
| Production commit sau bootstrap | không đổi |

Staging đang ở commit mới hơn production. Production vẫn giữ commit đang chạy.

## Domain và HTTPS

| Host | DNS lúc kiểm tra | HTTPS |
|---|---|---|
| `staging.keyon.vn` | `NXDOMAIN` | chưa kiểm tra được |
| `vps-staging.keyon.vn` | `NXDOMAIN` | chưa kiểm tra được |
| `keyon.vn` | Cloudflare `104.21.44.150`, `172.67.200.229` | production, không đổi |
| `www.keyon.vn` | cùng địa chỉ Cloudflare production | không đổi |
| `vps.keyon.vn` | cùng địa chỉ Cloudflare production | không đổi |

IP public VPS: `139.99.97.242`.

Origin certificate `/etc/ssl/keyon/origin.crt` còn hạn đến 2041-10-20 và có SAN `*.keyon.vn`, `keyon.vn`. Chứng chỉ này là Cloudflare Origin CA, trình duyệt không tin trực tiếp.

UFW trên VPS chỉ mở `80/443` cho dải Cloudflare. Từ Internet, kết nối thẳng tới `139.99.97.242:80` và `:443` bị đóng. Production đang phục vụ HTTPS qua proxy Cloudflare.

Vì vậy hai bản ghi staging cần Owner tạo trên Cloudflare, trỏ origin về `139.99.97.242`, và bật proxy Cloudflare giống production. Không sửa `keyon.vn`, `www.keyon.vn`, `vps.keyon.vn`. Không mở UFW ra toàn Internet.

Nginx chưa thêm server block staging. `nginx -t` hiện PASS. Hash server block production giữ nguyên:

- `/etc/nginx/sites-available/keyon.vn` `e90251fefca07ed9cf1d411df1d903198388f5c8b772b01fa30c9ffd27547e8e`
- `/etc/nginx/sites-available/vps.keyon.vn` `acef5e1a79bbf9733b17d594262472adc6b526f8e1e0cb10e6c4f80618d21e6f`

Cả hai vẫn `proxy_pass http://127.0.0.1:3000`.

## Tài nguyên VPS

| Mục | Trước triển khai | Sau bootstrap và preflight |
|---|---|---|
| Host | `vps-748838d3` | `vps-748838d3` |
| CPU | 4 vCPU | 4 vCPU |
| RAM | 7.6 GiB, available khoảng 6.3 GiB | available `6315 MiB` |
| Swap | 2 GiB, chưa dùng | 2 GiB, used `0` |
| Disk `/` | 72G, trống khoảng 63G | 72G, used 10G, trống 62G |
| Load | thấp | `0.59, 0.57, 0.31` lúc preflight |

Build chạy được về RAM. Build dừng vì database staging chưa có schema, không phải vì thiếu RAM. Production không bị dừng để giải phóng RAM.

## Container staging

| Container | Trạng thái | Bind |
|---|---|---|
| `keyon-staging-postgres` | healthy | `127.0.0.1:5433` |
| `keyon-staging-redis` | healthy | `127.0.0.1:6380` |
| `keyon-prod-postgres` | healthy, không đụng | `127.0.0.1:5432` |
| `keyon-prod-redis` | healthy, không đụng | `127.0.0.1:6379` |

Compose staging: `/opt/keyon-staging/compose.staging.yaml`, project `keyon-staging`. Volume riêng `keyon_staging_pg` và `keyon_staging_redis`.

Từ Internet, TCP `5432`, `5433`, `6379`, `6380`, `3001` đều đóng. `3001` chưa listen vì web staging chưa start.

## PM2

| Process | Trạng thái | Restart |
|---|---|---|
| `keyon-web` | online, không restart trong lượt này | `16` trước và sau |
| `keyon-worker` | online, không restart trong lượt này | `46` trước và sau |
| `keyon-staging-web` | chưa tạo | |
| `keyon-staging-worker` | chưa tạo | |

`/api/health` production loopback trả `200` và `healthy` sau bootstrap.

## Database và migration

Database staging:

- Host/port: `127.0.0.1:5433`
- Database: `keyon_staging`
- User: `keyon_staging`
- Không phải database production `keyon` trên `127.0.0.1:5432`
- `pg_is_in_recovery = false`
- Số bảng `public`: `0`
- Chưa có `_prisma_migrations`
- Chưa có `Order`, `CloudRenewal`, `Brand`, và chưa có bảng `Cloud*`

`npx prisma migrate status` trên staging đọc đúng datasource `PostgreSQL database "keyon_staging" ... at "127.0.0.1:5433"`. Kết quả: 39 migration chưa apply. Lệnh status thoát khác 0 vì schema chưa có. Đây là preflight, chưa phải migrate.

Production migrate status chỉ đọc: database `keyon` tại `127.0.0.1:5432`, 32 migration trong checkout production, `Database schema is up to date`. Có 1 hàng lịch sử đã rollback từ 2026-09-23: `20260923120000_catalog_license_seo_fields`, `applied_steps_count = 0`. Hàng này không bị sửa.

### Backup trước migrate

- File: `/var/backups/keyon-staging/keyon_staging-pre-migrate-20261225T091037Z.dump`
- Kích thước: `846` bytes
- SHA-256: `6bd4e1e0ec94f7795195a8dc4bc9bc15233c5c83f32d4e6381b822ba666b90ce`
- `pg_restore -l` đọc được, TOC 15 dòng, database `keyon_staging`, PostgreSQL 16.16
- Dump nằm trên cùng VPS, thư mục riêng, mode `600`. Chưa có chỗ lưu ngoài máy.

Database staging đang trống nên dump nhỏ. Backup production không được tạo và không bị ghi đè.

### Ràng buộc dữ liệu

Vì chưa có bảng, chưa có mã đơn `KO`, chưa có renewal mở, chưa có migration dở. Các kiểm tra này phải chạy lại ngay trước khi apply, sau khi Owner duyệt.

### Thứ tự migration dự kiến

1. `20260721130907_phase_a_init`
2. `20260721143000_license_pool_v1`
3. `20260721150000_variant_low_stock_threshold`
4. `20260721160000_payment_sepay_domain`
5. `20260721230000_pax8_upstream_provision`
6. `20260724130000_product_pdp_cms`
7. `20260724140000_product_seo_related`
8. `20260724150000_product_og_image`
9. `20260724160000_support_notifications`
10. `20260724180000_user_profile_fields`
11. `20260726220000_auth_email_sessions_totp`
12. `20260731200000_order_internal_notes`
13. `20260801140000_brand_content_fields`
14. `20260801160000_supplier_ops_fields`
15. `20260801170000_media_asset`
16. `20260802010000_user_disabled_at`
17. `20260807100000_quote_request`
18. `20260815150000_organization_membership`
19. `20260815180000_commercial_agreement`
20. `20260816010000_organization_order`
21. `20260822163000_quote_request_ops`
22. `20260923120000_catalog_license_seo_fields`
23. `20260924120000_product_usage_guides`
24. `20260924130000_product_usage_guide_html`
25. `20260929120000_product_offering_profile`
26. `20260929160000_variant_plan_specs`
27. `20260929180000_variant_plan_copy`
28. `20261224150000_cloudops_resource_foundation`
29. `20261224160000_cloudops_readonly_sync`
30. `20261224170000_cloudops_admin_provision`
31. `20261224180000_cloudops_portal_session`
32. `20261224190000_cloudops_renewal`
33. `20261225020000_cloudops_operations_foundation`
34. `20261225110000_cloudops_pricing_management`
35. `20261225120000_cloudops_portal_parent_session`
36. `20261225130000_cloudops_renewal_open_lock`
37. `20261225140000_cloudops_product_families`
38. `20261225150000_order_code_sequence`
39. `20261225151000_cloudops_history_restrict`

Hai migration cuối đi sau `20261225140000_cloudops_product_families`, đúng thứ tự runbook.

Migration staging **chưa được chạy**. Quyền triển khai staging không được hiểu là quyền migrate.

## Redis

- Staging: `127.0.0.1:6380`, `PING` = `PONG`, `DBSIZE` = `0`, có mật khẩu riêng, volume riêng
- Production Redis không được dùng. `PING` không auth trả `NOAUTH`, đúng với Redis production có mật khẩu
- Ứng dụng không có biến queue prefix. Cách ly queue dựa vào Redis riêng

## Environment

File `/opt/keyon-staging/web/.env` và `.env.local` mode `600`, owner `keyon`. Không commit. Không in secret.

| Biến | Trạng thái |
|---|---|
| `NODE_ENV` | `production` |
| `NEXT_PUBLIC_APP_URL` | `https://staging.keyon.vn` |
| `CLOUDOPS_PORTAL_URL` | `https://vps-staging.keyon.vn` |
| `DATABASE_URL` | trỏ `127.0.0.1:5433/keyon_staging`, không giống production |
| `REDIS_URL` | trỏ `127.0.0.1:6380`, không giống production |
| `SESSION_SECRET` | đã đặt, độ dài 64 |
| `DELIVERY_ENCRYPTION_KEY` | đã đặt, độ dài 64 |
| `CLOUDOPS_CREDENTIAL_ENCRYPTION_KEY` | đã đặt, độ dài 64 |
| `SEO_NOINDEX` | `true` |
| `CLOUDOPS_LIVE_PROVISION` | `0` |
| `CLOUDOPS_LIVE_RENEWAL` | `0` |
| `CLOUDOPS_LIVE_LIFECYCLE` | `0` |
| `CLOUDOPS_AUTO_PROVISION` | `0` |
| `CLOUDOPS_REINSTALL` | `0` |
| `OVH_*` | không có |
| `PAYMENT_PROVIDER` | không đặt |
| SePay / PayOS / MegaPay | không có trong env staging |
| `PAX8_DRIVER` | `stub` |

`web/data/cms/payment.json` không có trên checkout staging. Mặc định code là provider `stub`. `NODE_ENV=production` từ chối stub. Không bật stub để né cổng này. File payment production không được copy sang staging.

Năm cờ live đã đặt `0` trong file env. Chưa xác minh runtime vì web và worker staging chưa start.

## Build

`npm ci` trên VPS thành công. `npm run build` compile xong, rồi dừng khi prerender `/brands` vì bảng `Brand` chưa tồn tại.

`.next/BUILD_ID` còn sót từ build dở. `.next/prerender-manifest.json` không có. Artifact này chưa dùng để start web.

Thứ tự bắt buộc sau khi Owner duyệt migrate: apply migration staging, rồi build lại, rồi mới start PM2 staging.

## Smoke test

Chưa chạy. Web staging chưa listen, DNS chưa có, HTTPS staging chưa có.

| Kiểm tra | Kết quả |
|---|---|
| HTTPS `staging.keyon.vn` | chưa làm được |
| HTTPS `vps-staging.keyon.vn` | chưa làm được |
| Storefront staging | chưa start |
| `/admin/cloudops` yêu cầu staff | chưa start |
| Portal staging | chưa start |
| Host-only cookies | chưa xác minh |
| Ticket một lần, hết hạn | chưa xác minh |
| Logout và revocation | chưa xác minh |
| Customer A không đọc dữ liệu Customer B | chưa xác minh |
| Năm live flags runtime | chưa xác minh |
| Worker heartbeat | worker chưa start |
| Noindex runtime | chưa xác minh |
| Không có provider credential | database trống, chưa seed |
| Không có job tạo VPS hoặc renew | worker chưa start |
| Không có payment thật | chưa có process staging; env không có secret payment |
| Health và queue staging | chưa start |

## Security isolation

Đã xác minh:

- Production PM2, container, checkout, health không đổi
- Staging database và Redis khác port, khác user, khác volume
- Port staging chỉ bind loopback
- Env staging không chứa secret production, không chứa OVH, không chứa payment production
- Secret staging không nằm trong Git
- Nginx production chưa sửa
- Không seed credential
- Không tạo VPS

Chưa xác minh vì staging chưa phục vụ traffic:

- Cookie host-only trên hai host staging
- CSRF allowlist runtime với `staging.keyon.vn` và `vps-staging.keyon.vn`
- Cách ly dữ liệu khách hàng trên portal

Code hiện tại nhận portal host từ `CLOUDOPS_PORTAL_URL` và thêm host `NEXT_PUBLIC_APP_URL` vào CSRF allowlist. Điều này chỉ kiểm được sau khi web staging chạy sau Nginx.

## Rollback

Staging hiện chưa migrate và chưa có process web/worker. Rollback phần đã tạo:

1. Không đụng `/opt/keyon`, PM2 production, Nginx production, hay Compose production.
2. Nếu cần dừng datastore staging: `docker compose -f /opt/keyon-staging/compose.staging.yaml --env-file /opt/keyon-staging/.env.compose.staging stop`
3. Không chạy `docker compose down` trong thư mục production.
4. Nếu sau này đã migrate staging và cần lùi: dừng `keyon-staging-worker`, rồi `keyon-staging-web`, restore dump `/var/backups/keyon-staging/keyon_staging-pre-migrate-20261225T091037Z.dump` vào `keyon_staging` trên `127.0.0.1:5433` only.
5. Nếu đã thêm Nginx staging: gỡ đúng file staging, `nginx -t`, rồi reload. Không sửa `keyon.vn` và `vps.keyon.vn`.
6. Nếu đã tạo DNS staging: xóa hoặc tắt chỉ `staging.keyon.vn` và `vps-staging.keyon.vn`.

Dump hiện tại là database trống. Sau migrate phải tạo dump mới trước khi có dữ liệu kiểm thử quan trọng.

## Việc Owner cần làm

1. Tạo DNS Cloudflare cho `staging.keyon.vn` và `vps-staging.keyon.vn`, origin `139.99.97.242`, proxy bật. Không đổi bản ghi production. Agent không có token Cloudflare nên không tạo được bản ghi.
2. Xác nhận rõ ràng cho phép chạy migration **chỉ** trên database staging `keyon_staging` tại `127.0.0.1:5433`, commit `6ab2efa3e81cd6f1b66a5872495e25bd261786e3`, đủ 39 migration theo thứ tự ở trên.

Sau hai xác nhận đó mới tiếp tục: migrate staging, build lại, start `keyon-staging-web` và `keyon-staging-worker` trên `127.0.0.1:3001`, thêm Nginx staging, kiểm tra DNS/HTTPS, rồi smoke test.

## Các bước chưa hoàn thành

- DNS staging
- Phê duyệt và thực thi migration staging
- Build staging hoàn chỉnh
- PM2 `keyon-staging-web` và `keyon-staging-worker`
- Nginx staging và reload
- HTTPS và smoke test
- Xác minh cookie, ticket, logout, cách ly khách hàng, heartbeat, noindex runtime
- Verdict `STAGING_DEPLOYED`

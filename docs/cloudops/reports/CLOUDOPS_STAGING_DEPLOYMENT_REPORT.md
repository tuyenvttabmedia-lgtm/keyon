# KEYON CloudOps — Staging Deployment Report

Ngày: 2026-12-25  
Phạm vi: triển khai staging CloudOps trên VPS production hiện tại, cô lập ứng dụng, database, Redis, worker và secrets  
Không thực hiện: migrate production, restart PM2 production, sửa `.env` production, sửa server block production, tạo VPS, thanh toán thật, gọi API OVHcloud, gắn credential provider

## Verdict

**`STAGING_DEPLOYMENT_PARTIAL`**

Migration staging đã chạy đúng phạm vi Owner duyệt. Ứng dụng staging đã build và PM2 staging đang chạy trên loopback. Production không bị ảnh hưởng.

Chưa ghi `STAGING_DEPLOYED`. Public DNS staging vẫn `NXDOMAIN`, Nginx staging chưa thêm, HTTPS public chưa kiểm được. Cookie, ticket, logout và cách ly khách hàng chưa xác minh vì database staging chưa có tài khoản. Không tạo user giả để đánh dấu PASS.

Không ghi `PASS_LIVE`, `RELEASE_READY` hoặc `PRODUCTION_READY`.

## Git

| Mục | Giá trị |
|---|---|
| Thời điểm bootstrap | `2026-12-25T09:07:04Z` |
| Thời điểm migrate được duyệt | `2026-12-25T09:21:31Z` |
| Staging directory | `/opt/keyon-staging` |
| Staging commit | `6ab2efa3e81cd6f1b66a5872495e25bd261786e3` |
| Staging ref | detached `HEAD` |
| Production checkout | `/opt/keyon` |
| Production commit | `6215f252dbeb8ead6cd81453f59022ce595d9234` |
| Production commit sau migrate và smoke | không đổi |

Owner duyệt đúng commit `6ab2efa3e81cd6f1b66a5872495e25bd261786e3`. Checkout staging không được kéo lên commit báo cáo sau đó.

## Domain và HTTPS

| Host | DNS lúc kiểm tra lại | HTTPS public |
|---|---|---|
| `staging.keyon.vn` | `NXDOMAIN` | chưa kiểm tra được |
| `vps-staging.keyon.vn` | `NXDOMAIN` | chưa kiểm tra được |
| `keyon.vn` | Cloudflare, không đổi | `200`, `/api/health` `healthy` |
| `www.keyon.vn` | không đổi | không đụng |
| `vps.keyon.vn` | không đổi | `307` về `https://keyon.vn/login?next=/portal/vps`, `x-robots-tag: noindex, nofollow` |

IP public VPS: `139.99.97.242`.

Origin certificate vẫn có SAN `*.keyon.vn` và `keyon.vn`. UFW chỉ mở `80/443` cho Cloudflare. Bản ghi staging, khi Owner tạo, cần proxy Cloudflare về origin này.

Nginx chưa thêm server block staging. Hash production giữ nguyên:

- `/etc/nginx/sites-available/keyon.vn` `e90251fefca07ed9cf1d411df1d903198388f5c8b772b01fa30c9ffd27547e8e`
- `/etc/nginx/sites-available/vps.keyon.vn` `acef5e1a79bbf9733b17d594262472adc6b526f8e1e0cb10e6c4f80618d21e6f`

`sites-enabled` vẫn chỉ có `keyon.vn` và `vps.keyon.vn`.

## Tài nguyên VPS

| Mục | Trước triển khai | Sau PM2 staging và smoke |
|---|---|---|
| Host | `vps-748838d3` | `vps-748838d3` |
| CPU | 4 vCPU | 4 vCPU |
| RAM available | khoảng 6.3 GiB | `5918 MiB` |
| Swap used | `0` | `0` |
| Disk `/` | trống khoảng 63G | used 10G, trống 62G |

Build staging không phải dừng production để lấy RAM.

## Container staging

| Container | Trạng thái | Bind |
|---|---|---|
| `keyon-staging-postgres` | healthy | `127.0.0.1:5433` |
| `keyon-staging-redis` | healthy | `127.0.0.1:6380` |
| `keyon-prod-postgres` | healthy, không migrate | `127.0.0.1:5432` |
| `keyon-prod-redis` | healthy, không đụng | `127.0.0.1:6379` |

Từ Internet, TCP `5432`, `5433`, `6379`, `6380` và `3001` đóng.

## PM2

| Process | cwd | Bind / vai trò | Restart |
|---|---|---|---|
| `keyon-web` | `/opt/keyon/web` | `127.0.0.1:3000` | `16`, không đổi |
| `keyon-worker` | `/opt/keyon/web` | worker production | `46`, không đổi |
| `keyon-staging-web` | `/opt/keyon-staging/web` | `127.0.0.1:3001` | `0`, online |
| `keyon-staging-worker` | `/opt/keyon-staging/web` | worker staging | `0`, online |

`pm2 save` đã ghi danh sách process hiện tại. Production không bị restart. PID production giữ nguyên trong lúc start staging.

## Database và migration

Owner approval: `APPROVED` cho database `keyon_staging` tại `127.0.0.1:5433`, commit `6ab2efa`, 39 migration.

Gate trước migrate:

- `DATABASE_URL` host `127.0.0.1`, port `5433`, database `keyon_staging`, user `keyon_staging`
- `current_database()` = `keyon_staging`
- Prisma datasource in ra `PostgreSQL database "keyon_staging" ... at "127.0.0.1:5433"`
- Production applied migrations trước migrate: `32`

Backup ngay trước migrate:

- `/var/backups/keyon-staging/keyon_staging-pre-migrate-approved-20261225T092109Z.dump`
- `846` bytes
- SHA-256 `e08cf03aae4ef8a3cde88fe6a318a788293add9f94943d94ed2b0257c9815d77`
- `pg_restore -l` đọc được

`npx prisma migrate deploy` đã apply đủ 39 migration theo thứ tự trong báo cáo trước. Sau đó:

- `npx prisma migrate status`: `Database schema is up to date`
- Datasource status vẫn là `keyon_staging` tại `127.0.0.1:5433`
- Staging applied migrations: `39`
- Staging failed hoặc rolled back: `0`
- `Order` count: `0`
- `Order_code_seq`: `last_value=1`, `is_called=false`
- `CloudResource_cloudServiceId_fkey` delete rule: `RESTRICT`
- Production applied migrations sau migrate: `32`
- Production `prisma migrate status` không chạy lại trong bước này; số migration production không đổi

Migration `20261224150000_cloudops_resource_foundation` tự tạo 1 hàng `CloudProviderAccount` (`cloudops-ovh-we`, không có secret) và 3 hàng `CloudPlanMapping`. `CloudProviderCredential` = `0`. Không seed credential.

Không chạy migrate production.

## Redis

- Staging `127.0.0.1:6380`, `PING` thành công
- Worker staging ghi heartbeat `keyon:worker:heartbeat` trên Redis staging
- Heartbeat lúc kiểm tra lại cách thời điểm đo khoảng 3.5 giây
- Process staging chỉ mở socket tới `5433` và `6380`
- Process production vẫn mở socket tới `5432` và `6379`

## Environment

Chỉ báo trạng thái, không in secret.

| Biến | Trạng thái |
|---|---|
| `NODE_ENV` | `production` |
| `NEXT_PUBLIC_APP_URL` | `https://staging.keyon.vn` |
| `CLOUDOPS_PORTAL_URL` | `https://vps-staging.keyon.vn` |
| `DATABASE_URL` | `127.0.0.1:5433/keyon_staging` |
| `REDIS_URL` | `127.0.0.1:6380` |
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
| Payment production secrets | không có |
| `web/data/cms/payment.json` staging | không có |

Năm cờ live được đặt `0` trong env và được gate trước khi start worker. Chưa đăng nhập Admin để xem nhãn runtime trên `/admin/cloudops`.

## Build

Sau migrate, `npm run build` trên `/opt/keyon-staging/web` thành công. `BUILD_ID` là `-UoBO2wyZRjtqEkWQmKCe`. Có `prerender-manifest.json` và `routes-manifest.json`.

## Smoke test

Smoke public HTTPS chưa chạy được vì DNS chưa có và Nginx staging chưa gắn.

Smoke loopback trên `127.0.0.1:3001`:

| Kiểm tra | Kết quả |
|---|---|
| Storefront `Host: staging.keyon.vn` `/` | `200`, title KEYON, meta `noindex, follow` |
| `robots.txt` | `Disallow: /`, `Host: staging.keyon.vn` |
| `/login` | `200` |
| `/admin/cloudops` không có session | `307` tới `https://staging.keyon.vn/login` |
| Portal `Host: vps-staging.keyon.vn` `/` | `307` tới `https://staging.keyon.vn/login?next=%2Fportal%2Fvps`, `x-robots-tag: noindex, nofollow` |
| Portal `/api/admin/users` | `404`, noindex |
| `/api/health` staging | `503` `degraded` |
| Worker heartbeat | có trên Redis staging |
| Credential provider | `0` |
| User / order / payment / service / resource / provision attempt / renewal / portal ticket | đều `0` |
| Job tạo VPS hoặc renew | không có hàng dữ liệu |
| Production `/` và `/api/health` từ Internet | `200`, health `healthy` |
| Production portal | hành vi cũ giữ nguyên |

Health staging `degraded` vì runtime `NODE_ENV=production` và payment provider mặc định là `stub`. Health coi stub trong production là không healthy. Checkout gọi payment sẽ bị từ chối stub. Không bật SePay production và không bật stub confirm.

Các mục chưa xác minh:

- HTTPS hai host public
- Cookie host-only sau đăng nhập
- Ticket portal dùng một lần, hết hạn 60 giây
- Logout và revocation
- Customer A không đọc dữ liệu Customer B
- Admin overview hiện năm cờ live đang tắt

Database staging chưa có user. Không tạo tài khoản giả để hoàn tất các mục này.

## Security isolation

Đã xác minh:

- Production commit, PM2 restart count, health public và Nginx hash không đổi
- Migration chỉ vào `keyon_staging` tại `127.0.0.1:5433`
- Staging web và worker chỉ kết nối PostgreSQL `5433` và Redis `6380`
- Env staging không có secret production, OVH, hoặc payment production
- Không có credential provider
- Live flags trong env đều `0`
- Portal host staging rewrite và chặn API không thuộc `/api/vps/*`
- Noindex storefront và portal trên request loopback có Host staging

Chưa xác minh trên HTTPS public và session thật.

## Rollback

Nếu cần lùi staging sau migrate:

1. `sudo -u keyon pm2 stop keyon-staging-worker`
2. `sudo -u keyon pm2 stop keyon-staging-web`
3. Restore dump `/var/backups/keyon-staging/keyon_staging-pre-migrate-approved-20261225T092109Z.dump` vào database `keyon_staging` trên container `keyon-staging-postgres` only.
4. Không restore dump này lên production.
5. Không chạy `docker compose down` trong `/opt/keyon`.
6. Nginx production không cần rollback vì chưa sửa.
7. DNS staging chưa tạo nên chưa cần xóa.

Nếu chỉ dừng ứng dụng staging mà giữ schema:

```text
sudo -u keyon pm2 stop keyon-staging-worker
sudo -u keyon pm2 stop keyon-staging-web
```

## Việc Owner cần làm

1. Tạo DNS Cloudflare cho `staging.keyon.vn` và `vps-staging.keyon.vn`, origin `139.99.97.242`, proxy bật. Không sửa bản ghi production.
2. Sau DNS, cho phép thêm Nginx staging, kiểm tra HTTPS, rồi tạo tài khoản kiểm thử staging nếu cần xác minh cookie, ticket và cách ly khách hàng.
3. Quyết định payment staging riêng nếu cần health `healthy`. Không dùng secret production.

## Các bước chưa hoàn thành

- DNS staging
- Nginx staging và reload
- HTTPS public
- Smoke session, cookie, ticket, logout, cách ly khách hàng
- Health staging `healthy` khi chưa có payment provider hợp lệ cho `NODE_ENV=production`
- Verdict `STAGING_DEPLOYED`

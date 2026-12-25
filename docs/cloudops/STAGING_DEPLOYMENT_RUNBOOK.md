# KEYON CloudOps — Staging Deployment Runbook

Runbook này dành cho bước triển khai staging sau khi Owner review. Lượt lập tài liệu không chạy các bước dưới đây.

Không dùng runbook này cho production. Không đổi DNS production. Không restart service production.

## Điều kiện dừng

Dừng nếu một trong các điều sau đúng:

- Database hoặc Redis staging trùng production.
- Secret staging lấy từ production.
- `NEXT_PUBLIC_APP_URL` hoặc `CLOUDOPS_PORTAL_URL` trỏ `keyon.vn` hoặc `vps.keyon.vn`.
- Một trong năm cờ live khác `0`.
- Chưa có backup database staging trước migrate.
- Owner chưa duyệt migrate.
- Có yêu cầu tạo VPS, thanh toán thật, hoặc gọi API OVHcloud có phí.

## 1. Application deployment

Trạng thái hiện tại: `NOT_READY`.

Khi Owner duyệt hạ tầng:

1. Checkout commit đã duyệt trên máy staging, không dùng working tree local.
2. Tạo env staging theo `STAGING_ENVIRONMENT_VARIABLES.md`.
3. `npm ci` trong `web/`.
4. Chưa migrate cho đến mục 3 và 4.
5. `npm run build`.
6. Chạy một process web, lắng nghe nội bộ sau reverse proxy HTTPS.
7. Chưa start worker cho đến mục Redis/Worker.

Smoke tối thiểu sau web lên:

- `GET /api/health` nội bộ. Khi worker chưa chạy, health có thể degraded vì heartbeat.
- Trang chủ staging trả về và không index.
- `/admin/cloudops` chuyển về login khi chưa có session staff.

## 2. Database backup

Trạng thái hiện tại: `OWNER_ACTION_REQUIRED`.

Trước migrate staging:

1. Xác nhận `DATABASE_URL` là PostgreSQL staging.
2. `pg_dump` toàn bộ database staging ra nơi tách khỏi máy app.
3. Ghi tên file, thời điểm, và commit sẽ migrate.
4. Thử đọc được file dump. Chưa cần restore nếu dump vừa tạo trên DB trống, nhưng phải giữ file.

Không backup đè lên production. Không dump production vào staging trong runbook này.

## 3. Migration preflight

Trạng thái hiện tại: `NOT_READY` vì chưa có DB staging.

Trên staging, chỉ đọc:

1. `npx prisma migrate status`
2. Nếu database đã có bảng `Order`, lấy mã `KO` lớn nhất.
3. Nếu đã có `CloudRenewal`, đếm service có nhiều hơn một renewal ở `PENDING_PAYMENT`, `PAID`, `RENEWING`, `UNKNOWN`.
4. Xác nhận chưa có migration lỗi giữa chừng.

Thứ tự migration CloudOps phải giữ nguyên như assessment. Hai migration hotfix đi sau `20261225140000_cloudops_product_families`:

- `20261225150000_order_code_sequence`
- `20261225151000_cloudops_history_restrict`

Local đã up to date. Điều đó không thay thế preflight staging.

## 4. Migration execution approval

Trạng thái hiện tại: `OWNER_ACTION_REQUIRED`.

Chỉ chạy `npx prisma migrate deploy` trên staging sau khi Owner duyệt bằng văn bản trong bước triển khai sau. Lượt này không chạy lệnh đó trên production, và cũng không tạo database staging.

Sau migrate:

- `npx prisma migrate status` phải up to date.
- Không seed credential provider.
- Không đổi giá bán.

## 5. Redis

Trạng thái hiện tại: `NOT_READY`.

- Redis staging riêng, không public Internet nếu không cần.
- `REDIS_URL` chỉ có trên secret store staging.
- App và worker dùng cùng Redis staging, không dùng Redis production.
- Kiểm tra `PING` từ host app trước khi start worker.

## 6. Worker

Trạng thái hiện tại: `NOT_READY`.

Chỉ start worker staging khi:

- Live flags đều `0`.
- Database staging không chứa credential production.
- Redis staging đã `PING` được.

Process worker tách process web. Sau start:

- Heartbeat xuất hiện trong health nội bộ.
- Log không chứa secret.
- Không có job tạo VPS, gia hạn, stop, restore.

Shutdown: gửi SIGTERM, chờ tối đa `WORKER_SHUTDOWN_TIMEOUT_MS`. Không `kill -9` trừ khi process treo quá timeout.

Không start worker trên database local trong bước chuẩn bị này.

## 7. Encryption

Trạng thái hiện tại: `OWNER_ACTION_REQUIRED`.

1. Owner đặt `DELIVERY_ENCRYPTION_KEY` staging, tối thiểu 32 ký tự.
2. Owner đặt `CLOUDOPS_CREDENTIAL_ENCRYPTION_KEY` staging, tối thiểu 32 ký tự, khi sẵn sàng rotation.
3. Không in hai giá trị này.
4. Giữ `DELIVERY_ENCRYPTION_KEY` sau khi đặt khóa CloudOps.
5. Chưa gắn credential OVHcloud thì chưa có blob để rotate.
6. Nếu sau này seal credential staging, lần đọc thành công sẽ re-encrypt blob cũ sang `ck1.` khi khóa CloudOps hợp lệ.

Thiếu khóa CloudOps: hệ thống vẫn đọc blob legacy. Key ngắn: fail closed. Không tự tạo khóa thay.

## 8. Domain và HTTPS

Trạng thái hiện tại: `BLOCKED_EXTERNAL`.

Đề xuất host staging, tên cụ thể do Owner chọn:

- Storefront staging, không phải `keyon.vn`.
- Portal staging, không phải `vps.keyon.vn`.
- Admin trên storefront staging: `/admin/cloudops`.

Việc cần bên ngoài: DNS staging và chứng chỉ HTTPS. Không sửa bản ghi production.

Reverse proxy phải truyền `Host`, `X-Forwarded-Host`, `X-Forwarded-Proto`.

## 9. Session

Trạng thái hiện tại: `NOT_VERIFIED` trên staging.

Sau HTTPS staging:

- Cookie storefront chỉ trên host storefront, HttpOnly, Secure, SameSite=Lax, không có `Domain`.
- Cookie portal chỉ trên host portal, cùng thuộc tính.
- Mở portal từ storefront tạo ticket dùng một lần, hết hạn 60 giây.
- Dùng lại ticket cũ phải thất bại.
- Logout một phía làm phía kia hết session.
- Khách A không mở được máy của khách B.

## 10. Admin access

Trạng thái hiện tại: `NOT_VERIFIED` trên staging.

- `/admin` yêu cầu staff.
- `/admin/cloudops` hiển thị năm cờ live đang tắt.
- Staff không có capability fulfillment không được thao tác vận hành.
- Đăng nhập Admin không bật live operation.

## 11. Customer portal

Trạng thái hiện tại: `NOT_VERIFIED` trên staging.

- Host portal rewrite về `/vps`.
- `/api` trên host portal chỉ mở `/api/health` và `/api/vps/*`.
- Response portal có `X-Robots-Tag: noindex, nofollow`.
- Portal không hiện mật khẩu máy khi chưa READY.

## 12. Payment isolation

Trạng thái hiện tại: `NOT_VERIFIED` trên staging.

- Webhook staging, nếu bật, chỉ vào Payment Domain.
- Payment success chỉ tạo fulfillment job.
- Provision intent chỉ được tạo khi Payment `SUCCEEDED`.
- Live provision vẫn OFF nên không tạo VPS.
- Không gọi SePay production.
- Không ghi `PASS_LIVE` từ sandbox hoặc mock.

`NODE_ENV=production` từ chối stub. Nếu Owner chưa duyệt SePay sandbox, staging có thể checkout tạo đơn chờ thanh toán và dừng ở đó.

## 13. CloudOps safety gates

Trạng thái code local: `READY`. Runtime staging: `NOT_VERIFIED`.

Trên staging, xác nhận Admin overview hiện:

- Cấp phát live đang tắt
- Cấp phát tự động đang tắt
- Gia hạn live đang tắt
- Vòng đời máy đang tắt
- Cài lại máy đang tắt

Không bật các cờ này để “thử staging”.

## 14. Monitoring

Trạng thái hiện tại: `NOT_READY`.

- Health nội bộ kiểm tra database, Redis, worker heartbeat.
- Health public chỉ trả `status` và `timestamp`.
- Theo dõi queue depth nội bộ.
- Cảnh báo khi worker stale quá 120 giây.

## 15. Rollback

Trạng thái hiện tại: `NOT_READY`.

Rollback staging:

1. Dừng worker, rồi dừng web.
2. Restore `pg_dump` lấy trước migrate.
3. Trả code về commit trước nếu cần.
4. Start web, rồi worker, với live flags vẫn `0`.
5. Kiểm tra health nội bộ.

Không rollback bằng cách xóa bảng CloudOps nếu staging đã có đơn hoặc service. Không restore dump staging lên production.

## Sau runbook

Owner review. Chưa triển khai staging trong bước lập tài liệu này. Chưa triển khai production.

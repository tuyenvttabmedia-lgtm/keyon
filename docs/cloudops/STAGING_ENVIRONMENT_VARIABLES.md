# KEYON CloudOps — Staging Environment Variables

Tài liệu này chỉ liệt kê tên biến. Không ghi giá trị secret.

Nguồn: `web/.env.example`, code đọc `process.env`, và kiểm tra local ngày 2026-12-25. Local không in giá trị secret.

Staging phải dùng secret store riêng. Không copy `.env` production sang staging.

## Cờ bắt buộc giữ nguyên

Các biến sau phải là `0` trên staging cho đến khi Owner có quyết định riêng:

```text
CLOUDOPS_LIVE_PROVISION=0
CLOUDOPS_LIVE_RENEWAL=0
CLOUDOPS_LIVE_LIFECYCLE=0
CLOUDOPS_AUTO_PROVISION=0
CLOUDOPS_REINSTALL=0
```

Unset cũng được code coi là OFF. Vẫn nên đặt tường minh `0`.

## 1. Required application variables

| Biến | Bắt buộc | Ghi chú |
|---|---|---|
| `NODE_ENV` | Có | Staging HTTPS đặt `production` để cookie `Secure` và để không mở toggle dev |
| `NEXT_PUBLIC_APP_URL` | Có | Origin storefront staging, HTTPS. Không đặt `https://keyon.vn` trên staging |
| `LOG_LEVEL` | Không | Mặc định `info` |
| `SEO_NOINDEX` | Nên có | Staging đặt noindex |

## 2. Database và Redis

| Biến | Bắt buộc | Ghi chú |
|---|---|---|
| `DATABASE_URL` | Có | PostgreSQL staging riêng |
| `REDIS_URL` | Có | Redis staging riêng |
| `REDIS_PASSWORD` | Nếu Redis có mật khẩu | Không commit |

## 3. Session và authentication

| Biến | Bắt buộc | Ghi chú |
|---|---|---|
| `SESSION_SECRET` | Có | Code yêu cầu tối thiểu 16 ký tự. Staging dùng secret mới, nên từ 32 ký tự |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Nếu bật Turnstile | Có thể cấu hình trong Admin |
| `TURNSTILE_SECRET_KEY` | Nếu bật Turnstile | Không commit |

Cookie không có biến `Domain`. Không thêm cookie wildcard.

## 4. Encryption keys

| Biến | Bắt buộc | Ghi chú |
|---|---|---|
| `DELIVERY_ENCRYPTION_KEY` | Có | Tối thiểu 32 ký tự. Giữ trong suốt dual-read |
| `CLOUDOPS_CREDENTIAL_ENCRYPTION_KEY` | Owner cấu hình trước rotation | Tối thiểu 32 ký tự khi đặt. Local hiện chưa đặt: `OWNER_CONFIGURATION_PENDING` |

Không ghi giá trị hai khóa này vào git, báo cáo hoặc log.

## 5. Payment integration

| Biến | Bắt buộc | Ghi chú |
|---|---|---|
| `PAYMENT_PROVIDER` | Có | Staging không dùng thanh toán production. `stub` bị từ chối khi `NODE_ENV=production` |
| `PAYMENT_EXPIRE_MS` | Không | Mặc định 15 phút |
| `SEPAY_ENVIRONMENT` | Nếu dùng SePay | Staging chỉ `sandbox` nếu Owner duyệt thử thanh toán |
| `SEPAY_PG_MERCHANT_ID` | Nếu SePay sandbox | Secret staging riêng |
| `SEPAY_PG_SECRET_KEY` | Nếu SePay sandbox | Không dùng secret production |
| `SEPAY_PG_IPN_SECRET` | Nếu SePay sandbox | Không dùng secret production |
| `SEPAY_PG_PAYMENT_METHOD` | Không | |
| `SEPAY_ACCOUNT_NUMBER` | Chỉ production bank webhook | Không dùng trên staging |
| `SEPAY_BANK_BIN` | Chỉ production bank webhook | |
| `SEPAY_BANK_NAME` | Chỉ production bank webhook | |
| `SEPAY_BANK_DISPLAY_NAME` | Chỉ production bank webhook | |
| `SEPAY_ACCOUNT_NAME` | Chỉ production bank webhook | |
| `SEPAY_QR_TEMPLATE` | Không | |
| `SEPAY_WEBHOOK_SECRET` | Chỉ production bank webhook | Không dùng trên staging |
| `SEPAY_API_KEY` | Chỉ nếu luồng SePay đó cần | Không dùng secret production |
| `ALLOW_STUB_CONFIRM` | Không | Bị chặn trên production runtime |

PayOS và MegaPay có trong code provider, nhưng staging CloudOps không cần bật thêm phương thức. Không thêm payment method OVHcloud.

Webhook staging, nếu có, trỏ `{NEXT_PUBLIC_APP_URL}/api/webhooks/sepay` của host staging.

## 6. CloudOps provider configuration

| Biến | Bắt buộc | Ghi chú |
|---|---|---|
| `OVH_API_ENDPOINT` | Không | Mặc định endpoint OVH Canada trong code |
| `OVH_APPLICATION_KEY` | Không ở giai đoạn đầu | Không tự thêm |
| `OVH_APPLICATION_SECRET` | Không ở giai đoạn đầu | Không tự thêm |
| `OVH_CONSUMER_KEY` | Không ở giai đoạn đầu | Không tự thêm |

Giai đoạn staging an toàn đầu tiên chạy khi chưa có credential provider. Worker khi đó không gọi được OVHcloud. Nếu Owner sau này gắn credential chỉ đọc, live flags vẫn phải là `0`.

## 7. Feature flags

| Biến | Staging | Ghi chú |
|---|---|---|
| `CLOUDOPS_LIVE_PROVISION` | `0` | |
| `CLOUDOPS_LIVE_RENEWAL` | `0` | Độc lập với provision |
| `CLOUDOPS_LIVE_LIFECYCLE` | `0` | Độc lập với provision và renewal |
| `CLOUDOPS_AUTO_PROVISION` | `0` | Cần cả live provision mới chạy |
| `CLOUDOPS_REINSTALL` | `0` | |
| `CLOUDOPS_GRACE_HOURS` | `0` | Mặc định code là `0` |
| `CLOUDOPS_SYNC_MS` | Không | Mặc định 300000 |
| `CLOUDOPS_AUTO_PROVISION_MS` | Không | Mặc định 30000 |
| `CLOUDOPS_RENEWAL_MS` | Không | Mặc định 30000 |
| `ALLOW_DEMO` | Không | Không bật trên staging HTTPS |

## 8. Portal URL và domain

| Biến | Bắt buộc | Ghi chú |
|---|---|---|
| `CLOUDOPS_PORTAL_URL` | Có trên staging | Origin portal staging. Mặc định code là `https://vps.keyon.vn`; staging không được để mặc định đó |
| `NEXT_PUBLIC_APP_URL` | Có | Xem nhóm 1 |

Host portal được suy ra từ `CLOUDOPS_PORTAL_URL`. Không dùng chung cookie giữa storefront staging và portal staging.

## 9. Monitoring và logging

| Biến | Bắt buộc | Ghi chú |
|---|---|---|
| `WORKER_HEARTBEAT_MS` | Không | Mặc định 15000 |
| `WORKER_SHUTDOWN_TIMEOUT_MS` | Không | Mặc định 20000 |
| `HEALTHCHECKS_PING_URL` | Không | Nếu Owner muốn ping ngoài |
| `TELEGRAM_BOT_TOKEN` | Không | Có thể cấu hình Admin |
| `TELEGRAM_CHAT_ID` | Không | |
| `LOG_LEVEL` | Không | Không log secret |

## Biến ứng dụng khác staging vẫn cần

Các nhóm này không thuộc CloudOps nhưng app hiện tại đọc chúng:

- Mail: `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`, `MAIL_REPLY_TO`
- Storage: `STORAGE_DRIVER`, `STORAGE_LOCAL_ROOT`, và biến Wasabi nếu dùng object storage
- License: `LICENSE_RESERVE_TTL`, `LICENSE_TTL_SWEEP_MS`
- Supplier stub: `PAX8_DRIVER=stub` cho đến khi có quyết định khác

Mail staging không gửi tới khách thật nếu chưa có quyết định riêng.

## Local hiện tại, không phải staging

- Database local.
- `DELIVERY_ENCRYPTION_KEY` có độ dài hợp lệ.
- `CLOUDOPS_CREDENTIAL_ENCRYPTION_KEY` chưa đặt.
- Năm cờ live unset, tương đương OFF.
- Không có biến OVH trên process local đã kiểm tra.
- `CLOUDOPS_PORTAL_URL` chưa đặt trên local.
- Payment local là SePay sandbox. Không dùng kết quả đó làm staging PASS.

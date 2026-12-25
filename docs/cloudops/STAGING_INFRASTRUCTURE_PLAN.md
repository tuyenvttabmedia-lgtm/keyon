# KEYON CloudOps — Staging Infrastructure Plan

Đây là đề xuất. Lượt này không tạo máy chủ, database, Redis, DNS, hay tài khoản dịch vụ.

## Mục tiêu

Một staging riêng để chạy KEYON CloudOps với live flags tắt, trước mọi quyết định production.

Staging không dùng:

- Database production
- Redis production
- Secret production
- Domain production
- Credential OVHcloud production

## Sơ đồ kết nối

```mermaid
flowchart LR
  User[Trình duyệt] --> DNS[DNS staging]
  DNS --> Proxy[HTTPS reverse proxy]
  Proxy --> Web[Next.js web]
  Web --> PG[(PostgreSQL staging)]
  Web --> Redis[(Redis staging)]
  Worker[Worker staging] --> PG
  Worker --> Redis
  Web --> Secrets[Secret store staging]
  Worker --> Secrets
  Worker -.->|chỉ khi Owner gắn credential và vẫn chỉ đọc| OVH[OVHcloud]
  Pay[SePay sandbox tùy chọn] --> Web
```

Luồng thanh toán nếu được bật sau này:

`SePay webhook staging` → Payment Domain → fulfillment job. Không đi thẳng từ webhook sang OVHcloud.

Luồng portal:

`Storefront staging /portal/vps` → ticket một lần → `Portal staging /auth/callback` → cookie host-only của portal.

## Thành phần tối thiểu

| Thành phần | Đề xuất | Không làm |
|---|---|---|
| Application | 1 instance Next.js | Không scale nhiều vùng trong bước đầu |
| Worker | 1 process riêng trên cùng máy hoặc máy nội bộ | Không chạy worker trên production để giả staging |
| PostgreSQL | 1 database staging riêng | Không schema chung với production |
| Redis | 1 instance staging riêng | Không dùng Redis production |
| Domain | 2 host staging: storefront và portal | Không đổi `keyon.vn`, `www.keyon.vn`, `vps.keyon.vn` |
| HTTPS | Chứng chỉ cho hai host staging | Không thay chứng chỉ production |
| Secret store | File env hoặc secret manager chỉ staging | Không commit secret |
| Backup | `pg_dump` staging trước migrate | Không lấy dump production làm staging mặc định |
| Provider | Chưa gắn credential | Không tạo VPS |

Admin ở trên host storefront staging, path `/admin/cloudops`. Portal ở host riêng để cookie host-only tách phiên.

## Tài nguyên đề xuất

Chưa có số đo staging. Mức dưới đây là đề xuất tối thiểu cho một môi trường kiểm thử nội bộ, không phải sizing production:

| Tài nguyên | Đề xuất tối thiểu |
|---|---|
| CPU | 2 vCPU cho app + worker, hoặc tách worker nếu máy nhỏ bị nghẽn build |
| RAM | 4 GB |
| Disk | 40 GB, gồm chỗ cho dump |
| PostgreSQL | Cùng máy staging hoặc dịch vụ Postgres riêng, không public nếu không cần |
| Redis | Cùng máy staging, bind nội bộ |

Chi phí: `NOT_VERIFIED`. Lượt này không có báo giá nhà cung cấp và không tạo tài nguyên, nên không ghi số tiền.

## Mạng

- Chỉ reverse proxy nhận HTTPS public.
- Next.js và worker lắng nghe nội bộ.
- PostgreSQL và Redis không mở ra Internet.
- Health public không trả chi tiết queue. Health đầy đủ chỉ từ loopback, theo code hiện tại.

## Cấu hình bắt buộc khi tạo sau này

- `NODE_ENV=production`
- `NEXT_PUBLIC_APP_URL` = origin storefront staging
- `CLOUDOPS_PORTAL_URL` = origin portal staging
- Năm cờ CloudOps live = `0`
- Không đặt credential OVHcloud ở lần dựng đầu
- Không đặt SePay production

## Những gì đã kiểm tra và những gì chưa

Đã kiểm tra trên repo local: code host portal, cookie, queue, worker shutdown, health, migration files.

Chưa kiểm tra: máy staging, DNS staging, chứng chỉ staging, dung lượng thật, chi phí thật, production.

## Phụ thuộc ngoài

- Owner chọn nhà cung cấp staging.
- DNS và HTTPS staging.
- Nếu thử thanh toán: tài khoản SePay sandbox riêng.
- Nếu sau này đọc provider: credential OVHcloud do Owner gắn, live flags vẫn tắt.

## Việc cần phê duyệt

1. Owner duyệt plan này.
2. Owner duyệt chi phí và nhà cung cấp, sau khi có báo giá thật.
3. Owner duyệt tạo tài nguyên.
4. Sau đó mới làm theo runbook.

Không tự tạo hạ tầng trong bước chuẩn bị này.

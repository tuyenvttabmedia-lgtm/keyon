# 01 — Audit hệ thống hiện tại

Batch 00 chỉ đọc repo. Phase 0 đã đọc database production, chỉ SELECT.

## Ứng dụng

- Một app Next.js trong `web/`. Storefront: `web/src/app/(storefront)/`. Admin: `web/src/app/admin/`.
- Worker: `web/scripts/worker.ts` khởi động worker trong `web/src/server/queue/workers.ts`.
- Queue BullMQ: `payment`, `fulfillment`, `email` — `web/src/server/queue/index.ts`.
- Chưa có thư mục `docs/cloudops` trước batch này. Chưa có route `/admin/cloudops` hay host `vps.keyon.vn`.

## Sản phẩm Cloud đang bán

- VPS Linux dùng slug `cloud-server` — `web/scripts/update-vps-linux-catalog.ts`.
- PDP Cloud: `web/src/storefront/components/pdp/cloud/CloudPdpView.tsx`, `web/src/storefront/lib/cloud-pdp.ts`.
- Tên VPS Linux / VPS Windows / Dedicated Server được nhận diện trong `web/src/storefront/components/pdp/PdpView.tsx`.
- Script cập nhật VPS Windows đặt `fulfillmentStrategy: MANUAL`, `deliverableType: ACCOUNT` — `web/scripts/update-vps-windows-catalog.ts`.
- Script VPS Linux cũ không ghi lại `fulfillmentStrategy`. Production trước Phase 1: 16 variant `KYN-CS-*`, tất cả `MANUAL` / `ACCOUNT` / `SELF_SERVE`, `costVnd` 0, giá Basic 149.000 đến Pro 799.000 cho 1 tháng.
- Phase 1 thay catalog bán bằng 3 variant `KYN-CS-VPS2-*`. Variant cũ bị tắt `active`, không xóa, để đơn cũ vẫn đọc được.

## Dữ liệu

Schema: `web/prisma/schema.prisma`.

| Model | Vai trò hiện tại |
|---|---|
| `User` | Khách và nhân viên. Role: `CUSTOMER`, `ADMIN`, `FULFILLMENT`, `CS`. |
| `Product` / `ProductVariant` | Catalog. Variant có `fulfillmentStrategy`, `deliverableType`, `salesMotion`, `priceVnd`, `costVnd`, `supplierId`, `upstreamProductRef`. |
| `Supplier` | Nhà cung cấp. `integrationMode`: `NONE`, `MANUAL_OPS`, `API`. |
| `Order` / `OrderItem` | Đơn và dòng đơn. |
| `Payment` | Thanh toán. Không có model tên `PaymentAttempt`. |
| `FulfillmentJob` | Một job mỗi dòng đơn. Có `upstreamRequestId` unique và `upstreamProvisionId`. |
| `Delivery` | Payload giao hàng đã mã hóa. |
| `AuditLog` | Nhật ký hành động. |

Không có bảng CloudService, CloudResource, hay credential nhà cung cấp.

## Bảo mật phiên và secret

- Cookie `keyon_session`: `httpOnly`, `sameSite: lax`, `secure` trên production, `path: /`, **không set `domain`** — `web/src/lib/auth.ts` `setSessionCookie`.
- CSRF admin/API chỉ chấp nhận origin `keyon.vn`, `www.keyon.vn` và host trong `NEXT_PUBLIC_APP_URL` — `web/src/middleware.ts`.
- Payload giao hàng mã hóa AES-256-GCM bằng `DELIVERY_ENCRYPTION_KEY` — `web/src/lib/crypto.ts`. Khóa này dùng cho license/mật khẩu giao khách, chưa phải kho credential OVHcloud.

## Phân quyền admin

- Capability thô theo role — `web/src/lib/staff-access.ts`.
- `FULFILLMENT` thấy orders, inbox, stock, suppliers. `CS` không thấy fulfillment.
- API vẫn kiểm tra session và capability, ví dụ `requireStaffSession({ capability: "fulfillment" })` trong `web/src/app/api/admin/fulfillment/complete/route.ts`.
- Chưa có capability CloudOps.

## Tài khoản khách

- `/account`, `/account/orders`, `/account/assets`.
- Trang tài sản đọc `Delivery` và giải mã payload cho đúng chủ đơn — `web/src/app/(storefront)/account/assets/page.tsx`.
- Chưa có trang quản lý VPS.

## Kết luận phần này

KEYON đã có chỗ bán VPS và giao thủ công. Chưa có domain CloudOps. Điểm gắn ít xâm lấn nhất là sau khi đơn `PAID` và fulfillment tạo job, không phải trong webhook SePay.

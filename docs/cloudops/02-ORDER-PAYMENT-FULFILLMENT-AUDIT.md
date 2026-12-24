# 02 — Audit Order, Payment, Fulfillment

## Luồng A — Mua và thanh toán

```
Khách → PDP / checkout → Order PENDING_PAYMENT → Payment
  → SePay webhook POST /api/webhooks/sepay
  → verifyWebhook
  → markPaymentSucceeded
  → Order PAID
  → enqueue fulfillment + gọi fulfillment ngay trong process
```

Bằng chứng:

- Webhook chỉ xác minh thanh toán, không gọi License Pool — `web/src/app/api/webhooks/sepay/route.ts`.
- `markPaymentSucceeded` khóa payment, đối chiếu số tiền, đặt `Order.status = PAID`, rồi `enqueueFulfillmentOrder` và gọi `processFulfillmentForOrder` — `web/src/server/payment/money.ts`.
- Webhook trùng được nhận diện bằng payment đã `SUCCEEDED`.

Hệ quả cho CloudOps: webhook không được chờ OVHcloud tạo máy. Việc tạo máy phải nằm sau `PAID`, trong worker, và không được làm webhook SePay timeout.

## Luồng B — Fulfillment hiện tại

`processFulfillmentForOrder` khóa dòng Order, chuyển `PAID` → `FULFILLING`, tạo một `FulfillmentJob` cho mỗi `OrderItem` nếu chưa có, rồi `runFulfillmentJob` — `web/src/server/fulfillment/engine.ts`.

Registry chiến lược — `web/src/server/fulfillment/registry.ts`:

| Strategy | Hành vi |
|---|---|
| `MANUAL` | Job → `WAITING_HUMAN`. Nhân viên giao sau. |
| `INSTANT` | Lấy license từ pool. |
| `SEMI_AUTOMATED` | Gọi `SupplierProvisioner`. Thiếu `upstreamProductRef` thì `WAITING_HUMAN`. |
| `MANAGED_SUBSCRIPTION` | Có handler riêng. |

Manual VPS: nhân viên hoàn tất qua `POST /api/admin/fulfillment/complete` → `completeManualDelivery`. Hàm này mã hóa payload vào `Delivery`, không tạo máy. Nếu dòng đơn đã có `Delivery`, lần gọi sau chỉ đóng job, không giao lần hai.

Inbox admin lọc job `MANUAL` và `WAITING_HUMAN` — `web/src/app/admin/inbox/inbox-workspace.tsx`.

## Queue

- Job fulfillment: `jobId = fulfill_order_${orderId}`, `attempts: 5`, backoff exponential — `web/src/server/queue/index.ts`.
- Retry 5 lần phù hợp với lỗi tạm thời của fulfillment hiện tại.
- **Không phù hợp** với lệnh `POST /order/cart/.../checkout` của OVHcloud. Timeout sau khi OVHcloud đã tạo đơn có thể dẫn tới đặt máy lần hai nếu worker chạy lại nguyên lệnh.

## Luồng C — Cloud mục tiêu, chưa triển khai

```
PAID
  → fulfillment hiện tại vẫn chạy
  → nếu dòng đơn là Cloud pilot: tạo Cloud intent duy nhất
  → queue Cloud riêng, không dùng retry mù
  → adapter OVHcloud
  → xác minh máy sẵn sàng
  → lưu CloudResource
  → mới tạo Delivery cho khách
```

Điểm gắn đề xuất, chưa code:

1. Không sửa webhook SePay.
2. Không sửa `markPaymentSucceeded` ngoài việc, ở batch sau, phát hiện dòng đơn Cloud.
3. Giữ `MANUAL` cho VPS cho đến khi pilot admin-triggered đạt gate. Phase 2 ghi nhận máy trên Inbox, lưu `Delivery.payloadEnc`, không gọi API đặt máy.
4. `FulfillmentJob` hiện tại vẫn là hàng chờ vận hành. CloudOps lưu trạng thái cấp phát riêng, rồi mới gọi đường giao hàng hiện có.

## Ràng buộc checkout

`createCheckoutOrder` nhận `quantity`, mặc định 1, và kiểm tra `quantityRuleViolation` — `web/src/server/checkout.ts`. Quy tắc số lượng hiện chỉ khai báo cho SKU EDR. SKU khác dùng mặc định 1–5 — `web/src/lib/variant-quantity-rules.ts`.

Pilot VPS phải quyết định: một đơn một máy, hoặc một dòng đơn nhiều máy. Chưa chốt thì không bật tự động.

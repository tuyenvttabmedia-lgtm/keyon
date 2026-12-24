# Phase 2 — Audit luồng giao thủ công

Verdict: `PASS_WITH_LIMITATIONS`

Code giao thủ công đã có. Luồng local đã đi hết: đơn chưa thanh toán bị hủy, đơn đã thanh toán vào `WAITING_HUMAN`, nhân viên ghi nhận một máy, giao lần hai không tạo delivery thứ hai, đơn chuyển `COMPLETED`.

Gate roadmap chưa đóng. Chưa có đơn thật đặt máy trên OVHcloud. Owner yêu cầu audit luồng trước, không đặt máy trong lượt này.

## Đã kiểm tra

- Payload VPS: thiếu mật khẩu, IPv4 sai, hệ điều hành lệch đơn, thiếu xác nhận một máy đều bị từ chối.
- `displayHint` và audit không chứa mật khẩu.
- `CS` không có quyền fulfillment.
- Webhook SePay và `markPaymentSucceeded` không gọi OVHcloud.
- Fulfillment pilot vẫn `MANUAL`.
- Khách nhận bản định dạng: IPv4, tên máy, hệ điều hành, datacenter, tài khoản, mật khẩu, hạn dùng.

## Lệnh

- `npx tsx scripts/cloudops-phase2-exit.ts` — PASS 9
- `npx tsx scripts/cloudops-pilot-exit.ts` — PASS 4
- `npx tsc --noEmit` — PASS
- `npx tsx --env-file=.env.local --env-file=.env scripts/cloudops-phase2-flow-audit.ts` — PASS trên database local
- Production sau deploy `27e55e6`: health healthy; `POST /api/admin/fulfillment/complete` không session trả 401; đơn `KO000040` tạo `PENDING_PAYMENT` rồi hủy thành `CANCELLED`, chưa có fulfillment job. Chưa có đơn pilot đã thanh toán.

## Giới hạn

- Không gọi API đặt máy OVHcloud.
- Không đánh dấu đơn production là đã thanh toán. Hủy thử trên production chỉ áp dụng đơn chưa thanh toán.
- Phí Backup Standard vẫn chưa đối chiếu trên một lần checkout OVHcloud.
- Phương thức thanh toán OVHcloud không được kiểm tra lại trong lượt này, theo yêu cầu Owner.
- Bảng `CloudService` / `CloudResource` thuộc Phase 3.

## Không đổi

Order status, SePay, License Pool, giá bán pilot.

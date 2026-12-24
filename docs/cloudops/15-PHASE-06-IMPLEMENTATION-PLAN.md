# 15 — Phase 6, tự cấp phát sau thanh toán

## Quyết định lượt này

Owner yêu cầu làm tiếp Phase 6. Đơn VPS pilot đã thanh toán được worker cấp phát. Webhook SePay và `markPaymentSucceeded` không gọi OVHcloud.

Phase 5 đã đạt gate code: bấm lại cùng đơn không checkout lần hai, timeout thành `UNKNOWN`. Khóa API đã có quyền đặt máy. Tài khoản OVHcloud vẫn chưa có phương thức thanh toán, nên lượt này không checkout thật trên production.

## Làm

- Worker quét đơn pilot `PAID` / `FULFILLING` đang `WAITING_HUMAN`.
- Chỉ SKU `KYN-CS-VPS2-1M`, `KYN-CS-VPS2-6M`, `KYN-CS-VPS2-1Y`, số lượng 1.
- Một dòng đơn một `CloudProvisionAttempt`. Lần quét sau không checkout lại.
- Thiếu phương thức thanh toán hoặc lỗi trước checkout: ghi `FAILED`, giữ đơn và việc giao. Worker thử lại sau khi lần lỗi đã qua 60 giây và chưa bắt đầu checkout.
- Timeout sau checkout: `UNKNOWN`, chỉ đối soát.
- Admin vẫn bấm cấp phát lại trên CloudOps và Inbox.
- Mật khẩu máy vẫn ghi trên Inbox trước khi giao khách.

## Không làm

- Không gọi OVHcloud trong webhook SePay.
- Không dùng retry 5 lần của queue fulfillment cho lệnh checkout.
- Không tự giao mật khẩu khi API đặt máy không trả mật khẩu.
- Không start, stop, reboot, gia hạn.
- Không mở `vps.keyon.vn`.
- Không đổi giá bán.

## Nghiệm thu

- `npx tsx --env-file=.env.local --env-file=.env scripts/cloudops-phase6-exit.ts` PASS.
- Đơn pilot đã thanh toán checkout một lần.
- Đơn chưa thanh toán và SKU ngoài pilot không bị cấp phát.
- Thiếu phương thức thanh toán thì đơn vẫn còn, việc giao vẫn `WAITING_HUMAN`.
- Webhook, `markPaymentSucceeded` và fulfillment engine không gọi cấp phát.

## Gate

Gate roadmap: vài đơn thật, lỗi provider không làm mất đơn. Lỗi provider giữ đơn đã được kiểm tra bằng exit test. Đơn thật chỉ chạy khi tài khoản OVHcloud có phương thức thanh toán.

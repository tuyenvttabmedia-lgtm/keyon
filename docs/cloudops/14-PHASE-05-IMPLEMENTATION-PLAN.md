# 14 — Phase 5, admin cấp phát từ đơn đã thanh toán

## Quyết định lượt này

Owner yêu cầu làm tiếp Phase 5. Admin bấm cấp phát trên đơn VPS pilot đã thanh toán. Hệ thống đặt đúng một máy. Bấm lại cùng đơn không tạo máy thứ hai. Timeout chuyển `UNKNOWN` và không checkout lại.

Lượt code không tự bấm cấp phát trên production và không checkout thật.

## Điều kiện tài khoản lúc bắt đầu

Đọc lại ngày 2026-12-24, không ghi secret:

- Consumer key đang `validated`, quyền: `GET /me`, `GET /me/*`, `GET /order/catalog/*`, `GET /vps`, `GET /vps/*`.
- Quyền này chưa đặt được máy. `POST /order/cart` và `POST /order/cart/{cartId}/checkout` chưa được cấp.
- `GET /me/payment/method` trả 0 phương thức.

Khi admin bấm cấp phát mà thiếu quyền hoặc thiếu phương thức thanh toán, KEYON dừng trước checkout và ghi lỗi trên lần cấp phát. Không tạo máy.

## Làm

- Thêm `CloudProvisionAttempt` và `CloudCostRecord`.
- Một `orderItemId` chỉ có một lần cấp phát.
- Chỉ SKU pilot, số lượng 1, đơn đã thanh toán.
- `CS` không cấp phát. Webhook SePay không gọi OVHcloud.
- Trước checkout: kiểm tra phương thức thanh toán, tạo giỏ, gán giỏ, thêm đúng plan, thời hạn, Mumbai và hệ điều hành của đơn.
- Ghi chi phí OVHcloud từ checkout.
- Sau checkout: đọc đơn để lấy tên máy, chờ IP, lưu `CloudService` và `CloudResource`.
- Mật khẩu máy không trả về từ API đặt hàng. Nhân viên vẫn ghi tài khoản và mật khẩu trên Inbox để giao khách.
- Timeout hoặc mất response sau khi đã bắt đầu checkout: `UNKNOWN`. Lần bấm sau chỉ đối soát, không checkout lại.
- Worker chỉ đối soát lần `WAITING_MACHINE` và `UNKNOWN`. Worker không checkout.

## Không làm

- Không tự cấp phát sau thanh toán. Đó là Phase 6.
- Không start, stop, reboot, gia hạn.
- Không mở `vps.keyon.vn`.
- Không đổi giá bán.
- Không đưa secret vào repo, log, hay response.

## Nghiệm thu

- `npx tsx --env-file=.env.local --env-file=.env scripts/cloudops-phase5-exit.ts` PASS.
- Hai lần cấp phát cùng một dòng đơn chỉ gọi checkout một lần.
- Timeout checkout thành `UNKNOWN`, lần sau không checkout lại.
- Thiếu phương thức thanh toán thì không checkout.
- `CS` không có quyền cấp phát.

## Gate

Gate roadmap: bấm lại cùng đơn không tạo máy thứ hai, timeout thành `UNKNOWN`. Đối chiếu máy thật chỉ chạy khi khóa API có quyền đặt hàng và tài khoản có phương thức thanh toán.

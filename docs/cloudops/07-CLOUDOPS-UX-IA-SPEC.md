# 07 — UX và IA

Chưa thiết kế màn hình chi tiết. Đây là khung để Batch sau không đi lệch.

## Giữ trên keyon.vn

- Sản phẩm: `/products/cloud-server` và các slug Cloud hiện có.
- Checkout và SePay: không chuyển subdomain.
- `/account`, `/account/orders`, `/account/assets`.

Giai đoạn đầu, khách xem IP, cấu hình cơ bản và hạn dùng ở `/account/assets`. Chưa bắt buộc portal.

## Admin

- Giữ `keyon.vn/admin`.
- Phase 2 giao VPS pilot trên Inbox hiện có. Phase 3 mở `keyon.vn/admin/cloudops` để xem máy đã giao. Danh sách trống hiện “Chưa có máy VPS đã giao.”
- Phase 4 hiện trạng thái máy, lần đồng bộ và nút đồng bộ chỉ đọc. `CS` xem danh sách, không bấm đồng bộ.
- Phase 5 thêm nút cấp phát trên đơn đã thanh toán. `CS` không cấp phát. Sau khi máy có IP, nhân viên vẫn ghi tài khoản và mật khẩu để giao khách.
- Việc cần có khi mở admin CloudOps: đơn Cloud chờ xử lý, máy đã giao, cấp phát hoặc ghi nhận giao tay, lỗi, giá vốn, giá bán, hạn dùng.
- Quyền: tối thiểu `ADMIN` và `FULFILLMENT`. `CS` xem đơn, không cấp phát, cho đến khi Owner chốt khác.
- Giao diện theo admin hiện tại: bảng, trạng thái, hành động. Không biểu đồ trang trí.

## Portal vps.keyon.vn

Chỉ sau khi lưu tài nguyên và cấp phát đã ổn.

- `noindex` và header `X-Robots-Tag`. `robots.txt` không phải bảo mật.
- Đăng nhập bằng tài khoản KEYON qua session exchange. Không giả định cookie `keyon.vn` tự có mặt trên subdomain.
- Cookie portal: `Secure`, `HttpOnly`, `SameSite` phù hợp, không `Domain=.keyon.vn` nếu không cần.
- API kiểm tra ownership phía server.
- Thao tác đầu: xem trạng thái, start, stop, reboot. Reinstall chỉ khi có bước xác nhận, vì xóa dữ liệu.
- Không hiện giá vốn, token, hay tên nội bộ nhà cung cấp nếu trang bán đã chọn không nêu.

## Copy

Chữ khách thấy dùng giọng sản phẩm đang bán. Không ghi “demo”, “mock”, “sắp ra mắt” trên trang khách.

# Audit kế hoạch CloudOps

Ngày đối chiếu: 2026-12-25. Production đang ở commit `6215f25`.

Verdict: `PASS_WITH_LIMITATIONS`

Code Phase 0 đến Phase 9 đã có trên production. Exit test Phase 1 đến Phase 9 vừa chạy lại và đều PASS. Tài khoản OVHcloud đọc được subsidiary `WE`, quốc gia `VN`, `GET /vps` trả 0 máy, `GET /me/payment/method` trả 0. Chưa có máy thật, nên các gate vận hành trên máy thật chưa đóng.

Roadmap dừng ở Phase 9. Không có Phase 10.

## Đã làm

| Phase | Code | Gate roadmap |
|---|---|---|
| 0 | Đã đọc tài khoản, 2FA, catalog `WE`, Mumbai | Checklist chưa đủ: phương thức thanh toán vẫn 0, Partner Program chưa có bằng chứng duyệt |
| 1 | Catalog VPS-2, giá 454.000 / 2.583.000 / 4.622.000, quantity 1, chọn hệ điều hành | Trang sản phẩm đang bán đúng ba giá. Có đơn pilot chưa thanh toán và một đơn đã hủy. Chưa gọi API mua |
| 2 | Giao thủ công, payload kiểm tra, mật khẩu nằm trong delivery mã hóa | Chưa có đơn thật đặt máy trên OVHcloud |
| 3 | `CloudService` / `CloudResource`, `/admin/cloudops`, khách xem IP và hạn | Ownership đã kiểm trên local. Production chưa có máy để khách xem |
| 4 | Đồng bộ chỉ đọc, credential mã hóa | Chưa đối chiếu Control Panel vì chưa có máy thử |
| 5 | Admin cấp phát, không checkout lần hai, timeout `UNKNOWN` | Chưa đặt máy thật |
| 6 | Worker cấp phát sau thanh toán, webhook không gọi OVHcloud | Chưa có đơn pilot đã thanh toán |
| 7 | `vps.keyon.vn`, vé đổi phiên, start/stop/reboot theo ownership | Portal public chuyển khách chưa đăng nhập về đăng nhập KEYON. Chưa start/stop/reboot trên máy thật |
| 8 | Gia hạn sau khi khách trả KEYON, nhắc hạn, quá hạn thì dừng máy | Chưa có chu kỳ gia hạn và chu kỳ quá hạn trên máy thật |
| 9 | Console, ảnh chụp, sao lưu trên portal. Dedicated và Public Cloud chỉ audit | Chưa mở console, ảnh chụp hay sao lưu trên máy thật |

Production hiện có 0 `CloudService`, 0 lần cấp phát, 0 lần gia hạn. Đơn pilot đã thanh toán: 0. Đơn pilot còn lại: `KO000039` đang `PENDING_PAYMENT`, `KO000040` đã `CANCELLED`.

Giá vốn trên production vẫn là số chốt lần đầu: 274.575 / 1.565.483 / 2.800.665. Fulfillment ba SKU pilot vẫn `MANUAL`.

## Chưa làm

- Thêm phương thức thanh toán OVHcloud. Đây là điều kiện để đặt máy thật.
- Partner Program: chưa có bằng chứng đã duyệt.
- Một máy pilot thật đi hết luồng đặt máy, giao, đồng bộ, bật tắt, gia hạn, quá hạn, console, ảnh chụp và sao lưu.
- Đối chiếu phí Backup Standard trên một lần checkout OVHcloud. Giá bán pilot chưa cộng khoản này.
- Cập nhật giá vốn theo tỷ giá ngày. Kế hoạch cho phép giá vốn thống kê đổi theo tỷ giá ngày, giá bán giữ nguyên. Hiện chưa có việc tự cập nhật giá vốn.
- Reinstall. Spec portal chỉ cho làm khi có bước xác nhận. Các phase sau đã hoãn việc này.
- VPS Windows, Dedicated Server và Public Cloud chưa vào cấp phát CloudOps. `vps-windows` và `dedicated-server` vẫn đang bán trên catalog cũ, mỗi trang 16 variant active.
- Giao diện quản trị không nằm trên `vps.keyon.vn`. Theo kế hoạch, admin ở `keyon.vn/admin/cloudops`.

## Lệnh

- Exit local Phase 1 đến Phase 9, ngày 2026-12-25: PASS
- `https://keyon.vn/products/cloud-server`: 200, có VPS-2, Mumbai, Ubuntu 24.04 và ba giá pilot
- `https://vps.keyon.vn/`: 307 về đăng nhập KEYON, `noindex`
- `https://keyon.vn/admin/cloudops`: 307 về đăng nhập
- Production DB và OVH chỉ đọc: 0 máy, 0 phương thức thanh toán

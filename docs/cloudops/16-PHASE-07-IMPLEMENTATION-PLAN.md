# 16 — Phase 7, portal `vps.keyon.vn`

## Quyết định lượt này

Owner yêu cầu làm tiếp Phase 7. Phase 6 đã xong phần code. Đơn máy thật vẫn chờ phương thức thanh toán OVHcloud.

Portal dùng tài khoản KEYON qua vé đổi phiên một lần. Cookie `keyon_session` của `keyon.vn` không xác thực portal. Cookie portal là `keyon_vps_session`, `HttpOnly`, `Secure`, `SameSite=Lax`, không gắn `Domain=.keyon.vn`.

## Làm

- `https://keyon.vn/portal/vps` tạo vé 60 giây, dùng một lần, rồi chuyển sang portal.
- Portal xem danh sách máy và chi tiết: IP, hệ điều hành, trạng thái, hạn dùng.
- Start, stop, reboot chỉ sau khi server kiểm tra máy thuộc khách đang đăng nhập.
- Trang portal `noindex` và `X-Robots-Tag`.
- Không hiện giá vốn, khóa API, hay mật khẩu máy.

## Không làm

- Không chia sẻ cookie `*.keyon.vn`.
- Không reinstall.
- Không console, snapshot, backup.
- Không gia hạn.

## Nghiệm thu

- `npx tsx --env-file=.env.local --env-file=.env scripts/cloudops-phase7-exit.ts` PASS.
- Khách B không reboot được máy khách A, và lệnh đó không gọi OVHcloud.
- Vé đổi phiên dùng lần hai bị từ chối.
- Token phiên `keyon.vn` không qua được audience portal.

## Gate

Session exchange xong. Start/stop/reboot kiểm tra ownership. Đối chiếu thao tác trên máy thật chỉ chạy khi tài khoản CloudOps đã có máy.

# 05 — Roadmap triển khai

Giữ thứ tự phase của master plan. Mỗi phase có gate. Không nhảy cóc.

| Phase | Nội dung | Gate để sang phase sau |
|---|---|---|
| 0 | Xác minh tài khoản CloudOps, billing, 2FA, quyền API đọc, subsidiary, điều khoản | Checklist Owner đủ. Chưa mua máy bằng code. |
| 1 | Catalog và giá bán trên `keyon.vn` cho đúng một plan pilot | Trang sản phẩm và checkout tạo đơn. Chưa gọi API mua. |
| 2 | Giao thủ công: khách trả KEYON, nhân viên đặt máy trên OVHcloud, ghi nhận và giao | Một đơn thật đi hết luồng, và một lần hủy thử. Owner cho phép viết code và audit luồng trước khi kiểm tra lại phương thức thanh toán. |
| 3 | Lưu CloudService / CloudResource, admin xem, khách xem IP và hạn ở `/account/assets` | Khách A không thấy máy khách B. |
| 4 | API chỉ đọc, đồng bộ trạng thái | Trạng thái KEYON khớp Control Panel trên máy thử. |
| 5 | Admin bấm cấp phát từ đơn đã thanh toán | Bấm lại cùng đơn không tạo máy thứ hai. Timeout chuyển `UNKNOWN`, không retry mù. |
| 6 | Tự động sau thanh toán, chỉ SKU pilot | Vài đơn thật. Lỗi provider không làm mất đơn. |
| 7 | `vps.keyon.vn` | Session exchange xong. Start/stop/reboot kiểm tra ownership. |
| 8 | Gia hạn, hết hạn, đối soát | Một chu kỳ gia hạn và một chu kỳ quá hạn. |
| 9 | Console, snapshot, backup, Dedicated, Public Cloud | Chỉ sau pilot VPS ổn. |

## Pilot

- Một sản phẩm: VPS Linux (`cloud-server`).
- Một plan: `vps-2027-model2`, tên bán `VPS Linux VPS-2`. Ba thời hạn 1 tháng, 6 tháng, 12 tháng của cùng plan đó.
- Một datacenter: Mumbai (`YNM`). Lần đọc tồn kho Linux ngày 2026-12-24 chỉ Mumbai còn hàng cho plan này. Singapore hết hàng. VPS-1 hết hàng mọi datacenter.
- Số lượng 1. Khách chọn hệ điều hành Linux/BSD.
- Giá bán cố định theo bảng trong master plan.
- Một tài khoản CloudOps, subsidiary `WE`.
- VPS Windows, Dedicated Server, Public Cloud: audit xong ở Batch 00, chưa provisioning.

## Phụ thuộc

- Phase 1 phụ thuộc giá vốn thật từ Phase 0.
- Phase 3: Owner yêu cầu làm tiếp, gồm migration bảng CloudOps lớp ngoài.
- Phase 4 không đọc lại catalog gói VPS. Catalog pilot đã chốt ở Phase 1.
- Phase 5 phụ thuộc Phase 4 và credential đã mã hóa.
- Phase 6 phụ thuộc Phase 5 đạt gate trên đúng SKU.
- Phase 7 không bắt buộc trước Phase 6.

## Việc không làm trong roadmap gần

Không tạo menu admin trống. Không dashboard biểu đồ khi chưa có dữ liệu. Không multi-provider thật. Không đổi SePay.

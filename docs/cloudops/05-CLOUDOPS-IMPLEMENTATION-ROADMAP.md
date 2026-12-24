# 05 — Roadmap triển khai

Giữ thứ tự phase của master plan. Mỗi phase có gate. Không nhảy cóc.

| Phase | Nội dung | Gate để sang phase sau |
|---|---|---|
| 0 | Xác minh tài khoản CloudOps, billing, 2FA, quyền API đọc, subsidiary, điều khoản | Checklist Owner đủ. Chưa mua máy bằng code. |
| 1 | Catalog và giá bán trên `keyon.vn` cho đúng một plan pilot | Trang sản phẩm và checkout tạo đơn. Chưa gọi API mua. |
| 2 | Giao thủ công: khách trả KEYON, nhân viên đặt máy trên OVHcloud, ghi nhận và giao | Một đơn thật đi hết luồng, và một lần hủy thử. |
| 3 | Lưu CloudService / CloudResource, admin xem, khách xem IP và hạn ở `/account/assets` | Khách A không thấy máy khách B. |
| 4 | API chỉ đọc, đồng bộ trạng thái | Trạng thái KEYON khớp Control Panel trên máy thử. |
| 5 | Admin bấm cấp phát từ đơn đã thanh toán | Bấm lại cùng đơn không tạo máy thứ hai. Timeout chuyển `UNKNOWN`, không retry mù. |
| 6 | Tự động sau thanh toán, chỉ SKU pilot | Vài đơn thật. Lỗi provider không làm mất đơn. |
| 7 | `vps.keyon.vn` | Session exchange xong. Start/stop/reboot kiểm tra ownership. |
| 8 | Gia hạn, hết hạn, đối soát | Một chu kỳ gia hạn và một chu kỳ quá hạn. |
| 9 | Console, snapshot, backup, Dedicated, Public Cloud | Chỉ sau pilot VPS ổn. |

## Pilot

- Một sản phẩm: VPS Linux (`cloud-server`), trừ khi Owner chọn plan khác.
- Một variant, một region, một tài khoản CloudOps.
- VPS Windows, Dedicated Server, Public Cloud: audit xong ở Batch 00, chưa provisioning.

## Phụ thuộc

- Phase 1 phụ thuộc giá vốn thật từ Phase 0.
- Phase 3 phụ thuộc Owner duyệt migration. Architecture freeze không cấm bảng mới ở lớp ngoài, nhưng Batch 00 chưa được tạo bảng.
- Phase 5 phụ thuộc Phase 4 và credential đã mã hóa.
- Phase 6 phụ thuộc Phase 5 đạt gate trên đúng SKU.
- Phase 7 không bắt buộc trước Phase 6.

## Việc không làm trong roadmap gần

Không tạo menu admin trống. Không dashboard biểu đồ khi chưa có dữ liệu. Không multi-provider thật. Không đổi SePay.

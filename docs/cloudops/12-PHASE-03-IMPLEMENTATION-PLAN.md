# 12 — Phase 3, lưu máy và xem đúng chủ

## Quyết định lượt này

Owner yêu cầu làm hết Phase 3 rồi mới test thanh toán. Migration lớp ngoài được làm trong phase này.

## Làm

- Thêm `CloudProviderAccount`, `CloudPlanMapping`, `CloudService`, `CloudResource`.
- Không thêm cột IP hay tên máy vào `Order`.
- Khi giao VPS pilot, lưu một `CloudService` cho dòng đơn và một `CloudResource`.
- Mật khẩu máy vẫn chỉ nằm trong `Delivery.payloadEnc`.
- Admin xem máy tại `/admin/cloudops`.
- Khách xem IP và hạn dùng tại `/account/assets`.
- Khách A không đọc được máy của khách B.

## Không làm

- Không gọi API OVHcloud.
- Không lưu credential.
- Không bật start, stop, reboot.
- Không mở `vps.keyon.vn`.
- Không đổi giá bán.

## Nghiệm thu

- `npx tsx scripts/cloudops-phase3-exit.ts` PASS.
- Một dòng đơn chỉ có một `CloudService`.
- Bản ghi CloudOps không chứa mật khẩu.
- Khách B không đọc được service của khách A.

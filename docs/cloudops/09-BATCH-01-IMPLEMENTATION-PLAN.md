# 09 — Batch 01, Phase 0 đọc và chốt đầu vào

Batch 01 đã làm ở mức đọc. Không mua máy. Không migration.

## Đã xác minh

1. Tài khoản CloudOps: quốc gia `VN`, subsidiary `WE`, tiền `USD`, trạng thái hoàn tất.
2. Khóa API chỉ đọc hoạt động. Quyền: `GET /me`, `GET /me/*`, `GET /order/catalog/*`, `GET /vps`, `GET /vps/*`. `GET /vps` trả 0 máy.
3. 2FA: 1 ứng dụng xác thực.
4. Phương thức thanh toán OVHcloud: 0.
5. Catalog `WE`: VPS-2 2027, `vps-2027-model2`, tháng 10 USD, thuế 0. Linux còn hàng tại Mumbai.
6. Production `cloud-server` trước Phase 1: 16 variant, `MANUAL` / `ACCOUNT`, giá vốn 0.

## Chốt cho Phase 1

- Một plan pilot: VPS-2.
- Một datacenter: Mumbai.
- Quantity 1.
- Khách chọn hệ điều hành.
- Giá bán cố định theo master plan.
- Checkout KEYON tạo đơn. Chưa gọi API mua.

## Không làm trong Batch 01

- Không sửa schema.
- Không thêm `/admin/cloudops`.
- Không bật provisioning.
- Không đưa secret vào repo.

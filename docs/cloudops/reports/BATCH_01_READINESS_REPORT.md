# Batch 01 — Báo cáo sẵn sàng

**Verdict: PASS_WITH_LIMITATIONS**

Phase 0 đã đọc tài khoản CloudOps và database production. Không tạo máy. Không checkout OVHcloud.

## Đã xác minh

- API Canada, subsidiary `WE`, quốc gia `VN`, tiền `USD`.
- Khóa chỉ đọc hợp lệ. `GET /vps` trả 0 máy.
- 2FA: 1 ứng dụng xác thực.
- Catalog `WE` thuế 0%. VPS-2 tháng 10 USD.
- Linux VPS-2 còn hàng tại Mumbai. Singapore hết hàng. VPS-1 hết hàng.
- Production VPS Linux: 16 variant thủ công, giá vốn 0.

## Giới hạn

- Phương thức thanh toán OVHcloud vẫn 0. Chặn Phase 2 đặt máy, không chặn Phase 1 bán và thu tiền KEYON.
- Partner Program vẫn chờ.
- Phí backup trên catalog chưa được đối chiếu bằng checkout OVHcloud. Giá Phase 1 chưa cộng khoản này.

## Phase 1

Được làm catalog pilot và checkout KEYON theo `docs/cloudops/10-PHASE-01-IMPLEMENTATION-PLAN.md`.

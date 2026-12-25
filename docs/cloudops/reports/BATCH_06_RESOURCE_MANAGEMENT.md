# Batch 06 — Reinstall & Resource Management Completion

Ngày: 2026-12-25. Chỉ local. Không deploy production. Không migrate production. Không bật cấp phát live hoặc tự động. `CLOUDOPS_REINSTALL` vẫn tắt. Không tạo VPS thật. Không gọi OVHcloud API có phí. Giá bán không đổi.

Baseline: `d830452`.

## Đã hoàn thành

- Trang tài nguyên admin hiện mã máy, IPv4, IPv6 nếu nhà cung cấp trả, hostname, OS nhà cung cấp và OS KEYON tách nhau, region, gói, CPU/RAM/ổ cứng, trạng thái máy, trạng thái dịch vụ, ngày tạo, hạn KEYON, hạn nhà cung cấp, lần đồng bộ, ghi chú lệch, chủ sở hữu và lịch sử thao tác.
- Đồng bộ không ghi hạn nhà cung cấp đè hạn KEYON và không ghi OS nhà cung cấp đè OS KEYON. Máy mất được đánh dấu `MISSING`, không xóa tài nguyên hay lịch sử.
- Admin đếm dịch vụ chưa gắn máy, máy mất, máy chưa đồng bộ gần đây và mã máy trùng.
- Start, stop, reboot kiểm tra quyền sở hữu, hạn dịch vụ, trạng thái máy trước lệnh, khóa thao tác trên cùng máy, timeout `UNKNOWN`, đối soát trước khi gửi lại, và chỉ báo xong khi trạng thái đã khớp.
- Console chỉ mở khi máy `running`, URL chỉ nhận HTTPS miền OVHcloud, không lưu URL vào operation.
- Snapshot tạo, xóa và khôi phục cần xác nhận. Tạo và xóa chỉ báo xong sau khi đọc lại ảnh chụp. Xóa ảnh chụp không xóa lịch sử thao tác.
- Sao lưu hiện trạng thái, điểm khôi phục, thời gian giữ nếu nhà cung cấp trả, và không hiện giá khi chưa có số liệu xác minh.
- Khôi phục ảnh chụp và sao lưu cần xác nhận, khóa các thao tác khác trên cùng máy, để operation `RUNNING` đến khi đối soát, và không gửi lại khi timeout.
- Cài lại máy kiểm tra quyền sở hữu, cờ mặc định tắt, không gọi API cài lại. Kể cả khi cờ bật, lệnh vẫn bị từ chối vì chưa nghiệm thu trên máy thật.
- Admin lọc thao tác theo loại và trạng thái, xem người thực hiện, lỗi, mã nhà cung cấp, xung đột thao tác, và đối soát `UNKNOWN` hoặc `RUNNING` mà không gửi lại lệnh.

## BLOCKED_EXTERNAL

- Điều khiển máy, console, snapshot, sao lưu và khôi phục trên OVHcloud live: chưa có máy pilot thật và chưa được phép gọi API có thể phát sinh phí.
- Cài lại máy: API OVHcloud có đường dẫn reinstall, nhưng adapter hiện tại không mở đường dẫn đó và chưa nghiệm thu trên máy thật. Không bật cờ.
- Console live: chưa cấp session trên máy thật. Local chỉ kiểm URL allowlist trên mock.
- Phí Backup Standard vẫn chưa có nguồn xác minh, nên portal không hiện giá.

## Kiểm tra tập trung

`npx tsx --env-file=.env.local --env-file=.env scripts/cloudops-batch6-exit.ts` — PASS mock local

- Power operation
- Concurrent operation lock
- Snapshot creation/deletion
- Backup restore safety và timeout không retry
- Reinstall flag OFF
- Ownership
- UNKNOWN reconciliation
- Resource sync
- Secret exposure

`npx tsc --noEmit` — PASS

Không chạy lại full regression Batch 01–05. Production chưa deploy, chưa migrate.

# Batch 07 — Product Family Expansion

Ngày: 2026-12-25. Chỉ local. Không deploy production. Không migrate production. Không bật cấp phát live hoặc tự động. Reinstall vẫn tắt. Không tạo VPS, Dedicated Server hoặc Public Cloud thật. Không gọi OVHcloud API có phí. Giá bán VPS không đổi.

Baseline: `98e2fab`.

## Model và migration

Migration local: `20261225140000_cloudops_product_families`.

- `CloudService.family`: `VPS`, `DEDICATED`, `PUBLIC_CLOUD`. Dịch vụ VPS cũ giữ `VPS`.
- `CloudResource.kind`, `parentResourceId`, `providerProjectId`. Một dịch vụ có nhiều tài nguyên.
- `CloudDedicatedSpec`: thông số phần cứng chỉ lưu khi có dữ liệu, không điền số giả.
- `CloudUsageRecord`: lịch sử usage, khóa `dedupeKey`, không ghi đè dòng cũ.
- `CloudPlanMapping` và `CloudCatalogPlan` có family. Mapping có thể bật hoặc tắt.

## Capability

| Family | Capability | Trạng thái |
|---|---|---|
| VPS | Provision, renewal, power, snapshot, backup, console | IMPLEMENTED trên code hiện tại. Live vẫn tắt. |
| Dedicated | Kiểm tra tồn kho, đặt máy | BLOCKED_EXTERNAL |
| Dedicated | Cài đặt, mạng, gia hạn riêng | NOT_SUPPORTED |
| Public Cloud | Tạo project | BLOCKED_EXTERNAL |
| Public Cloud | Instance, volume, network, IP | NOT_SUPPORTED |
| Public Cloud | Import usage live | BLOCKED_EXTERNAL |

Domain model, mapping, ownership, portal theo family và usage dedupe là IMPLEMENTED. Không có MOCK_ONLY được dùng để tuyên bố hỗ trợ live.

## An toàn

- Power, recovery, reinstall, renewal và provisioner VPS từ chối dịch vụ không phải VPS.
- Sync VPS chỉ đọc tài nguyên `kind = VPS`.
- Hết hạn và nhắc gia hạn VPS không áp dụng cho Dedicated hoặc Public Cloud.
- Usage mock không được import. KEYON không thu tiền usage.
- Portal và admin chỉ hiện dữ liệu đã ghi. Không có dashboard giả.

## Kiểm tra tập trung

`scripts/cloudops-batch7-exit.ts` — PASS local

- Domain model relationships
- Migration local
- Product family mapping
- Provider capability mapping
- Public Cloud multi-resource relationship
- Usage deduplication
- Ownership
- VPS workflow isolation

`npx tsc --noEmit` — PASS

Không chạy full Phase 1–9. Production chưa deploy, chưa migrate.

## Chưa xác minh live

- Dedicated Server API trên tài khoản OVHcloud KEYON.
- Public Cloud project, instance và usage live.
- Giá Dedicated, setup fee và usage cost khi chưa có nguồn xác minh.

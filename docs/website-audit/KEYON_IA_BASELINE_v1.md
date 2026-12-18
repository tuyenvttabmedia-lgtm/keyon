# KEYON Information Architecture — Owner Direction & IA Baseline v1.0

**Website:** https://keyon.vn  
**Phạm vi:** Navigation, Product Catalog, Categories, Solutions, Business, Services, Knowledge, SEO và Customer Journey  
**Trạng thái:** Owner Direction Confirmed – Baseline for Implementation Planning  
**Ngày chốt:** 2026-12-18  
**Nguyên tắc:** Simplify Navigation – Clear Classification – Product Discoverability  

**Nguồn:** Owner Direction (confirmed).  
**Bối cảnh audit:** `KEYON_AUDIT_EXECUTIVE_SUMMARY.md` và các báo cáo cùng thư mục.  
**Triển khai:** Chưa bắt đầu — chỉ lập baseline cho planning; mọi thay đổi code/URL phải theo Phase A→F và Exit Criteria bên dưới.

---

## 1. Mục tiêu kiến trúc website

KEYON hướng tới một website thương mại điện tử và dịch vụ công nghệ có cấu trúc đơn giản, chuyên nghiệp, dễ mở rộng.

Các nguyên tắc bắt buộc:

1. Ít tầng điều hướng, ưu tiên tối đa 2 cấp menu.
2. Hạn chế số lượng danh mục, chỉ giữ danh mục có ý nghĩa thương mại rõ ràng.
3. Phân loại sản phẩm theo bản chất và công dụng thực tế.
4. Không trùng lặp vai trò giữa Sản phẩm, Giải pháp, Doanh nghiệp và Dịch vụ.
5. Không tạo landing page riêng cho từng SKU nếu có thể sử dụng Product Detail Page (PDP).
6. Không quảng bá sản phẩm hoặc năng lực cung cấp khi catalog chưa có sản phẩm/dịch vụ tương ứng.
7. Mọi trang phải có vai trò rõ ràng trong hành trình tìm hiểu, lựa chọn, mua hàng hoặc yêu cầu tư vấn.

---

## 2. Cấu trúc điều hướng chính

Giữ **6 nhóm điều hướng cấp cao**, không bổ sung thêm menu cấp một.

### 2.1. Sản phẩm

**Mục đích:** Khách hàng tìm kiếm, lọc, xem thông tin và mua sản phẩm.

**Các nhóm (mega con):**

| Label (baseline) | Canonical URL |
|------------------|---------------|
| Windows & Hệ điều hành | `/categories/windows` |
| Microsoft 365 & Office | `/categories/office` |
| Bảo mật máy tính | `/categories/security` |
| Backup & Storage | `/categories/backup` |
| Adobe Creative | `/categories/adobe` |
| Autodesk | `/categories/autodesk` |
| VPS & Máy chủ | `/categories/cloud` |

**Quy tắc:**

- Tất cả sản phẩm có thể tìm thấy tại `/products`.
- Danh mục chỉ là cách tổ chức và lọc catalog.
- Không tạo danh mục mới khi chưa có sản phẩm phù hợp.
- Không tạo danh mục EDR/XDR hoặc eSIM khi chưa có catalog thực tế.
- Thương hiệu không nằm trong menu chính; truy cập qua bộ lọc hoặc `/brands`.

### 2.2. Giải pháp

**Mục đích:** Giúp khách hàng xác định sản phẩm/dịch vụ phù hợp với nhu cầu hoặc vấn đề cần giải quyết.

| Label (baseline) | Canonical URL |
|------------------|---------------|
| Microsoft & Năng suất làm việc | `/solutions/microsoft-365-office` |
| Cloud & Hạ tầng doanh nghiệp | `/solutions/cloud` |
| Bảo mật doanh nghiệp | `/solutions/security` |
| Sao lưu & Khôi phục dữ liệu | `/solutions/backup` |
| Quản lý bản quyền phần mềm | `/solutions/license-management` |

**Ghi chú so với audit:** `/solutions/by-need` **không** nằm trong mega baseline (có thể giữ URL; demote khỏi nav khi triển khai Phase B).

**Quy tắc:**

- Giải pháp không phải danh mục sản phẩm thứ hai.
- Không sao chép cấu trúc danh mục Sản phẩm.
- Nội dung mô tả vấn đề, phương án, đối tượng và hướng triển khai.
- Liên kết đến sản phẩm hoặc dịch vụ thực sự liên quan.
- Giải pháp chưa đủ catalog → CTA tư vấn; không thể hiện như sẵn sàng mua.

### 2.3. Doanh nghiệp

**Mục đích:** Khách hàng doanh nghiệp mua bản quyền, số lượng lớn, subscription, tư vấn.

| Label (baseline) | Canonical URL |
|------------------|---------------|
| Mua bản quyền số lượng lớn | `/business/volume-licensing` |
| Subscription & Gia hạn | `/business/subscriptions` |
| Hợp đồng & Đơn hàng | `/business/contracts` |
| Tư vấn bản quyền | `/business/licensing-consulting` |
| Hỗ trợ bàn giao license | `/business/implementation` |
| Yêu cầu báo giá | `/contact/quote` |

**Quy tắc:** Không thành catalog riêng; không trùng Dịch vụ; tập trung quy trình mua, thương mại, hợp đồng, hỗ trợ B2B.

### 2.4. Dịch vụ

**Mục đích:** Triển khai, cấu hình, di chuyển, quản trị và hỗ trợ kỹ thuật.

| Label (baseline) | Canonical URL |
|------------------|---------------|
| Triển khai Microsoft 365 & Email | `/services/microsoft-365-email-deployment` |
| Di chuyển Email & Dữ liệu | `/services/email-data-migration` |
| Triển khai VPS & Máy chủ | `/services/cloud-server` |
| Backup & Disaster Recovery | `/services/backup-disaster-recovery` |
| Triển khai bảo mật | `/services/security-deployment` |
| Quản trị Microsoft 365 | `/services/microsoft-365-management` |
| Managed IT / MSP | `/services/managed-it` |

**Quy tắc:** Mô tả phạm vi, đầu ra, quy trình, đối tượng; không thay PDP; không tạo dịch vụ chỉ vì có nhóm sản phẩm tương ứng.

### 2.5. Kiến thức

**Mục đích:** Giáo dục, hỗ trợ tìm kiếm, SEO dài hạn.

| Nhóm | Canonical |
|------|-----------|
| Hướng dẫn | `/kien-thuc/huong-dan` |
| Kiến thức chuyên sâu | `/kien-thuc/chuyen-sau` |
| Tin tức | `/kien-thuc/tin-tuc` |
| Câu hỏi thường gặp | `/faq` |

**Quy tắc:** Cấu trúc/chủ đề rõ; internal link tới sản phẩm/danh mục/giải pháp; không tạo chuyên mục rỗng hoặc nội dung mỏng chỉ để tăng URL.

### 2.6. Hỗ trợ

**Mục đích:** Sử dụng sản phẩm, tra cứu, liên hệ.

| Label (baseline) | Canonical URL |
|------------------|---------------|
| Trung tâm hỗ trợ | `/support` |
| Hướng dẫn sử dụng KEYON | `/how-it-works` |
| Tra cứu đơn hàng | `/account/orders` |
| Hỗ trợ kỹ thuật | `/account/tickets` (hoặc luồng hỗ trợ đã có) |
| Liên hệ | `/contact` |

---

## 3. Vai trò các loại trang

| Loại trang | Vai trò chính | Không được dùng để |
|---|---|---|
| Sản phẩm (PDP) | Giới thiệu và bán một SKU | Giới thiệu giải pháp tổng thể |
| Danh mục | Gom nhóm sản phẩm cùng bản chất | Marketing chung chung |
| Giải pháp | Giải quyết một nhu cầu cụ thể | Sao chép danh mục sản phẩm |
| Doanh nghiệp | Quy trình mua và hỗ trợ thương mại B2B | Thay thế trang dịch vụ |
| Dịch vụ | Triển khai và thực hiện công việc | Thay thế trang bán license |
| Kiến thức | Giáo dục và hỗ trợ SEO | Quảng cáo sản phẩm đơn thuần |

---

## 4. Product Catalog & phân loại

### 4.1. Nguyên tắc

- Một sản phẩm chỉ có một danh mục chính.
- Có thể nhiều thuộc tính lọc (thương hiệu, đối tượng, loại license, thời hạn).
- Không phân loại chỉ dựa trên đối tượng khách hàng.
- Không tạo danh mục mới nếu chỉ vài SKU chưa đủ nhóm có ý nghĩa.
- Không xếp sai danh mục vì marketing.

### 4.2. Thuộc tính sản phẩm đề xuất

- Audience: Personal / Business / Both  
- Product Type  
- Brand  
- License Type  
- Subscription Duration  
- Fulfillment Type  
- Pricing Model  
- Operating System / Platform (nếu có)  
- Availability / Stock Status  

→ Phục vụ filter/hiển thị; **không** bắt buộc tạo thêm URL danh mục.

### 4.3. Mẫu PDP (3 biến thể, một hệ thống)

1. **Consumer Product** — giá, tính năng, điều kiện, mua hàng.  
2. **Business Product** — quyền sử dụng, quy mô, triển khai, hóa đơn, báo giá.  
3. **Subscription & Infrastructure** — chu kỳ, cấu hình, tài nguyên, gia hạn.  

Không xây template riêng từng SKU.

---

## 5. URL và SEO

### 5.1. Bảo toàn URL

- Không đổi URL hàng loạt.
- Không xóa URL có traffic/backlink khi chưa kiểm tra dữ liệu.
- Mọi đổi URL → mapping 301.
- Canonical, sitemap, breadcrumb, internal links nhất quán.

### 5.2. Trường hợp cần xử lý (đã chốt hướng)

| URL / Nhóm | Định hướng Owner |
|---|---|
| `/products` | Giữ catalog tổng |
| `/categories` | Tổng quan danh mục; không cạnh tranh `/products` |
| `/products/cloud-server` | **Tạm giữ URL**; làm rõ tên hiển thị = **VPS Linux** |
| `/services/cloud-server` | Giữ vai trò triển khai VPS & máy chủ (label nav theo §2.4) |
| Brand pages không có sản phẩm | Ẩn khỏi nav và sitemap; kiểm tra SEO trước khi noindex/unpublish |
| `/knowledge` | 301 → `/kien-thuc` |
| `/knowledge/news` | 301 → `/kien-thuc/tin-tuc` |

Không đổi URL nếu chưa kiểm tra Google Search Console và backlink.

---

## 6. Quy tắc tạo trang mới

Chỉ tạo trang mới khi:

1. Có mục đích tìm kiếm hoặc nhu cầu khách hàng riêng.  
2. Có nội dung khác biệt và hữu ích.  
3. Có sản phẩm/dịch vụ/năng lực thực tế.  
4. Có vị trí rõ trong IA.  
5. Không trùng vai trò trang hiện có.  

Không tạo LP riêng từng brand/SKU/biến thể nếu thiếu lý do SEO/thương mại đủ mạnh.

---

## 7. Customer Journey mục tiêu

| Hành trình | Luồng |
|---|---|
| Mua sản phẩm | Trang chủ → Sản phẩm → Danh mục / Bộ lọc → PDP → Mua hàng |
| Tìm giải pháp | Trang chủ → Giải pháp → Nội dung → Sản phẩm / Dịch vụ → Mua hoặc tư vấn |
| Doanh nghiệp | Trang chủ → Doanh nghiệp → Tư vấn / Báo giá → Xác nhận → Đơn hàng |
| Dịch vụ | Trang chủ → Dịch vụ → Phạm vi → Tư vấn → Triển khai |

Mục tiêu: vài thao tác đến đúng khu vực.

---

## 8. Thứ tự triển khai

### Phase A – Website Hygiene
- Sửa H1 danh mục (“Cửa hàng” → tên danh mục).
- Footer / liên kết lỗi.
- URL Knowledge cũ.
- Sitemap trùng; canonical; breadcrumb.

### Phase B – Navigation & IA
- Chuẩn hóa tên 6 nhóm + mục con theo §2.
- Ranh giới Sản phẩm / Giải pháp / Doanh nghiệp / Dịch vụ.
- Desktop + mobile menu QA.

### Phase C – Catalog & Category
- Review `categoryKey` toàn SKU.
- Chuẩn hóa thuộc tính.
- Brand pages rỗng.
- Vai trò `/products` vs `/categories`.
- Filter / search.

### Phase D – Solutions & Business
- Tối ưu nội dung giải pháp; bỏ trùng.
- Làm rõ trang Doanh nghiệp.
- Link tới SKU/dịch vụ thật.

### Phase E – Product Detail Page
- 3 biến thể PDP.
- License, giá, thời hạn, điều kiện.
- CTA / checkout.
- Metadata + structured data.

### Phase F – Measurement
- Time-to-product, category→PDP, zero-result search, PDP conversion, organic + index errors.

---

## 9. Điều kiện nghiệm thu (Exit Criteria)

- Không thêm menu cấp một ngoài 6 nhóm nếu chưa Owner approve.
- Mỗi mục menu có vai trò rõ.
- Không quảng bá danh mục/brand rỗng công khai.
- Không SKU phân loại sai.
- Không hai trang cạnh tranh cùng intent không có lý do.
- `/products` và `/categories` vai trò riêng.
- Solutions / Business / Services không trùng chức năng.
- Không còn nav quan trọng → 404.
- Desktop + mobile tìm sản phẩm ít thao tác.
- Đổi URL có redirect + kiểm tra SEO.

---

## 10. Quản trị thay đổi

Tài liệu này là **baseline IA** cho KEYON.

Mọi đề xuất danh mục mới, menu mới, landing mới, đổi URL, xóa/noindex trang hiện tại phải nêu: lý do, lợi ích, ảnh hưởng SEO, ảnh hưởng customer journey — trước khi làm.

**Nguyên tắc cuối:** KEYON không cần nhiều trang hơn. KEYON cần cấu trúc rõ hơn, catalog chính xác hơn và trải nghiệm mua hàng tốt hơn.

---

## 11. Khóa quyết định Owner (map audit D1–D7)

| ID | Quyết định | Trạng thái |
|----|------------|------------|
| D1 | Giữ 6 megas; chuẩn hóa label theo §2 | **CONFIRMED** |
| D2 | Giữ 7 shelves; không EDR/eSIM; Audience = attribute/filter | **CONFIRMED** |
| D3 | 5 solutions trong mega; demote `by-need`; rewrite không clone category | **CONFIRMED** (nội dung = Phase D) |
| D4 | 3 biến thể PDP trong một hệ thống | **CONFIRMED** |
| D5 | Giữ `/products/cloud-server`; chỉ làm rõ display name; 301 `/knowledge*` | **CONFIRMED** |
| D6 | Brand trống: ẩn nav + sitemap; SEO check trước noindex/unpublish | **CONFIRMED** |
| D7 | Thứ tự Phase A → F | **CONFIRMED** |

**Implementation status:** Phase A implemented in code — see `KEYON_PHASE_A_IMPLEMENTATION_REPORT.md` (`PHASE_A_COMPLETE_WITH_LIMITATIONS`; no prod deploy in that authorization). **Phase B+ not started.**

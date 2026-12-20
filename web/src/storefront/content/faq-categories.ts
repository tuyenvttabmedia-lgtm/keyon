/** Default FAQ categories — storefront falls back when CMS has none. */

export type FaqCategoryId = string;

export type FaqCategoryMeta = {
  id: FaqCategoryId;
  label: string;
  description: string;
};

export const FAQ_CATEGORIES: FaqCategoryMeta[] = [
  {
    id: "tong-quan-keyon",
    label: "Tổng quan KEYON",
    description: "Giới thiệu nền tảng, sản phẩm và đối tượng phục vụ.",
  },
  {
    id: "account",
    label: "Tài khoản",
    description: "Đăng ký, đăng nhập, xác minh email và bảo mật tài khoản.",
  },
  {
    id: "san-pham-license",
    label: "Sản phẩm & License",
    description: "Loại license, gói sản phẩm, thời hạn, thiết bị, phiên bản và khu vực.",
  },
  {
    id: "mua-hang",
    label: "Mua hàng",
    description: "Quy trình đặt mua, số lượng, thông tin đơn và hủy đơn chưa thanh toán.",
  },
  {
    id: "payment",
    label: "Thanh toán",
    description: "VietQR / chuyển khoản, trạng thái thanh toán và chứng từ.",
  },
  {
    id: "nhan-kich-hoat-license",
    label: "Nhận & Kích hoạt License",
    description: "Nơi nhận license, thời gian cấp và hướng dẫn kích hoạt.",
  },
  {
    id: "quan-ly-license",
    label: "Quản lý License",
    description: "Xem, lưu và quản lý license đã mua trong tài khoản.",
  },
  {
    id: "gia-han-thay-doi",
    label: "Gia hạn & Thay đổi",
    description: "Gia hạn, nâng cấp gói và xử lý khi sắp/hết hạn.",
  },
  {
    id: "loi-xu-ly-su-co",
    label: "Lỗi & Xử lý sự cố",
    description: "Lỗi website, đăng nhập, kích hoạt và đơn hàng bất thường.",
  },
  {
    id: "doi-tra-hoan-tien",
    label: "Đổi trả & Hoàn tiền",
    description: "Hoàn tiền, đổi sản phẩm/license và thay thế khi lỗi cấp phát.",
  },
  {
    id: "doanh-nghiep-dai-ly-api",
    label: "Doanh nghiệp & Đại lý / API",
    description: "Mua số lượng lớn, báo giá B2B, hợp tác đối tác.",
  },
  {
    id: "bao-mat-chinh-sach",
    label: "Bảo mật & Chính sách",
    description: "Bảo vệ dữ liệu, chống lừa đảo và các chính sách trên website.",
  },
  {
    id: "ho-tro-khach-hang",
    label: "Hỗ trợ khách hàng",
    description: "Kênh liên hệ, thông tin cần cung cấp và xử lý khiếu nại.",
  },
  {
    id: "cloud-server",
    label: "Cloud & Server",
    description:
      "Giải đáp về VPS, Dedicated Server và các gói hạ tầng của KEYON — bạn tự quản trị hệ điều hành và ứng dụng.",
  },
  {
    id: "security",
    label: "Security",
    description: "License phần mềm bảo mật trên KEYON: loại gói, thiết bị, hết hạn và kích hoạt.",
  },
  {
    id: "backup",
    label: "Backup",
    description:
      "Khái niệm backup và license phần mềm backup — KEYON không lưu bản sao dữ liệu của bạn.",
  },
  {
    id: "email-server",
    label: "Email Server",
    description:
      "Giải đáp về email doanh nghiệp và các dịch vụ triển khai email của KEYON.",
  },
  {
    id: "saas",
    label: "SaaS",
    description:
      "Mua license và gói SaaS trên KEYON: thời hạn, người dùng, gia hạn và quản trị tài khoản.",
  },
  {
    id: "software-license",
    label: "Software License",
    description: "Các loại license số và checklist trước khi mua trên KEYON.",
  },
  {
    id: "thanh-toan-giao-dich",
    label: "Thanh toán & Giao dịch",
    description:
      "Sự cố VietQR/CK SePay, trừ tiền, nội dung CK và trạng thái thanh toán trên KEYON.",
  },
  {
    id: "don-hang-fulfillment",
    label: "Đơn hàng & Bàn giao",
    description:
      "Trạng thái đơn, cấp license sau thanh toán và theo dõi tại Tài khoản.",
  },
  {
    id: "license-kich-hoat-su-co",
    label: "License & Kích hoạt (sự cố)",
    description:
      "Lỗi kích hoạt phía phần mềm/vendor — KEYON hỗ trợ đối chiếu đơn và license đã cấp.",
  },
  {
    id: "cai-dat-phan-mem",
    label: "Cài đặt phần mềm",
    description:
      "Cài đặt, phiên bản, yêu cầu hệ thống — thuộc phần mềm/vendor sau khi nhận license.",
  },
  {
    id: "cloud-server-su-co",
    label: "VPS Linux (sự cố)",
    description:
      "Sự cố VPS Linux đã bàn giao. KEYON hỗ trợ theo phạm vi gói, không gồm quản trị hệ thống.",
  },
  {
    id: "vps-windows-su-co",
    label: "VPS Windows (sự cố)",
    description:
      "Sự cố VPS Windows đã bàn giao. KEYON hỗ trợ theo phạm vi gói, không gồm quản trị hệ thống.",
  },
  {
    id: "dedicated-server-su-co",
    label: "Dedicated Server (sự cố)",
    description:
      "Sự cố Dedicated Server đã bàn giao. KEYON hỗ trợ theo phạm vi gói, không gồm quản trị hệ thống.",
  },
  {
    id: "email-server-su-co",
    label: "Email Server (sự cố)",
    description:
      "Sự cố gửi nhận email trên hệ thống email doanh nghiệp của bạn.",
  },
  {
    id: "backup-restore-su-co",
    label: "Backup & Restore (sự cố)",
    description:
      "Job backup/restore trên phần mềm hoặc hạ tầng của bạn — KEYON không lưu bản sao dữ liệu.",
  },
  {
    id: "api-tich-hop",
    label: "API & Tích hợp",
    description:
      "Kiến thức chung về tích hợp API. Liên hệ KEYON nếu doanh nghiệp bạn cần kết nối hệ thống.",
  },
  {
    id: "doanh-nghiep-b2b",
    label: "Doanh nghiệp & B2B",
    description:
      "Giải pháp doanh nghiệp: tư vấn, volume, triển khai qua trang Doanh nghiệp và báo giá.",
  },
  {
    id: "mua-so-luong-lon",
    label: "Mua số lượng lớn",
    description: "Đơn volume, tồn kho, giao theo đợt và đầu mối hỗ trợ — qua báo giá B2B.",
  },
  {
    id: "reseller-dai-ly",
    label: "Reseller & Đại lý",
    description:
      "Hợp tác phân phối và đại lý. Vui lòng liên hệ KEYON để được tư vấn chương trình phù hợp.",
  },
  {
    id: "partner-hop-tac",
    label: "Partner & Hợp tác",
    description: "Nhà cung cấp, đơn vị tích hợp và đối tác — trao đổi qua kênh hợp tác của KEYON.",
  },
  {
    id: "bao-gia-quotation",
    label: "Báo giá",
    description: "Yêu cầu báo giá doanh nghiệp tại trang Báo giá và các bước sau khi đồng ý.",
  },
  {
    id: "procurement-doanh-nghiep",
    label: "Mua sắm doanh nghiệp",
    description: "PO, hợp đồng, NDA, vendor onboarding — trao đổi theo quy trình B2B.",
  },
  {
    id: "api-doanh-nghiep",
    label: "API dành cho doanh nghiệp",
    description:
      "Tích hợp API cho doanh nghiệp. Liên hệ KEYON để trao đổi nhu cầu kết nối hệ thống.",
  },
  {
    id: "enterprise-quan-tri",
    label: "Tài khoản doanh nghiệp & Quản trị",
    description:
      "Quản trị tổ chức và license: phần việc trên KEYON và phần do nhà cung cấp phần mềm quản lý.",
  },
];

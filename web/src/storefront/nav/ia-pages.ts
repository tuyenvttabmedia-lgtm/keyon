/**
 * Phase 1 landing copy for Solutions / Business / Resources hubs.
 * Stub-friendly: no fake inventory claims.
 */

export type IaPage = {
  slug: string;
  title: string;
  kicker?: string;
  subtitle: string;
  bullets?: string[];
  primaryCta?: { label: string; href: string };
  secondaryCta?: { label: string; href: string };
  related?: { label: string; href: string }[];
  /** When true, show “đang mở rộng / liên hệ tư vấn” tone */
  draftCapable?: boolean;
};

/** Topic landings (`/solutions/{slug}`). Hub is `/solutions`. */
export const ACTIVE_SOLUTION_SLUGS = [
  "microsoft-365-office",
  "cloud",
  "security",
  "backup",
  "license-management",
  "by-need",
] as const;

export const SOLUTION_PAGES: Record<string, IaPage> = {
  "by-need": {
    slug: "by-need",
    kicker: "Giải pháp",
    title: "Giải pháp theo nhu cầu",
    subtitle:
      "Chưa biết nên kết hợp sản phẩm nào? KEYON hỗ trợ chọn giải pháp theo số người dùng, nhu cầu và ngân sách.",
    bullets: [
      "Kết hợp nhiều sản phẩm theo nhu cầu thực tế",
      "Phù hợp cá nhân, đội nhóm và doanh nghiệp",
      "Tư vấn trước khi mua",
    ],
    primaryCta: { label: "Liên hệ tư vấn", href: "/business/licensing-consulting" },
    secondaryCta: { label: "Tất cả giải pháp", href: "/solutions" },
    related: [
      { label: "Microsoft 365 & Office", href: "/solutions/microsoft-365-office" },
      { label: "Cloud & Hạ tầng", href: "/solutions/cloud" },
      { label: "Bảo mật", href: "/solutions/security" },
    ],
  },
  "microsoft-365-office": {
    slug: "microsoft-365-office",
    kicker: "Giải pháp",
    title: "Microsoft 365 & Office cho công việc hiện đại",
    subtitle:
      "Khám phá Microsoft 365 và Office bản quyền cho cá nhân, doanh nghiệp với Word, Excel, PowerPoint, Teams, OneDrive và nhiều công cụ khác.",
    bullets: [
      "Microsoft Office / Microsoft 365",
      "Teams, Outlook, OneDrive",
      "Gói cá nhân, đội nhóm và doanh nghiệp",
    ],
    primaryCta: { label: "Khám phá sản phẩm", href: "/categories/office" },
    secondaryCta: { label: "Tư vấn giải pháp", href: "/contact/quote" },
    related: [
      { label: "Microsoft", href: "/brands/microsoft" },
      { label: "Tất cả giải pháp", href: "/solutions" },
    ],
  },
  cloud: {
    slug: "cloud",
    kicker: "Giải pháp",
    title: "Cloud & Hạ tầng cho doanh nghiệp",
    subtitle:
      "VPS Linux, VPS Windows và Dedicated Server trên KEYON. Bạn tự quản trị. Cấu hình và thời hạn rõ trước khi đăng ký.",
    bullets: [
      "VPS Linux, VPS Windows và Dedicated Server theo cấu hình ghi trên từng gói",
      "Thời hạn 1, 3, 6 hoặc 12 tháng",
      "Hỗ trợ kỹ thuật từ KEYON, không gồm quản trị hệ thống",
    ],
    primaryCta: { label: "Xem VPS", href: "/categories/cloud" },
    secondaryCta: { label: "Gửi yêu cầu tư vấn", href: "/contact/quote" },
  },
  security: {
    slug: "security",
    kicker: "Giải pháp",
    title: "Bảo mật thiết bị & endpoint",
    subtitle:
      "Phần mềm bảo mật cho máy tính và thiết bị từ Kaspersky và Bitdefender. Cần giải pháp cho cả doanh nghiệp? Gửi yêu cầu để KEYON tư vấn.",
    bullets: [
      "Gói theo số thiết bị và thời hạn",
      "Thông tin gói rõ trước khi mua",
      "Bàn giao và hướng dẫn kích hoạt bằng tiếng Việt",
    ],
    primaryCta: { label: "Xem sản phẩm bảo mật", href: "/categories/security" },
    secondaryCta: { label: "Gửi yêu cầu tư vấn", href: "/contact/quote" },
  },
  backup: {
    slug: "backup",
    kicker: "Giải pháp",
    title: "Sao lưu và khôi phục",
    subtitle:
      "Gói Acronis Cyber Protect Cloud để sao lưu và khôi phục workstation, server và máy ảo. Cần thiết kế hoặc triển khai backup theo hạ tầng riêng, KEYON có dịch vụ Backup & Disaster Recovery.",
    bullets: [
      "Gói Acronis theo workload và dung lượng lưu trữ",
      "Kích hoạt subscription theo hướng dẫn kèm đơn",
      "Tư vấn khi cần phạm vi rộng hơn một gói",
    ],
    primaryCta: { label: "Xem Acronis", href: "/products/acronis-cyber-protect-cloud" },
    secondaryCta: { label: "Gửi yêu cầu tư vấn", href: "/contact/quote" },
    draftCapable: true,
  },
  "license-management": {
    slug: "license-management",
    kicker: "Giải pháp",
    title: "Quản lý bản quyền",
    subtitle:
      "Theo dõi license đã mua, thời hạn sử dụng, gia hạn và thông tin sản phẩm ngay trong tài khoản KEYON.",
    bullets: [
      "License đã mua nằm trong Tài khoản sau khi bàn giao",
      "Nhắc trước khi đến hạn",
      "Gia hạn hoặc điều chỉnh qua mua thêm hoặc báo giá",
    ],
    primaryCta: { label: "Vào Tài khoản", href: "/account" },
    secondaryCta: { label: "Gửi yêu cầu tư vấn", href: "/contact/quote" },
    related: [
      { label: "Subscription & Gia hạn", href: "/business/subscriptions" },
      { label: "Volume licensing", href: "/business/volume-licensing" },
      { label: "Tất cả giải pháp", href: "/solutions" },
    ],
  },
};

export const BUSINESS_HUB = {
  title: "Dành cho doanh nghiệp",
  subtitle:
    "KEYON hỗ trợ doanh nghiệp mua, bàn giao, quản lý và gia hạn bản quyền phần mềm theo quy mô sử dụng.",
};

export const BUSINESS_PAGES: Record<string, IaPage> = {
  "volume-licensing": {
    slug: "volume-licensing",
    kicker: "Doanh nghiệp",
    title: "Mua bản quyền số lượng lớn",
    subtitle:
      "Từ nhóm nhỏ đến doanh nghiệp 100+ người dùng — KEYON tư vấn sản phẩm, hình thức cấp phép, báo giá và bàn giao theo nhu cầu thực tế.",
    bullets: [
      "Tư vấn sản phẩm và hình thức cấp phép",
      "Báo giá theo sản phẩm, số lượng và thời hạn",
      "Bàn giao và hỗ trợ kích hoạt",
    ],
    primaryCta: { label: "Nhận báo giá doanh nghiệp", href: "/contact/quote?intent=volume-quote" },
    secondaryCta: { label: "Tư vấn giải pháp", href: "/business/licensing-consulting" },
  },
  subscriptions: {
    slug: "subscriptions",
    kicker: "Doanh nghiệp",
    title: "Subscription & Gia hạn",
    subtitle:
      "Mua subscription theo thời hạn đã chọn. Gia hạn bằng cách mua lại hoặc nhận báo giá — KEYON không tự trừ tiền định kỳ. Tài khoản giúp bạn xem license đã bàn giao.",
    bullets: [
      "Thời hạn và hình thức xác định trước khi mua",
      "Theo dõi license đã bàn giao trong Tài khoản",
      "Gia hạn chủ động: mua lại hoặc gửi báo giá",
    ],
    primaryCta: {
      label: "Nhận tư vấn",
      href: "/contact/quote?intent=subscription-consult&requestType=SUBSCRIPTION",
    },
    secondaryCta: { label: "Xem sản phẩm", href: "/products" },
  },
  "licensing-consulting": {
    slug: "licensing-consulting",
    kicker: "Doanh nghiệp",
    title: "Tư vấn bản quyền",
    subtitle:
      "Chưa biết nên chọn license nào? KEYON giúp phân tích nhu cầu sử dụng, quy mô người dùng và hình thức cấp phép trước khi bạn mua.",
    bullets: [
      "Xác định đúng nhu cầu sử dụng và quy mô",
      "So sánh hình thức license trước khi mua",
      "Làm rõ tính năng, thời hạn và điều kiện sử dụng",
    ],
    primaryCta: {
      label: "Nhận tư vấn",
      href: "/business/licensing-consulting#consultation-form",
    },
    secondaryCta: {
      label: "Xem KEYON tư vấn gì",
      href: "/business/licensing-consulting#consulting-areas",
    },
  },
  implementation: {
    slug: "implementation",
    kicker: "Doanh nghiệp",
    title: "Hỗ trợ bàn giao license",
    subtitle:
      "KEYON hỗ trợ bàn giao, kích hoạt và hướng dẫn sử dụng bản quyền sau khi mua — theo số lượng người dùng, loại license và quy mô tổ chức.",
    bullets: [
      "Bàn giao license, key và tài khoản theo phạm vi đã thống nhất",
      "Hướng dẫn kích hoạt và checklist cho đội IT",
      "Không thay thế đội IT hoặc đơn vị vận hành hệ thống",
    ],
    primaryCta: {
      label: "Gửi yêu cầu bàn giao",
      href: "/contact/quote?intent=implementation",
    },
    secondaryCta: { label: "Tư vấn chọn gói", href: "/business/licensing-consulting" },
  },
  contracts: {
    slug: "contracts",
    kicker: "Doanh nghiệp",
    title: "Hợp đồng & đơn hàng",
    subtitle:
      "Sau khi đăng nhập, doanh nghiệp theo dõi đơn hàng, license đã mua và yêu cầu gia hạn. Báo giá volume, PO và hợp đồng được xử lý cùng đội kinh doanh.",
    bullets: [
      "Xem đơn hàng và license đã mua trong Tài khoản",
      "Theo dõi license hoặc tài sản số sau khi mua",
      "PO và hợp đồng được tư vấn theo nhu cầu",
    ],
    primaryCta: { label: "Xem đơn hàng", href: "/account/orders" },
    secondaryCta: { label: "Liên hệ kinh doanh", href: "/contact/quote?intent=business" },
  },
};

export const RESOURCE_HUB = {
  title: "Kiến thức",
  subtitle:
    "Hướng dẫn kích hoạt, phân tích bản quyền và tin cập nhật sản phẩm — nội dung thực tế để mua và dùng phần mềm đúng cách.",
};

export const RESOURCE_SECTIONS: Record<
  string,
  { title: string; subtitle: string; href: string; aliasNote?: string }
> = {
  insights: {
    title: "Chuyên sâu",
    subtitle:
      "Phân tích bản quyền, Microsoft 365, bảo mật và vận hành phần mềm cho doanh nghiệp.",
    href: "/kien-thuc/chuyen-sau",
  },
  guides: {
    title: "Hướng dẫn",
    subtitle:
      "Hướng dẫn kích hoạt, nhận license, kiểm tra bản quyền và dùng Tài khoản KEYON.",
    href: "/kien-thuc/huong-dan",
  },
  news: {
    title: "Tin tức",
    subtitle: "Cập nhật sản phẩm, vendor và KEYON.",
    href: "/kien-thuc/tin-tuc",
  },
};

/**
 * KEYON IA v1 — Navigation / merchandising layer.
 * Frozen: NAV-01..05 — Brand ≠ Category ≠ Collection ≠ Solution ≠ Navigation.
 * Phase B labels/structure: docs/website-audit/KEYON_IA_BASELINE_v1.md
 *
 * Sản phẩm  = what to buy (`/products`, brands, collections).
 * Giải pháp = what need to solve (`/solutions/*` + hub `/solutions`).
 * Doanh nghiệp = how to buy/renew/consult with KEYON (`/business/*`).
 * Dịch vụ = scoped deployment and managed IT (`/services/*`).
 * These megas must not list the same destinations.
 */

export type NavLink = {
  label: string;
  href: string;
  description?: string;
};

export type MegaColumn = {
  title: string;
  links: NavLink[];
};

export type MegaPromo = {
  title: string;
  description: string;
  href: string;
  ctaLabel: string;
};

export type MegaNavItem = {
  id: string;
  label: string;
  href: string;
  kind: "mega";
  columns: MegaColumn[];
  promo?: MegaPromo;
  footerCta?: { label: string; href: string };
};

export type DropdownNavItem = {
  id: string;
  label: string;
  href: string;
  kind: "dropdown";
  links: NavLink[];
};

export type PrimaryNavItem = MegaNavItem | DropdownNavItem;

/** License shelves in the products menu (IA Baseline §2.1). */
export const LICENSE_COLLECTIONS: NavLink[] = [
  {
    label: "Windows & Hệ điều hành",
    href: "/categories/windows",
    description: "Windows và Windows Server bản quyền chính hãng",
  },
  {
    label: "Microsoft 365 & Office",
    href: "/categories/office",
    description: "Gói Office và Microsoft 365 cho cá nhân và đội nhóm",
  },
  {
    label: "Bảo mật máy tính",
    href: "/categories/security",
    description: "Phần mềm bảo mật endpoint sẵn sàng mua",
  },
  {
    label: "Backup & Storage",
    href: "/categories/backup",
    description: "License sao lưu và lưu trữ dữ liệu",
  },
  {
    label: "Adobe Creative",
    href: "/categories/adobe",
    description: "Ứng dụng Adobe Creative theo thuê bao",
  },
  {
    label: "Autodesk",
    href: "/categories/autodesk",
    description: "AutoCAD và sản phẩm Autodesk theo thuê bao",
  },
];

/** Rented infrastructure shelves — product SKUs, not deployment services. */
export const INFRA_COLLECTIONS: NavLink[] = [
  {
    label: "VPS & Máy chủ",
    href: "/categories/cloud",
    description: "VPS Linux, VPS Windows và Dedicated Server để thuê",
  },
  {
    label: "Hosting",
    href: "/categories/hosting",
    description: "Hosting website theo gói, kèm tên miền khi đặt hàng",
  },
];

/** Shop collections — category filters, not brand names (NAV-01). */
export const SHOP_COLLECTIONS: NavLink[] = [
  ...LICENSE_COLLECTIONS,
  ...INFRA_COLLECTIONS,
];

export type SolutionTopicArt =
  | "bars"
  | "trend"
  | "shield"
  | "stack"
  | "cloud"
  | "backup";

/**
 * Outcome-oriented topics — hub cards + Giải pháp mega (subset).
 * `/solutions/by-need` stays as a page; demoted from mega in Phase B.
 */
export const SOLUTION_TOPICS: {
  id: string;
  label: string;
  href: string;
  description: string;
  art: SolutionTopicArt;
}[] = [
  {
    id: "microsoft-365-office",
    label: "Microsoft & Năng suất làm việc",
    href: "/solutions/microsoft-365-office",
    description:
      "Chọn hướng Microsoft 365 và Office theo nhu cầu làm việc — rồi tới sản phẩm hoặc tư vấn phù hợp.",
    art: "trend",
  },
  {
    id: "cloud",
    label: "Cloud & Hạ tầng doanh nghiệp",
    href: "/solutions/cloud",
    description:
      "Định hướng hạ tầng thuê và vận hành máy chủ — phân biệt với dịch vụ triển khai kỹ thuật.",
    art: "cloud",
  },
  {
    id: "security",
    label: "Bảo mật doanh nghiệp",
    href: "/solutions/security",
    description:
      "Khung nhu cầu bảo mật cho tổ chức — dẫn tới sản phẩm hoặc dịch vụ triển khai phù hợp.",
    art: "shield",
  },
  {
    id: "backup",
    label: "Sao lưu & Khôi phục dữ liệu",
    href: "/solutions/backup",
    description:
      "Nhu cầu sao lưu và khôi phục — kết nối license backup và dịch vụ DR khi cần.",
    art: "backup",
  },
  {
    id: "license-management",
    label: "Quản lý bản quyền phần mềm",
    href: "/solutions/license-management",
    description:
      "Theo dõi license, thời hạn và gia hạn trong tài khoản KEYON.",
    art: "stack",
  },
  {
    id: "by-need",
    label: "Giải pháp theo nhu cầu",
    href: "/solutions/by-need",
    description:
      "Kết hợp nhiều sản phẩm theo nhu cầu thực tế của cá nhân, đội nhóm hoặc doanh nghiệp.",
    art: "bars",
  },
];

/** Mega: four outcome topics (excludes by-need). */
const SOLUTION_MEGA_NEED_IDS = [
  "microsoft-365-office",
  "cloud",
  "security",
  "backup",
] as const;

export const SOLUTION_NEED_LINKS: NavLink[] = SOLUTION_TOPICS.filter((t) =>
  (SOLUTION_MEGA_NEED_IDS as readonly string[]).includes(t.id),
).map(({ label, href, description }) => ({ label, href, description }));

/** Mega: org/ops — license management only (by-need demoted from nav). */
export const SOLUTION_ORG_LINKS: NavLink[] = SOLUTION_TOPICS.filter(
  (t) => t.id === "license-management",
).map(({ label, href, description }) => ({ label, href, description }));

/** @deprecated Use SOLUTION_NEED_LINKS — kept for older imports. */
export const BUSINESS_TOPIC_LINKS: NavLink[] = SOLUTION_NEED_LINKS;

export function solutionTopicCards() {
  return SOLUTION_TOPICS.map((t) => ({
    id: t.id,
    title: t.label,
    description: t.description,
    href: t.href,
    art: t.art,
  }));
}

export const BUSINESS_BUY_LINKS: NavLink[] = [
  {
    label: "Mua bản quyền số lượng lớn",
    href: "/business/volume-licensing",
    description: "Quy trình mua volume, báo giá và bàn giao theo quy mô",
  },
  {
    label: "Subscription & Gia hạn",
    href: "/business/subscriptions",
    description: "Mua theo thời hạn, theo dõi và hỗ trợ gia hạn",
  },
  {
    label: "Hợp đồng & Đơn hàng",
    href: "/business/contracts",
    description: "Đơn hàng, PO và hợp đồng qua đội kinh doanh KEYON",
  },
];

export const BUSINESS_ADVISORY_LINKS: NavLink[] = [
  {
    label: "Tư vấn bản quyền",
    href: "/business/licensing-consulting",
    description: "Tư vấn chọn hình thức cấp phép trước khi mua",
  },
  {
    label: "Hỗ trợ bàn giao license",
    href: "/business/implementation",
    description: "Bàn giao, kích hoạt và hướng dẫn sau khi mua — không thay dịch vụ triển khai hệ thống",
  },
  {
    label: "Yêu cầu báo giá",
    href: "/contact/quote",
    description: "Gửi yêu cầu báo giá bản quyền doanh nghiệp",
  },
];

/** @deprecated Prefer BUSINESS_BUY_LINKS + BUSINESS_ADVISORY_LINKS */
export const BUSINESS_SERVICE_LINKS: NavLink[] = [
  ...BUSINESS_BUY_LINKS,
  ...BUSINESS_ADVISORY_LINKS,
];

export type ServiceColumnId = "deploy" | "manage";

export type ServiceTopic = {
  slug: string;
  column: ServiceColumnId;
  label: string;
  description: string;
  bullets: string[];
};

export const SERVICE_COLUMNS: { id: ServiceColumnId; title: string }[] = [
  { id: "deploy", title: "Triển khai & chuyển đổi" },
  { id: "manage", title: "Quản lý & bảo mật" },
];

/** Canonical slug for the Microsoft 365 email implementation service. */
export const M365_EMAIL_SERVICE_SLUG = "microsoft-365-email-deployment" as const;

/** Canonical slug for mailbox and data migration. */
export const EMAIL_MIGRATION_SERVICE_SLUG = "email-data-migration" as const;

/** Canonical slug for cloud and server deployment. */
export const CLOUD_SERVER_SERVICE_SLUG = "cloud-server" as const;

/** Canonical slug for backup and disaster-recovery deployment. */
export const BACKUP_DR_SERVICE_SLUG = "backup-disaster-recovery" as const;

/** Deployment and managed-IT offerings. Distinct from Giải pháp and Doanh nghiệp. */
export const SERVICE_TOPICS: ServiceTopic[] = [
  {
    slug: M365_EMAIL_SERVICE_SLUG,
    column: "deploy",
    label: "Triển khai Microsoft 365 & Email",
    description:
      "Thiết lập Microsoft 365, email, domain, DNS và tài khoản người dùng.",
    bullets: [
      "Thiết lập Microsoft 365, hộp thư và tài khoản người dùng",
      "Gắn domain và bản ghi DNS cho email doanh nghiệp",
      "Bàn giao theo phạm vi đã thống nhất",
    ],
  },
  {
    slug: EMAIL_MIGRATION_SERVICE_SLUG,
    column: "deploy",
    label: "Di chuyển Email & Dữ liệu",
    description: "Migration email, dữ liệu và người dùng sang nền tảng mới.",
    bullets: [
      "Chuyển email, dữ liệu và người dùng sang nền tảng mới",
      "Lên kế hoạch cắt chuyển để hạn chế gián đoạn",
      "Kiểm tra sau khi chuyển xong",
    ],
  },
  {
    slug: CLOUD_SERVER_SERVICE_SLUG,
    column: "deploy",
    label: "Triển khai VPS & Máy chủ",
    description:
      "Dịch vụ triển khai VPS và máy chủ — khác với việc thuê gói VPS.",
    bullets: [
      "Triển khai VPS, Cloud Server và storage theo phạm vi đã chốt",
      "Dựng môi trường máy chủ theo cấu hình đã thống nhất",
      "Bàn giao quyền truy cập cho người phụ trách",
    ],
  },
  {
    slug: BACKUP_DR_SERVICE_SLUG,
    column: "deploy",
    label: "Backup & Disaster Recovery",
    description:
      "Triển khai sao lưu và khôi phục dữ liệu cho máy tính, máy chủ, Microsoft 365 và cloud. KEYON chốt phạm vi trước khi làm.",
    bullets: [
      "Sao lưu máy tính, máy chủ, Microsoft 365 và cloud trong phạm vi đã chốt",
      "Thiết lập chính sách backup và phương án khôi phục",
      "Hỗ trợ kỹ thuật trong thời hạn dịch vụ",
    ],
  },
  {
    slug: "security-deployment",
    column: "manage",
    label: "Triển khai bảo mật",
    description:
      "Cài đặt và cấu hình giải pháp bảo mật cho thiết bị và doanh nghiệp.",
    bullets: [
      "Cài đặt giải pháp bảo mật cho thiết bị và doanh nghiệp",
      "Cấu hình theo phạm vi đã thống nhất",
      "Hướng dẫn vận hành sau khi triển khai",
    ],
  },
  {
    slug: "microsoft-365-management",
    column: "manage",
    label: "Quản trị Microsoft 365",
    description:
      "Quản trị người dùng, license, tenant và cấu hình Microsoft 365.",
    bullets: [
      "Quản trị người dùng, license và tenant",
      "Điều chỉnh cấu hình Microsoft 365 theo nhu cầu",
      "Hỗ trợ vận hành trong thời hạn dịch vụ",
    ],
  },
  {
    slug: "managed-it",
    column: "manage",
    label: "Managed IT / MSP",
    description: "Giám sát, hỗ trợ và quản lý hệ thống CNTT theo nhu cầu.",
    bullets: [
      "Giám sát và hỗ trợ hệ thống CNTT",
      "Quản lý theo phạm vi đã thỏa thuận",
      "Tiếp nhận yêu cầu qua kênh hỗ trợ KEYON",
    ],
  },
];

function serviceNavLinks(column: ServiceColumnId): NavLink[] {
  return SERVICE_TOPICS.filter((topic) => topic.column === column).map((topic) => ({
    label: topic.label,
    href: `/services/${topic.slug}`,
    description: topic.description,
  }));
}

export const SERVICE_DEPLOY_LINKS: NavLink[] = serviceNavLinks("deploy");
export const SERVICE_MANAGE_LINKS: NavLink[] = serviceNavLinks("manage");

export function serviceTopicBySlug(slug: string): ServiceTopic | undefined {
  return SERVICE_TOPICS.find((topic) => topic.slug === slug);
}

export const RESOURCE_LINKS: NavLink[] = [
  {
    label: "Hướng dẫn",
    href: "/kien-thuc/huong-dan",
    description: "Cài đặt, kích hoạt, sử dụng",
  },
  {
    label: "Kiến thức chuyên sâu",
    href: "/kien-thuc/chuyen-sau",
    description: "Bản quyền, Microsoft 365, bảo mật",
  },
  {
    label: "Tin tức",
    href: "/kien-thuc/tin-tuc",
    description: "Cập nhật sản phẩm, vendor và KEYON",
  },
  {
    label: "Câu hỏi thường gặp",
    href: "/faq",
    description: "Câu hỏi thường gặp về mua và dùng trên KEYON",
  },
];

export const SUPPORT_LINKS: NavLink[] = [
  {
    label: "Trung tâm hỗ trợ",
    href: "/support",
    description: "Tìm câu trả lời nhanh",
  },
  {
    label: "Hướng dẫn sử dụng KEYON",
    href: "/how-it-works",
    description: "Chọn sản phẩm → thanh toán hoặc báo giá → nhận bàn giao → quản lý trong Tài khoản",
  },
  {
    label: "Tra cứu đơn hàng",
    href: "/account/orders",
    description: "Cần đăng nhập — tìm theo mã đơn trong Tài khoản",
  },
  {
    label: "Hỗ trợ kỹ thuật",
    href: "/account/tickets",
    description: "Gửi yêu cầu hỗ trợ và theo dõi xử lý",
  },
  {
    label: "Liên hệ",
    href: "/contact",
    description: "Email và các kênh hỗ trợ",
  },
];

export const IA_PRIMARY_NAV: PrimaryNavItem[] = [
  {
    id: "products",
    label: "Sản phẩm",
    href: "/products",
    kind: "mega",
    columns: [
      { title: "Bản quyền", links: LICENSE_COLLECTIONS },
      { title: "Hạ tầng thuê", links: INFRA_COLLECTIONS },
    ],
    footerCta: { label: "Xem tất cả sản phẩm →", href: "/products" },
  },
  {
    id: "solutions",
    label: "Giải pháp",
    href: "/solutions",
    kind: "mega",
    columns: [
      { title: "Theo nhu cầu", links: SOLUTION_NEED_LINKS },
      { title: "Quản lý license", links: SOLUTION_ORG_LINKS },
    ],
    footerCta: { label: "Khám phá tất cả giải pháp →", href: "/solutions" },
  },
  {
    id: "business",
    label: "Doanh nghiệp",
    href: "/business",
    kind: "mega",
    columns: [
      { title: "Mua & quản lý", links: BUSINESS_BUY_LINKS },
      { title: "Tư vấn & báo giá", links: BUSINESS_ADVISORY_LINKS },
    ],
    footerCta: {
      label: "Khám phá dành cho doanh nghiệp →",
      href: "/business",
    },
  },
  {
    id: "services",
    label: "Dịch vụ",
    href: "/services",
    kind: "mega",
    columns: [
      { title: "Triển khai & chuyển đổi", links: SERVICE_DEPLOY_LINKS },
      { title: "Quản trị & MSP", links: SERVICE_MANAGE_LINKS },
    ],
    footerCta: { label: "Xem tất cả dịch vụ →", href: "/services" },
  },
  {
    id: "knowledge",
    label: "Kiến thức",
    href: "/kien-thuc",
    kind: "mega",
    columns: [{ title: "Chuyên mục", links: RESOURCE_LINKS }],
    footerCta: { label: "Xem tất cả kiến thức →", href: "/kien-thuc" },
  },
  {
    id: "support",
    label: "Hỗ trợ",
    href: "/support",
    kind: "mega",
    columns: [{ title: "Hỗ trợ", links: SUPPORT_LINKS }],
    footerCta: { label: "Trung tâm hỗ trợ →", href: "/support" },
  },
];

export function iaTopLinks(): NavLink[] {
  return IA_PRIMARY_NAV.map((n) => ({ label: n.label, href: n.href }));
}

/** Flatten all mega child links for validation / smoke. */
export function iaAllMegaChildLinks(): NavLink[] {
  const out: NavLink[] = [];
  for (const item of IA_PRIMARY_NAV) {
    if (item.kind !== "mega") continue;
    for (const col of item.columns) {
      out.push(...col.links);
    }
  }
  return out;
}

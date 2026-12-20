import type { SolutionItem } from "@/storefront/content/types";

/** Home Solutions — 5 tabs aligned to mockup (by-need stays on /solutions hub). */
export const HOME_SOLUTION_TAB_IDS = [
  "microsoft-365-office",
  "cloud",
  "security",
  "backup",
  "license-management",
] as const;

export type HomeSolutionTabId = (typeof HOME_SOLUTION_TAB_IDS)[number];

export type SolutionChip = {
  id: string;
  label: string;
  /** Placement token for desktop float layout */
  slot: "tl" | "tr" | "ml" | "bl" | "br";
  /** Icon well tint — matches mockup colored chips */
  tone?: "sky" | "violet" | "cyan" | "amber" | "emerald" | "teal";
};

export type SolutionShowcasePanel = {
  tabLabel: string;
  panelKicker: string;
  headline: string;
  lead: string;
  checks: string[];
  chips: SolutionChip[];
};

export const HOME_SOLUTION_SHOWCASE: Record<
  HomeSolutionTabId,
  SolutionShowcasePanel
> = {
  "microsoft-365-office": {
    tabLabel: "Microsoft & Productivity",
    panelKicker: "Microsoft & Productivity",
    headline: "Microsoft 365 và Office trên một nền tảng",
    lead: "KEYON phân phối Microsoft 365 và Office — license và subscription cho cá nhân, đội nhóm và doanh nghiệp.",
    checks: [
      "Microsoft 365 và Office",
      "Gói theo nhu cầu cá nhân và đội nhóm",
      "Subscription và license theo gói",
      "Gia hạn và hỗ trợ tiếng Việt",
    ],
    chips: [
      {
        id: "m365",
        label: "Microsoft 365",
        slot: "tl",
        tone: "sky",
      },
      {
        id: "office",
        label: "Office",
        slot: "tr",
        tone: "teal",
      },
      {
        id: "teams",
        label: "Teams",
        slot: "bl",
        tone: "amber",
      },
      {
        id: "onedrive",
        label: "OneDrive",
        slot: "br",
        tone: "violet",
      },
    ],
  },
  cloud: {
    tabLabel: "Cloud & Hạ tầng",
    panelKicker: "Cloud & Hạ tầng",
    headline: "VPS Linux, VPS Windows và Dedicated Server",
    lead: "Ba dòng hạ tầng của KEYON. Bạn tự quản trị hệ điều hành và ứng dụng.",
    checks: [
      "VPS Linux và VPS Windows",
      "Dedicated Server",
      "Cấu hình và thời hạn ghi rõ trên từng gói",
      "Khởi tạo máy sau khi đơn được xác nhận",
    ],
    chips: [
      { id: "vps-linux", label: "VPS Linux", slot: "tl", tone: "sky" },
      { id: "vps-win", label: "VPS Windows", slot: "tr", tone: "violet" },
      { id: "dedicated", label: "Dedicated Server", slot: "br", tone: "teal" },
      { id: "term", label: "Theo thời hạn", slot: "bl", tone: "amber" },
    ],
  },
  security: {
    tabLabel: "Bảo mật",
    panelKicker: "Bảo mật",
    headline: "Bảo vệ endpoint bằng gói chính hãng",
    lead: "Antivirus / internet security trên KEYON — xem rõ loại nhận trước khi mua, hỗ trợ kích hoạt tiếng Việt.",
    checks: [
      "Endpoint / Antivirus chính hãng",
      "Hình thức nhận ghi rõ trên từng gói",
      "Kích hoạt theo hướng dẫn",
      "Tư vấn chọn gói khi cần",
    ],
    chips: [
      { id: "shield", label: "Endpoint", slot: "tl", tone: "sky" },
      { id: "web", label: "Internet security", slot: "tr", tone: "violet" },
      { id: "key", label: "Key / tài khoản rõ", slot: "br", tone: "teal" },
      { id: "guide", label: "Hướng dẫn kích hoạt", slot: "bl", tone: "amber" },
    ],
  },
  backup: {
    tabLabel: "Sao lưu và khôi phục",
    panelKicker: "Sao lưu và khôi phục",
    headline: "Acronis Cyber Protect Cloud cho sao lưu và khôi phục",
    lead: "Backup & Storage trên KEYON, gồm Acronis Cyber Protect Cloud. Kích hoạt trên hạ tầng của bạn — KEYON không lưu bản sao dữ liệu.",
    checks: [
      "Acronis Cyber Protect Cloud",
      "Kích hoạt trên hạ tầng của bạn",
      "Tư vấn chọn gói khi cần",
      "Không dịch vụ DR thuê ngoài",
    ],
    chips: [
      { id: "acronis", label: "Acronis", slot: "tl", tone: "sky" },
      { id: "backup", label: "Backup", slot: "tr", tone: "violet" },
      { id: "restore", label: "Khôi phục", slot: "br", tone: "teal" },
      { id: "infra", label: "Hạ tầng của bạn", slot: "bl", tone: "amber" },
    ],
  },
  "license-management": {
    tabLabel: "License Management",
    panelKicker: "License Management",
    headline: "Quản lý bản quyền tập trung",
    lead: "Theo dõi license, thời hạn, subscription và trạng thái kích hoạt trên một tài khoản KEYON.",
    checks: [
      "License sau bàn giao nằm trong Tài khoản",
      "Thời hạn và subscription",
      "Trạng thái kích hoạt",
      "Gia hạn qua mua thêm hoặc báo giá",
    ],
    chips: [
      { id: "account", label: "Trong Tài khoản", slot: "tl", tone: "sky" },
      { id: "renew", label: "Thời hạn", slot: "tr", tone: "violet" },
      { id: "track", label: "Subscription", slot: "br", tone: "teal" },
      { id: "order", label: "Kích hoạt", slot: "bl", tone: "amber" },
    ],
  },
};

export const HOME_SOLUTIONS_SECTION_COPY = {
  overline: "Giải pháp",
  title: "Giải pháp theo nhu cầu vận hành",
  subtitle:
    "Từ năng suất, cloud, bảo mật đến backup và quản lý bản quyền — KEYON giúp doanh nghiệp lựa chọn, triển khai và quản lý các giải pháp số phù hợp.",
  viewAllLabel: "Xem tất cả giải pháp",
  viewAllHref: "/solutions",
  primaryCta: "Tìm hiểu giải pháp",
  secondaryCta: "Xem tài liệu chi tiết",
  secondaryCtaHref: "/how-it-works",
} as const;

export function pickSolutionTabs(items: SolutionItem[]): SolutionItem[] {
  const byId = new Map(items.map((i) => [i.id, i]));
  return HOME_SOLUTION_TAB_IDS.map((id) => byId.get(id)).filter(
    (i): i is SolutionItem => Boolean(i),
  );
}

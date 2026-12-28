import type { ShopCategoryId } from "@/storefront/components/shop/types";

export type ShopTrustItem = {
  title: string;
  desc: string;
  icon: "bolt" | "check" | "lock" | "support";
};

export type ShopStatItem = {
  value: string;
  label: string;
  icon: "grid" | "shield" | "clock" | "headset";
};

export type ShopCategoryCopy = {
  lead: string;
  seoDescription: string;
  trust: ShopTrustItem[];
  stats: ShopStatItem[];
};

const SOFTWARE_TRUST: ShopTrustItem[] = [
  { title: "Giao theo gói", desc: "Hình thức nhận được ghi trên từng sản phẩm.", icon: "bolt" },
  { title: "Bản quyền chính hãng", desc: "Thời hạn và phạm vi sử dụng được ghi rõ trước khi đặt.", icon: "check" },
  { title: "Thanh toán an toàn", desc: "QR / chuyển khoản thuận tiện.", icon: "lock" },
  { title: "Hỗ trợ kích hoạt", desc: "Gửi yêu cầu hỗ trợ ngay trong Tài khoản.", icon: "support" },
];

const SOFTWARE_STATS: ShopStatItem[] = [
  { value: "Theo gói", label: "Giá và thời hạn theo sản phẩm đã chọn", icon: "grid" },
  { value: "KEYON xử lý", label: "Đơn được kiểm tra trước khi bàn giao", icon: "shield" },
  { value: "Trong Tài khoản", label: "Thông tin nhận lưu theo đơn đã giao", icon: "clock" },
  { value: "Hỗ trợ trong Tài khoản", label: "Hỗ trợ kích hoạt có lịch sử", icon: "headset" },
];

const COPY: Record<ShopCategoryId | "all", ShopCategoryCopy> = {
  all: {
    lead: "Sản phẩm bản quyền và dịch vụ số trên KEYON — xem giá, thời hạn và hình thức nhận theo từng gói.",
    seoDescription: "Xem giá, thời hạn và hình thức nhận của sản phẩm bản quyền và dịch vụ số trên KEYON.",
    trust: SOFTWARE_TRUST,
    stats: SOFTWARE_STATS,
  },
  windows: {
    lead: "Windows bản quyền theo phiên bản và phạm vi thiết bị. Key được giao theo hình thức của gói đã chọn.",
    seoDescription: "Mua Windows bản quyền tại KEYON — xem phiên bản, giá và nhận key theo gói đã chọn.",
    trust: SOFTWARE_TRUST,
    stats: SOFTWARE_STATS,
  },
  office: {
    lead: "Microsoft 365 và Office theo thời hạn ghi trên gói. Key kích hoạt trên tài khoản Microsoft khi sản phẩm giao theo hình thức key.",
    seoDescription: "Mua Microsoft 365 và Office tại KEYON — xem thời hạn, hình thức nhận và hỗ trợ kích hoạt.",
    trust: SOFTWARE_TRUST,
    stats: SOFTWARE_STATS,
  },
  adobe: {
    lead: "Gói Adobe theo thời hạn thuê bao. Sau khi thanh toán, kích hoạt trên tài khoản Adobe của bạn.",
    seoDescription: "Mua gói Adobe tại KEYON — xem thời hạn và kích hoạt trên tài khoản Adobe.",
    trust: [
      { title: "Kích hoạt tài khoản", desc: "Gói được kích hoạt trên tài khoản Adobe.", icon: "bolt" },
      { title: "Bản quyền chính hãng", desc: "Thời hạn và phạm vi sử dụng được ghi rõ trước khi đặt.", icon: "check" },
      { title: "Thanh toán an toàn", desc: "QR / chuyển khoản thuận tiện.", icon: "lock" },
      { title: "Hỗ trợ kích hoạt", desc: "Gửi yêu cầu hỗ trợ ngay trong Tài khoản.", icon: "support" },
    ],
    stats: [
      { value: "Theo thời hạn", label: "Giá theo gói và kỳ hạn đã chọn", icon: "grid" },
      { value: "KEYON xử lý", label: "Đơn được kiểm tra trước khi bàn giao", icon: "shield" },
      { value: "Tài khoản Adobe", label: "Kích hoạt trên tài khoản của bạn", icon: "clock" },
      { value: "Hỗ trợ trong Tài khoản", label: "Hỗ trợ kích hoạt có lịch sử", icon: "headset" },
    ],
  },
  autodesk: {
    lead: "Gói Autodesk theo thời hạn thuê bao. Sau khi thanh toán, kích hoạt và quản lý trên tài khoản Autodesk.",
    seoDescription: "Mua gói Autodesk tại KEYON — xem thời hạn và kích hoạt trên tài khoản Autodesk.",
    trust: [
      { title: "Kích hoạt tài khoản", desc: "Gói được kích hoạt trên tài khoản Autodesk.", icon: "bolt" },
      { title: "Bản quyền chính hãng", desc: "Thời hạn và phạm vi sử dụng được ghi rõ trước khi đặt.", icon: "check" },
      { title: "Thanh toán an toàn", desc: "QR / chuyển khoản thuận tiện.", icon: "lock" },
      { title: "Hỗ trợ kích hoạt", desc: "Gửi yêu cầu hỗ trợ ngay trong Tài khoản.", icon: "support" },
    ],
    stats: [
      { value: "Theo thời hạn", label: "Giá theo gói và kỳ hạn đã chọn", icon: "grid" },
      { value: "KEYON xử lý", label: "Đơn được kiểm tra trước khi bàn giao", icon: "shield" },
      { value: "Tài khoản Autodesk", label: "Kích hoạt trên tài khoản của bạn", icon: "clock" },
      { value: "Hỗ trợ trong Tài khoản", label: "Hỗ trợ kích hoạt có lịch sử", icon: "headset" },
    ],
  },
  security: {
    lead: "Phần mềm bảo mật theo số thiết bị và thời hạn. Key được giao theo hình thức của gói đã chọn.",
    seoDescription: "Mua phần mềm bảo mật tại KEYON — xem số thiết bị, thời hạn và nhận key theo gói.",
    trust: SOFTWARE_TRUST,
    stats: SOFTWARE_STATS,
  },
  backup: {
    lead: "Gói backup theo workload, dung lượng và thời hạn. Sau khi thanh toán, KEYON gửi thông tin để kích hoạt subscription.",
    seoDescription: "Mua gói backup tại KEYON — xem workload, dung lượng, thời hạn và cách kích hoạt.",
    trust: [
      { title: "Kích hoạt subscription", desc: "Thông tin nhận gói được gửi sau khi đơn được xử lý.", icon: "bolt" },
      { title: "Phạm vi gói rõ", desc: "Workload, dung lượng và thời hạn ghi trên từng gói.", icon: "check" },
      { title: "Thanh toán an toàn", desc: "QR / chuyển khoản thuận tiện.", icon: "lock" },
      { title: "Hỗ trợ kích hoạt", desc: "Gửi yêu cầu hỗ trợ ngay trong Tài khoản.", icon: "support" },
    ],
    stats: [
      { value: "Theo gói", label: "Giá theo workload và thời hạn đã chọn", icon: "grid" },
      { value: "KEYON xử lý", label: "Đơn được kiểm tra trước khi bàn giao", icon: "shield" },
      { value: "Subscription", label: "Kích hoạt theo hướng dẫn kèm đơn", icon: "clock" },
      { value: "Hỗ trợ trong Tài khoản", label: "Hỗ trợ kích hoạt có lịch sử", icon: "headset" },
    ],
  },
  cloud: {
    lead: "Chọn VPS hoặc máy chủ, sau đó chọn vị trí, cấu hình và hệ điều hành. Thông tin truy cập được bàn giao sau khi đơn được xử lý.",
    seoDescription: "Mua VPS và máy chủ tại KEYON — xem cấu hình, thời hạn và hình thức bàn giao thông tin truy cập.",
    trust: [
      { title: "Bàn giao rõ", desc: "Thông tin truy cập gửi theo hình thức của gói.", icon: "bolt" },
      { title: "Cấu hình ghi trên gói", desc: "CPU, RAM, ổ đĩa và thời hạn được ghi trước khi đặt.", icon: "check" },
      { title: "Thanh toán an toàn", desc: "QR / chuyển khoản thuận tiện.", icon: "lock" },
      { title: "Hỗ trợ vận hành", desc: "Gửi yêu cầu hỗ trợ ngay trong Tài khoản.", icon: "support" },
    ],
    stats: [
      { value: "Theo thời hạn", label: "Giá theo gói và kỳ hạn đã chọn", icon: "grid" },
      { value: "KEYON xử lý", label: "Đơn được kiểm tra trước khi bàn giao", icon: "shield" },
      { value: "Thông tin truy cập", label: "Bàn giao theo hình thức của gói", icon: "clock" },
      { value: "Hỗ trợ trong Tài khoản", label: "Lịch sử hỗ trợ trong Tài khoản", icon: "headset" },
    ],
  },
  hosting: {
    lead: "Chọn gói Hosting theo dung lượng và nhu cầu website. Nhập tên miền khi đặt hàng; thông tin dịch vụ được bàn giao sau khi đơn được xử lý.",
    seoDescription: "Mua Hosting tại KEYON — xem gói website, thời hạn và hình thức bàn giao dịch vụ.",
    trust: [
      { title: "Bàn giao rõ", desc: "Thông tin dịch vụ gửi theo hình thức của gói.", icon: "bolt" },
      { title: "Gói ghi trên đơn", desc: "Dung lượng, website và thời hạn được ghi trước khi đặt.", icon: "check" },
      { title: "Thanh toán an toàn", desc: "QR / chuyển khoản thuận tiện.", icon: "lock" },
      { title: "Hỗ trợ vận hành", desc: "Gửi yêu cầu hỗ trợ ngay trong Tài khoản.", icon: "support" },
    ],
    stats: [
      { value: "Theo thời hạn", label: "Giá theo gói và kỳ hạn đã chọn", icon: "grid" },
      { value: "KEYON xử lý", label: "Đơn được kiểm tra trước khi bàn giao", icon: "shield" },
      { value: "Tên miền", label: "Nhập tên miền khi đặt gói Hosting", icon: "clock" },
      { value: "Hỗ trợ trong Tài khoản", label: "Lịch sử hỗ trợ trong Tài khoản", icon: "headset" },
    ],
  },
  other: {
    lead: "Sản phẩm bản quyền và dịch vụ số trên KEYON — xem giá, thời hạn và hình thức nhận theo từng gói.",
    seoDescription: "Xem giá, thời hạn và hình thức nhận của sản phẩm trên KEYON.",
    trust: SOFTWARE_TRUST,
    stats: SOFTWARE_STATS,
  },
};

export function shopCategoryCopy(category: string | undefined): ShopCategoryCopy {
  if (category && category in COPY) return COPY[category as ShopCategoryId | "all"];
  return COPY.all;
}

export const CATEGORY_INDEX_LEAD =
  "Chọn nhóm sản phẩm trên KEYON — xem giá, thời hạn và hình thức nhận theo từng gói.";

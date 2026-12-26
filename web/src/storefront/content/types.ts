/**
 * CMS-shaped content types for storefront Home.
 * Replace fixture with CMS/API later — keep this contract.
 */

export type NavItem = {
  label: string;
  href: string;
};

export type HomeHeroTrustItem = {
  title: string;
  description: string;
};

export type HomeHero = {
  visible: boolean;
  badge?: string;
  title: string;
  titleAccent?: string;
  subtitle: string;
  ctaLabel: string;
  ctaHref: string;
  secondaryCtaLabel?: string;
  secondaryCtaHref?: string;
  trustItems?: HomeHeroTrustItem[];
};

/** Key / Tài khoản / Kích hoạt — customer-facing receive type (not INSTANT/MANUAL) */
export type ReceiveKind = "key" | "account" | "activation";

export type FeaturedProduct = {
  id: string;
  brandName: string;
  productName: string;
  packageName: string;
  priceVnd: number;
  /** Customer-facing receive type label */
  receiveLabel: string;
  receiveKind: ReceiveKind;
  /** Optional delivery timing line — never raw INSTANT/MANUAL */
  deliveryLabel?: string;
  /** Product mark for card art fallback */
  mark?: "windows" | "office" | "defender" | "adobe" | "security" | "server" | "generic";
  /** Optional box / cover image */
  imageUrl?: string;
  /** Average rating 0–5 when real reviews exist — omit to hide stars */
  rating?: number;
  reviewCount?: number;
  /** CTA on featured card — default “Thanh toán ngay” */
  ctaLabel?: string;
  href: string;
};

export type ValueProp = {
  id: string;
  title: string;
  description: string;
};

export type HowItWorksStep = {
  id: string;
  title: string;
  description: string;
};

export type CategoryIconKey =
  | "windows"
  | "office"
  | "adobe"
  | "cloud"
  | "hosting"
  | "security"
  | "autodesk"
  | "backup"
  | "other";

export type CategoryItem = {
  id: string;
  title: string;
  /** e.g. "18 sản phẩm" or "Xem thêm" */
  countLabel: string;
  href: string;
  /** SVG fallback key when iconUrl missing */
  icon: CategoryIconKey;
  /** Uploaded / CDN icon — preferred over SVG */
  iconUrl?: string;
  /** Glow / accent color override */
  accentColor?: string;
};

export type WhyItem = {
  id: string;
  title: string;
  description: string;
  icon: "shield" | "bolt" | "price" | "card" | "support" | "refund";
};

export type SolutionItem = {
  id: string;
  title: string;
  description: string;
  href: string;
  art: "bars" | "trend" | "shield" | "stack" | "cloud" | "backup";
};

export type NewsItem = {
  id: string;
  title: string;
  excerpt: string;
  dateLabel: string;
  href: string;
  imageUrl?: string;
  imageAlt?: string;
  tag?: string;
  tagTone?: "win" | "ms" | "sec" | "adobe";
};

export type FaqItem = {
  id: string;
  question: string;
  answer: string;
  category?: string;
  /** From CMS showOnHome — used as “Câu hỏi hay gặp” on /faq */
  popular?: boolean;
};

export type FooterColumn = {
  title: string;
  links: NavItem[];
};

export type PartnerItem = {
  id: string;
  name: string;
  /** Optional uploaded logo (`/uploads/...`) */
  logoUrl?: string;
  /** Brand accent for built-in / text mark */
  brandColor?: string;
  href?: string;
  visible?: boolean;
};

export type HomeContent = {
  navigation: NavItem[];
  /** Header brand — from CMS · Điều hướng */
  brand: {
    logoUrl?: string;
    brandName: string;
    tagline: string;
  };
  hero: HomeHero;
  partners: {
    title: string;
    subtitle?: string;
    badges: string[];
    items: PartnerItem[];
  };
  categories: {
    visible: boolean;
    title: string;
    viewAllHref: string;
    viewAllLabel: string;
    items: CategoryItem[];
  };
  /** @deprecated Prefer why — kept for CMS overlay compat */
  valueProps: {
    visible: boolean;
    items: ValueProp[];
  };
  /** @deprecated Prefer why — kept for CMS overlay compat */
  howItWorks: {
    visible: boolean;
    title: string;
    subtitle?: string;
    steps: HowItWorksStep[];
  };
  featured: {
    visible: boolean;
    title: string;
    subtitle?: string;
    viewAllHref: string;
    viewAllLabel: string;
    items: FeaturedProduct[];
  };
  why: {
    visible: boolean;
    title: string;
    subtitle: string;
    ctaLabel: string;
    ctaHref: string;
    items: WhyItem[];
    /** Square column (col 3) — from CMS banner.json */
    sideBanner?: {
      title: string;
      ctaLabel: string;
      ctaHref: string;
      imageUrl: string;
      visible: boolean;
    };
  };
  solutions: {
    visible: boolean;
    title: string;
    subtitle?: string;
    kicker?: string;
    ctaLabel?: string;
    ctaHref?: string;
    secondaryCtaLabel?: string;
    secondaryCtaHref?: string;
    items: SolutionItem[];
  };
  news: {
    visible: boolean;
    title: string;
    subtitle?: string;
    viewAllHref: string;
    viewAllLabel: string;
    items: NewsItem[];
  };
  /** FAQ marked showOnHome in CMS */
  faqHome?: {
    visible: boolean;
    title: string;
    items: FaqItem[];
  };
  ctaBanner: {
    visible: boolean;
    title: string;
    subtitle: string;
    ctaLabel: string;
    ctaHref: string;
  };
  footer: {
    logoUrl?: string;
    brandName: string;
    blurb: string;
    companyInfo?: {
      companyName: string;
      address: string;
      taxCode: string;
      phone: string;
      email: string;
    };
    columns: FooterColumn[];
    copyright: string;
    socialLinks?: {
      network:
        | "facebook"
        | "youtube"
        | "linkedin"
        | "zalo"
        | "tiktok"
        | "instagram"
        | "x";
      href: string;
      label?: string;
    }[];
    /** @deprecated Bottom bar no longer shows policy links */
    legalLinks?: NavItem[];
    contactLines?: string[];
    supportEmail?: string;
    bctVisible?: boolean;
    bctHref?: string;
    bctImageUrl?: string;
    bctAlt?: string;
    dmcaVisible?: boolean;
    dmcaHref?: string;
    dmcaImageUrl?: string;
    dmcaAlt?: string;
  };
};

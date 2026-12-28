import type { ShopCategoryId, ShopProduct } from "@/storefront/components/shop/types";
import type { ReceiveKind } from "@/storefront/content/types";
import type { resolveLicensePresentation } from "@/storefront/lib/license-catalog";
import type { OfferingProfile } from "@/storefront/lib/offering-profile";
import type { PdpMode } from "@/storefront/lib/pdp-mode";

export type PdpVariantOption = {
  id: string;
  /** Variant SKU — used for per-SKU quantity rules (volume tiers). */
  sku?: string | null;
  name: string;
  priceVnd: number;
  compareAtPriceVnd?: number;
  discountPercent?: number;
  deliveryLabel: string;
  receiveLabel: string;
  receiveKind: ReceiveKind;
  slaPromise?: string | null;
  canBuy: boolean;
  fulfillmentInstant: boolean;
  /** AVAILABLE Instant keys. Null when the variant is not Instant or inventory is unknown. */
  instantAvailable?: number | null;
  /** Raw fulfillment strategy — used by resolvePdpMode (E1). */
  fulfillmentStrategy?: string | null;
  /** Raw sales motion — used by resolvePdpMode (E1). */
  salesMotion?: string | null;
  quoteRequired?: boolean;
  licenseChannel?: string | null;
  licenseTerm?: string | null;
  seatsLabel?: string | null;
  regionCode?: string | null;
  activationMethod?: string | null;
  planSpecs: { label: string; value: string }[];
  planSummary?: string | null;
  planFit?: string | null;
};

export type PdpLicenseDefaults = {
  licenseChannelDefault?: string | null;
  licenseTermDefault?: string | null;
  seatsDefault?: string | null;
  activationMethodDefault?: string | null;
  platforms?: unknown;
  language?: string | null;
  transferPolicy?: string | null;
  upgradePolicy?: string | null;
  accountRequired?: string | null;
};

export type PdpLicensePresentation = ReturnType<typeof resolveLicensePresentation>;

export type PdpProductData = {
  slug: string;
  name: string;
  description: string;
  /** Lead under title when set in admin */
  shortDescription?: string;
  brandName: string;
  categoryId: ShopCategoryId;
  categoryLabel: string;
  /** Null/undefined = không hiện social proof giả */
  rating?: number | null;
  reviewCount?: number | null;
  soldCount?: number | null;
  mark?: ShopProduct["mark"];
  /** Gallery URLs from CMS (main + thumbs). Empty → demo art. */
  galleryUrls: string[];
  imageUrl?: string | null;
  variants: PdpVariantOption[];
  initialVariantId: string;
  features: string[];
  specs: { label: string; value: string }[];
  systemSpecs: { label: string; value: string }[];
  licenseDefaults: PdpLicenseDefaults;
  /** Rich HTML for «Hướng dẫn sử dụng» tab (empty → empty state) */
  usageGuideHtml: string;
  offeringProfile: OfferingProfile;
  /**
   * Presentation mode for the initial/selected variant at load time (E1).
   * Client re-resolves when the shopper changes variant.
   */
  pdpMode: PdpMode;
  faqs: { id: string; question: string; answer: string }[];
  related: ShopProduct[];
  defaultEmail: string;
  loggedIn: boolean;
  /** Same-brand security editions for the comparison table. Omitted outside the security template. */
  securityCompare?: SecurityEditionCompare | null;
  /** Windows desktop or Server editions for the OS comparison table. */
  windowsCompare?: SecurityEditionCompare | null;
  /** Microsoft 365 and Office products for the office comparison table. */
  officeCompare?: SecurityEditionCompare | null;
  /** Adobe Creative or Autodesk products for the creative comparison table. */
  creativeCompare?: SecurityEditionCompare | null;
  /** Backup & Storage products for the category comparison table. */
  backupCompare?: SecurityEditionCompare | null;
  /** VPS and server products for the cloud category comparison table. */
  cloudCompare?: SecurityEditionCompare | null;
  /** Verified VPS offer for the selected catalog. Omitted when the SKU is not sellable. */
  cloudOffer?: {
    datacenter: string;
    datacenterLabel: string;
    osImages: string[];
    regions: Array<{ code: string; label: string; available: boolean }>;
    regionsLive: boolean;
  } | null;
  /** Region choices for cloud products sold by consultation. */
  cloudRegions?: {
    regions: Array<{ code: string; label: string; available: boolean }>;
    regionsLive: boolean;
    consult: boolean;
  } | null;
};

export type SecurityEditionCompare = {
  columns: Array<{
    slug: string;
    name: string;
    featured: boolean;
    href: string;
    features: string[];
  }>;
  rows: Array<{
    label: string;
    values: Array<string | boolean | null>;
  }>;
  sharedFacts?: string[];
};

export type PdpTabId =
  | "description"
  | "details"
  | "guide"
  | "reviews"
  | "faq";

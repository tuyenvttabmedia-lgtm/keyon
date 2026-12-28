import "server-only";

import { prisma } from "@/lib/db";
import { CLOUDOPS_VN_PRODUCT_SLUGS, parseCloudOpsVnPublicSku } from "@/lib/cloudops-vn-public";
import { parseSpecRows, parseStringList } from "@/storefront/lib/product-cms";
import {
  cloudBandwidth,
  cloudCpu,
  cloudPlanName,
  cloudRam,
  cloudStorage,
  localizeCloudSpecRow,
} from "@/storefront/lib/cloud-pdp";

export type CloudBuyServiceId = "linux" | "windows" | "dedicated";

export type CloudBuyPlan = {
  key: string;
  cpu: string;
  ram: string;
  storage: string;
  bandwidth: string;
  priceVnd: number;
  href: string;
};

export type CloudBuyLocation = {
  id: string;
  label: string;
  plans: CloudBuyPlan[];
};

export type CloudBuyService = {
  id: CloudBuyServiceId;
  title: string;
  summary: string;
  points: string[];
  cta: string;
  imageUrl: string | null;
  locations: CloudBuyLocation[];
};

const INTL_VPS_LOCATIONS = [
  { id: "sgp", label: "Singapore", code: "SGP" },
  { id: "ynm", label: "Mumbai", code: "YNM" },
  { id: "syd", label: "Sydney", code: "SYD" },
] as const;

const DEDICATED_LOCATIONS = [
  { id: "ynm", label: "Mumbai", code: "ynm" },
  { id: "sgp", label: "Singapore", code: "sgp" },
  { id: "syd", label: "Sydney", code: "syd" },
] as const;

function monthlyPrice(variants: Array<{ licenseTerm: string | null; priceVnd: number }>) {
  const monthly = variants.find((row) => row.licenseTerm === "1_MONTH");
  return (monthly ?? variants.slice().sort((a, b) => a.priceVnd - b.priceVnd)[0])?.priceVnd ?? 0;
}

function planRows(
  variants: Array<{
    name: string;
    sku: string;
    licenseTerm: string | null;
    priceVnd: number;
    planSpecs: unknown;
  }>,
  hrefFor: (planKey: string) => string,
) {
  const groups = new Map<string, typeof variants>();
  for (const variant of variants) {
    const vn = parseCloudOpsVnPublicSku(variant.sku);
    const key = vn?.plan.key ?? cloudPlanName(variant.name);
    groups.set(key, [...(groups.get(key) ?? []), variant]);
  }
  return [...groups.entries()]
    .map(([key, rows]) => {
      const sample = rows.slice().sort((a, b) => a.priceVnd - b.priceVnd)[0]!;
      const specs = parseSpecRows(sample.planSpecs).map((row) => localizeCloudSpecRow(row));
      const vn = parseCloudOpsVnPublicSku(sample.sku);
      return {
        key,
        cpu: vn ? `${vn.plan.vcpu} vCPU` : cloudCpu(specs),
        ram: vn ? `${vn.plan.ramGb} GB` : cloudRam(specs),
        storage: vn ? `${vn.plan.diskGb} GB` : cloudStorage(specs),
        bandwidth: cloudBandwidth(specs),
        priceVnd: monthlyPrice(rows),
        href: hrefFor(key),
        rank: vn?.plan.index ?? Number(key.replace(/\D/g, "") || 99),
      };
    })
    .filter((row) => row.priceVnd > 0)
    .sort((a, b) => a.rank - b.rank)
    .map((row) => ({
      key: row.key,
      cpu: row.cpu,
      ram: row.ram,
      storage: row.storage,
      bandwidth: row.bandwidth,
      priceVnd: row.priceVnd,
      href: row.href,
    }));
}

async function productBundle(slug: string) {
  const product = await prisma.product.findUnique({
    where: { slug },
    include: { variants: { where: { active: true }, orderBy: { priceVnd: "asc" } } },
  });
  if (!product?.active || product.variants.length === 0) return null;
  const gallery = parseStringList(product.galleryUrls);
  return {
    imageUrl: gallery[0] ?? product.ogImageUrl ?? null,
    variants: product.variants,
  };
}

export async function loadCloudBuyCatalog(): Promise<CloudBuyService[]> {
  const [linuxIntl, linuxVn, windowsIntl, windowsVn, dedicated] = await Promise.all([
    productBundle("cloud-server"),
    productBundle(CLOUDOPS_VN_PRODUCT_SLUGS.linux),
    productBundle("vps-windows"),
    productBundle(CLOUDOPS_VN_PRODUCT_SLUGS.windows),
    productBundle("dedicated-server"),
  ]);

  const services: CloudBuyService[] = [];

  if (linuxIntl || linuxVn) {
    const locations: CloudBuyLocation[] = [];
    if (linuxVn) {
      locations.push({
        id: "vn",
        label: "Việt Nam",
        plans: planRows(linuxVn.variants, (key) => `/products/${CLOUDOPS_VN_PRODUCT_SLUGS.linux}/configure?plan=${encodeURIComponent(key)}`),
      });
    }
    if (linuxIntl) {
      for (const location of INTL_VPS_LOCATIONS) {
        locations.push({
          id: location.id,
          label: location.label,
          plans: planRows(
            linuxIntl.variants,
            (key) => `/products/cloud-server/configure?plan=${encodeURIComponent(key)}&region=${location.code}`,
          ),
        });
      }
    }
    services.push({
      id: "linux",
      title: "VPS Linux",
      summary: "Máy chủ ảo Linux để chạy website, ứng dụng và dịch vụ. Bạn tự quản trị hệ điều hành.",
      points: ["Ubuntu, Debian và các hệ điều hành Linux theo gói", "Đặt tại Việt Nam hoặc khu vực quốc tế", "Giá đã gồm VAT, ghi theo thời hạn"],
      cta: "Mua VPS Linux",
      imageUrl: linuxIntl?.imageUrl ?? linuxVn?.imageUrl ?? null,
      locations: locations.filter((location) => location.plans.length > 0),
    });
  }

  if (windowsIntl || windowsVn) {
    const locations: CloudBuyLocation[] = [];
    if (windowsVn) {
      locations.push({
        id: "vn",
        label: "Việt Nam",
        plans: planRows(windowsVn.variants, (key) => `/products/${CLOUDOPS_VN_PRODUCT_SLUGS.windows}/configure?plan=${encodeURIComponent(key)}`),
      });
    }
    if (windowsIntl) {
      for (const location of INTL_VPS_LOCATIONS) {
        locations.push({
          id: location.id,
          label: location.label,
          plans: planRows(
            windowsIntl.variants,
            (key) => `/products/vps-windows/configure?plan=${encodeURIComponent(key)}&region=${location.code}`,
          ),
        });
      }
    }
    services.push({
      id: "windows",
      title: "VPS Windows",
      summary: "Máy chủ ảo Windows Server để chạy ứng dụng, IIS và phần mềm doanh nghiệp.",
      points: ["Windows Server theo gói đã chọn", "Việt Nam từ gói hỗ trợ Windows, quốc tế từ VPS-2", "Giá đã gồm VAT, ghi theo thời hạn"],
      cta: "Mua VPS Windows",
      imageUrl: windowsIntl?.imageUrl ?? windowsVn?.imageUrl ?? null,
      locations: locations.filter((location) => location.plans.length > 0),
    });
  }

  if (dedicated) {
    services.push({
      id: "dedicated",
      title: "Dedicated Server",
      summary: "Máy chủ riêng với CPU, RAM và ổ cứng theo gói. Phù hợp khi cần tài nguyên dành riêng.",
      points: ["Cấu hình ghi trên từng gói", "Đặt tại Mumbai, Singapore hoặc Sydney", "Hệ điều hành chọn ở bước cấu hình"],
      cta: "Mua Dedicated Server",
      imageUrl: dedicated.imageUrl,
      locations: DEDICATED_LOCATIONS.map((location) => ({
        id: location.id,
        label: location.label,
        plans: planRows(
          dedicated.variants,
          (key) => `/products/dedicated-server/configure?plan=${encodeURIComponent(key)}&region=${location.code}`,
        ),
      })).filter((location) => location.plans.length > 0),
    });
  }

  return services;
}

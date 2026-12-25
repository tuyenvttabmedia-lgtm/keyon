import { HardDrive, Server, ShoppingCart } from "lucide-react";
import { requirePortalPage } from "../portal-gate";
import { loadPortalBuyPlans } from "@/server/cloudops/portal-buy";
import { loadHostingCatalog } from "@/server/cloudops/hosting-catalog";
import { CARD_META_CLASS, CARD_PRICE_CLASS, CARD_TITLE_CLASS, CTA_COMPACT_CLASS, SECTION_LEAD_CLASS } from "@/storefront/typography";
import { CARD_PORTAL } from "@/storefront/effects";
import { PortalKpi, PortalPageHeader } from "../portal-ui";

export const dynamic = "force-dynamic";

export default async function VpsBuyPage() {
  const { storefront } = await requirePortalPage();
  const plans = await loadPortalBuyPlans();
  const hostingPlans = await loadHostingCatalog();
  const productSlug = plans[0]?.hrefSlug || "cloud-server";
  return (
    <div className="space-y-5">
      <PortalPageHeader
        icon={ShoppingCart}
        title="Đặt mua dịch vụ"
        lead="Chọn thời hạn VPS đang mở bán. Cấu hình hệ điều hành và thanh toán thực hiện trên trang sản phẩm KEYON."
        action={{ href: `${storefront}/products/${productSlug}`, label: "Mở trang sản phẩm", external: true }}
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <PortalKpi icon={Server} tone="bg-sky-50 text-sky-700" label="Gói VPS đang bán" value={plans.length} />
        <PortalKpi icon={ShoppingCart} tone="bg-emerald-50 text-emerald-700" label="Đặt hàng" value="Trên KEYON" />
        <PortalKpi icon={HardDrive} tone="bg-amber-50 text-amber-700" label="Gói Web Hosting" value={hostingPlans.length} />
        <PortalKpi icon={Server} tone="bg-violet-50 text-violet-700" label="Public Cloud" value="Chưa mở" />
      </div>
      {plans.length === 0 ? (
        <section className={CARD_PORTAL}>
          <p className={CARD_TITLE_CLASS}>Chưa có gói VPS để đặt mua</p>
          <p className={`mt-2 ${SECTION_LEAD_CLASS}`}>Khi gói VPS được mở bán, thời hạn và giá sẽ hiện tại đây.</p>
        </section>
      ) : (
        <div className="grid gap-3 lg:grid-cols-3">
          {plans.map((plan) => (
            <section key={plan.sku} className={CARD_PORTAL}>
              <h2 className={CARD_TITLE_CLASS}>{plan.name}</h2>
              <p className={`mt-1 ${CARD_META_CLASS}`}>{plan.termLabel}</p>
              <p className={`mt-3 ${CARD_PRICE_CLASS}`}>{plan.priceVnd.toLocaleString("vi-VN")} ₫</p>
              {plan.fit ? <p className={`mt-2 ${CARD_META_CLASS}`}>{plan.fit}</p> : null}
              <a
                href={`${storefront}/products/${plan.hrefSlug}`}
                className={`mt-4 inline-flex h-10 items-center rounded-xl bg-accent px-3 text-white ${CTA_COMPACT_CLASS}`}
              >
                Chọn thời hạn này
              </a>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

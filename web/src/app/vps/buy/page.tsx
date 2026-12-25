import { HardDrive, Server, ShoppingCart } from "lucide-react";
import { requirePortalPage } from "../portal-gate";
import { loadPortalBuyPlans } from "@/server/cloudops/portal-buy";
import { loadHostingCatalog } from "@/server/cloudops/hosting-catalog";
import { CARD_META_CLASS, CARD_PRICE_CLASS, CARD_TITLE_CLASS, CTA_COMPACT_CLASS, SECTION_LEAD_CLASS } from "@/storefront/typography";
import { CARD_PORTAL } from "@/storefront/effects";
import { portalProductHref, portalQueryMatch } from "@/lib/portal-copy";
import { PortalKpi, PortalPageHeader } from "../portal-ui";

export const dynamic = "force-dynamic";

export default async function VpsBuyPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { storefront } = await requirePortalPage();
  const query = ((await searchParams).q ?? "").trim();
  const allPlans = await loadPortalBuyPlans();
  const hostingCatalog = await loadHostingCatalog();
  const hostingPlans = hostingCatalog.flatMap((product) =>
    product.plans.map((plan) => {
      const price = plan.variants.find((row) => row.term === "1_MONTH") ?? plan.variants[0];
      return {
        key: plan.key,
        name: plan.name,
        slug: product.slug,
        variantId: price?.id ?? "",
        fit: plan.fit || plan.summary,
        spec: plan.specs.map((spec) => `${spec.label}: ${spec.value}`).join(" · "),
        priceVnd: price?.priceVnd ?? 0,
        termLabel: price?.termLabel ?? "Theo gói",
      };
    }),
  );
  const plans = allPlans.filter((plan) => portalQueryMatch(query, plan.name, plan.sku, plan.termLabel, plan.spec, plan.fit));
  const visibleHosting = hostingPlans.filter((plan) => portalQueryMatch(query, plan.name, plan.fit, plan.spec, plan.termLabel));
  const productSlug = allPlans[0]?.hrefSlug || "cloud-server";
  return (
    <div className="space-y-5">
      <PortalPageHeader
        icon={ShoppingCart}
        title="Đặt mua dịch vụ"
        lead="Chọn gói đang mở bán. Cấu hình, thời hạn và thanh toán hoàn tất trên trang sản phẩm KEYON."
        action={{ href: portalProductHref(storefront, productSlug, allPlans[0]?.variantId), label: "Mở trang VPS", external: true }}
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <PortalKpi icon={Server} tone="bg-sky-50 text-sky-700" label="Gói VPS đang bán" value={allPlans.length} />
        <PortalKpi icon={ShoppingCart} tone="bg-emerald-50 text-emerald-700" label="Đặt hàng" value="Trên KEYON" />
        <PortalKpi icon={HardDrive} tone="bg-amber-50 text-amber-700" label="Gói Web Hosting" value={hostingPlans.length} />
        <PortalKpi icon={Server} tone="bg-violet-50 text-violet-700" label="Public Cloud" value="Chưa khả dụng" />
      </div>
      <section className="space-y-3">
        <h2 className={CARD_TITLE_CLASS}>Máy chủ VPS</h2>
        {allPlans.length === 0 ? (
          <section className={CARD_PORTAL}>
            <p className={CARD_TITLE_CLASS}>Chưa có gói VPS để đặt mua</p>
            <p className={`mt-2 ${SECTION_LEAD_CLASS}`}>Khi gói VPS được mở bán, thời hạn và giá sẽ hiện tại đây.</p>
          </section>
        ) : plans.length === 0 ? (
          <section className={CARD_PORTAL}>
            <p className={CARD_TITLE_CLASS}>Không có gói VPS khớp từ khóa</p>
            <p className={`mt-2 ${SECTION_LEAD_CLASS}`}>Thử lại với tên gói hoặc thời hạn khác.</p>
          </section>
        ) : (
          <div className="grid gap-3 lg:grid-cols-3">
            {plans.map((plan) => (
              <section key={plan.sku} className={CARD_PORTAL}>
                <h3 className={CARD_TITLE_CLASS}>{plan.name}</h3>
                <p className={`mt-1 ${CARD_META_CLASS}`}>{plan.termLabel}</p>
                {plan.spec ? <p className={`mt-2 ${CARD_META_CLASS}`}>{plan.spec}</p> : null}
                <p className={`mt-3 ${CARD_PRICE_CLASS}`}>{plan.priceVnd.toLocaleString("vi-VN")} ₫</p>
                {plan.fit ? <p className={`mt-2 ${CARD_META_CLASS}`}>{plan.fit}</p> : null}
                <a
                  href={portalProductHref(storefront, plan.hrefSlug, plan.variantId)}
                  className={`mt-4 inline-flex h-10 items-center rounded-xl bg-accent px-3 text-white ${CTA_COMPACT_CLASS}`}
                >
                  Chọn thời hạn này
                </a>
              </section>
            ))}
          </div>
        )}
      </section>
      <section className="space-y-3">
        <h2 className={CARD_TITLE_CLASS}>Web Hosting</h2>
        {hostingPlans.length === 0 ? (
          <section className={CARD_PORTAL}>
            <p className={CARD_TITLE_CLASS}>Chưa có gói Hosting để đặt mua</p>
            <p className={`mt-2 ${SECTION_LEAD_CLASS}`}>Khi gói Hosting được mở bán, giá và cấu hình sẽ hiện tại đây.</p>
          </section>
        ) : visibleHosting.length === 0 ? (
          <section className={CARD_PORTAL}>
            <p className={CARD_TITLE_CLASS}>Không có gói Hosting khớp từ khóa</p>
            <p className={`mt-2 ${SECTION_LEAD_CLASS}`}>Thử lại với tên gói khác.</p>
          </section>
        ) : (
          <div className="grid gap-3 lg:grid-cols-3">
            {visibleHosting.map((plan) => (
              <section key={plan.key} className={CARD_PORTAL}>
                <h3 className={CARD_TITLE_CLASS}>{plan.name}</h3>
                <p className={`mt-1 ${CARD_META_CLASS}`}>{plan.termLabel}</p>
                {plan.spec ? <p className={`mt-2 ${CARD_META_CLASS}`}>{plan.spec}</p> : null}
                <p className={`mt-3 ${CARD_PRICE_CLASS}`}>{plan.priceVnd.toLocaleString("vi-VN")} ₫</p>
                {plan.fit ? <p className={`mt-2 ${CARD_META_CLASS}`}>{plan.fit}</p> : null}
                <a
                  href={portalProductHref(storefront, plan.slug, plan.variantId)}
                  className={`mt-4 inline-flex h-10 items-center rounded-xl bg-accent px-3 text-white ${CTA_COMPACT_CLASS}`}
                >
                  Chọn gói này
                </a>
              </section>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

import Link from "next/link";
import { HardDrive, Server, ShoppingCart } from "lucide-react";
import { requirePortalPage } from "../portal-gate";
import { loadPortalBuyPlans } from "@/server/cloudops/portal-buy";
import { loadHostingCatalog } from "@/server/cloudops/hosting-catalog";
import { loadPortalCatalogOffers } from "@/server/cloudops/portal-account";
import { CARD_META_CLASS, CARD_PRICE_CLASS, CARD_TITLE_CLASS, CTA_COMPACT_CLASS, LINK_ACCENT_CLASS, SECTION_LEAD_CLASS } from "@/storefront/typography";
import { CARD_PORTAL } from "@/storefront/effects";
import { portalConfigureHref, portalProductHref, portalQueryMatch } from "@/lib/portal-copy";
import { isCloudOpsDedicatedSku, isCloudOpsHostingSku } from "@/lib/cloudops-order";
import { PortalKpi, PortalPageHeader } from "../portal-ui";

export const dynamic = "force-dynamic";

export default async function VpsBuyPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { storefront } = await requirePortalPage();
  const query = ((await searchParams).q ?? "").trim();
  const [allPlans, hostingCatalog, domainOffers, sslOffers] = await Promise.all([
    loadPortalBuyPlans(),
    loadHostingCatalog(),
    loadPortalCatalogOffers("domain"),
    loadPortalCatalogOffers("ssl"),
  ]);
  const hostingPlans = hostingCatalog.flatMap((product) =>
    product.plans.map((plan) => {
      const price = plan.variants.find((row) => row.term === "1_MONTH") ?? plan.variants[0];
      return {
        key: plan.key,
        name: plan.name,
        slug: product.slug,
        variantId: price?.id ?? "",
        sku: price?.sku ?? "",
        fit: plan.fit || plan.summary,
        spec: plan.specs.map((spec) => `${spec.label}: ${spec.value}`).join(" · "),
        priceVnd: price?.priceVnd ?? 0,
        termLabel: price?.termLabel ?? "Theo gói",
      };
    }),
  );
  const vpsPlans = allPlans.filter((plan) => !isCloudOpsDedicatedSku(plan.sku) && !isCloudOpsHostingSku(plan.sku));
  const dedicatedPlans = allPlans.filter((plan) => isCloudOpsDedicatedSku(plan.sku));
  const plans = vpsPlans.filter((plan) => portalQueryMatch(query, plan.name, plan.sku, plan.termLabel, plan.spec, plan.fit));
  const visibleDedicated = dedicatedPlans.filter((plan) => portalQueryMatch(query, plan.name, plan.sku, plan.termLabel, plan.spec, plan.fit));
  const visibleHosting = hostingPlans.filter((plan) => portalQueryMatch(query, plan.name, plan.sku, plan.fit, plan.spec, plan.termLabel));
  const visibleDomains = domainOffers.filter((offer) => portalQueryMatch(query, offer.name, offer.slug, offer.sku));
  const visibleSsl = sslOffers.filter((offer) => portalQueryMatch(query, offer.name, offer.slug, offer.sku));
  const productSlug = vpsPlans[0]?.hrefSlug || "cloud-server";
  return (
    <div className="space-y-5">
      <PortalPageHeader
        icon={ShoppingCart}
        title="Mua thêm dịch vụ"
        lead="Chọn VPS, Dedicated Server hoặc Web Hosting. Cấu hình và thanh toán hoàn tất trên KEYON."
        action={{ href: portalProductHref(storefront, productSlug), label: "Mở trang VPS", external: true }}
      />
      <div className="grid gap-3 sm:grid-cols-3">
        <PortalKpi icon={Server} tone="bg-sky-50 text-sky-700" label="Gói VPS đang bán" value={vpsPlans.length} />
        <PortalKpi icon={Server} tone="bg-violet-50 text-violet-700" label="Gói Dedicated đang bán" value={dedicatedPlans.length} />
        <PortalKpi icon={HardDrive} tone="bg-emerald-50 text-emerald-700" label="Gói Web Hosting" value={hostingPlans.length} />
      </div>
      <section className="space-y-3">
        <h2 className={CARD_TITLE_CLASS}>VPS Linux & Windows</h2>
        {vpsPlans.length === 0 ? (
          <section className={CARD_PORTAL}>
            <p className={CARD_TITLE_CLASS}>Chưa có gói VPS để đặt mua</p>
            <p className={`mt-2 ${SECTION_LEAD_CLASS}`}>Khi gói VPS được mở bán, thời hạn và giá sẽ hiện tại đây.</p>
            <BuySupportLinks />
          </section>
        ) : plans.length === 0 ? (
          <section className={CARD_PORTAL}>
            <p className={CARD_TITLE_CLASS}>Không có gói VPS khớp từ khóa</p>
            <p className={`mt-2 ${SECTION_LEAD_CLASS}`}>Thử lại với tên gói, mã gói hoặc thời hạn khác.</p>
            <Link href="/buy" className={`mt-4 inline-flex ${LINK_ACCENT_CLASS}`}>
              Xem tất cả gói
            </Link>
          </section>
        ) : (
          <div className="grid gap-3 lg:grid-cols-3">
            {plans.map((plan) => (
              <section key={plan.sku} className={CARD_PORTAL}>
                <h3 className={CARD_TITLE_CLASS}>{plan.name}</h3>
                <p className={`mt-1 ${CARD_META_CLASS}`}>{plan.termLabel}</p>
                <p className={CARD_META_CLASS}>Mã gói {plan.sku}</p>
                {plan.spec ? <p className={`mt-2 ${CARD_META_CLASS}`}>{plan.spec}</p> : null}
                <p className={`mt-3 ${CARD_PRICE_CLASS}`}>{plan.priceVnd.toLocaleString("vi-VN")} ₫</p>
                {plan.fit ? <p className={`mt-2 ${CARD_META_CLASS}`}>{plan.fit}</p> : null}
                <a
                  href={portalConfigureHref(storefront, plan.hrefSlug, plan.planKey, plan.variantId)}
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
        <h2 className={CARD_TITLE_CLASS}>Dedicated Server</h2>
        {dedicatedPlans.length === 0 ? (
          <section className={CARD_PORTAL}>
            <p className={CARD_TITLE_CLASS}>Chưa có gói Dedicated Server để đặt mua</p>
            <p className={`mt-2 ${SECTION_LEAD_CLASS}`}>Khi gói Dedicated Server được mở bán, thời hạn và giá sẽ hiện tại đây.</p>
            <BuySupportLinks />
          </section>
        ) : visibleDedicated.length === 0 ? (
          <section className={CARD_PORTAL}>
            <p className={CARD_TITLE_CLASS}>Không có gói Dedicated Server khớp từ khóa</p>
            <p className={`mt-2 ${SECTION_LEAD_CLASS}`}>Thử lại với tên gói, mã gói hoặc thời hạn khác.</p>
            <Link href="/buy" className={`mt-4 inline-flex ${LINK_ACCENT_CLASS}`}>
              Xem tất cả gói
            </Link>
          </section>
        ) : (
          <div className="grid gap-3 lg:grid-cols-3">
            {visibleDedicated.map((plan) => (
              <section key={plan.sku} className={CARD_PORTAL}>
                <h3 className={CARD_TITLE_CLASS}>{plan.name}</h3>
                <p className={`mt-1 ${CARD_META_CLASS}`}>{plan.termLabel}</p>
                <p className={CARD_META_CLASS}>Mã gói {plan.sku}</p>
                {plan.spec ? <p className={`mt-2 ${CARD_META_CLASS}`}>{plan.spec}</p> : null}
                <p className={`mt-3 ${CARD_PRICE_CLASS}`}>{plan.priceVnd.toLocaleString("vi-VN")} ₫</p>
                {plan.fit ? <p className={`mt-2 ${CARD_META_CLASS}`}>{plan.fit}</p> : null}
                <a
                  href={portalConfigureHref(storefront, plan.hrefSlug, plan.planKey, plan.variantId)}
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
            <BuySupportLinks />
          </section>
        ) : visibleHosting.length === 0 ? (
          <section className={CARD_PORTAL}>
            <p className={CARD_TITLE_CLASS}>Không có gói Hosting khớp từ khóa</p>
            <p className={`mt-2 ${SECTION_LEAD_CLASS}`}>Thử lại với tên gói hoặc mã gói khác.</p>
            <Link href="/buy" className={`mt-4 inline-flex ${LINK_ACCENT_CLASS}`}>
              Xem tất cả gói
            </Link>
          </section>
        ) : (
          <div className="grid gap-3 lg:grid-cols-3">
            {visibleHosting.map((plan) => (
              <section key={plan.key} className={CARD_PORTAL}>
                <h3 className={CARD_TITLE_CLASS}>{plan.name}</h3>
                <p className={`mt-1 ${CARD_META_CLASS}`}>{plan.termLabel}</p>
                {plan.sku ? <p className={CARD_META_CLASS}>Mã gói {plan.sku}</p> : null}
                {plan.spec ? <p className={`mt-2 ${CARD_META_CLASS}`}>{plan.spec}</p> : null}
                <p className={`mt-3 ${CARD_PRICE_CLASS}`}>{plan.priceVnd.toLocaleString("vi-VN")} ₫</p>
                {plan.fit ? <p className={`mt-2 ${CARD_META_CLASS}`}>{plan.fit}</p> : null}
                <a
                  href={portalConfigureHref(storefront, plan.slug, plan.name, plan.variantId)}
                  className={`mt-4 inline-flex h-10 items-center rounded-xl bg-accent px-3 text-white ${CTA_COMPACT_CLASS}`}
                >
                  Chọn gói này
                </a>
              </section>
            ))}
          </div>
        )}
      </section>
      {domainOffers.length > 0 ? (
        <CatalogOfferSection
          title="Tên miền"
          emptyAll="Chưa có gói tên miền để đặt mua"
          emptyAllBody="Khi tên miền được mở bán, giá sẽ hiện tại đây."
          emptyQuery="Không có tên miền khớp từ khóa"
          offers={domainOffers}
          visible={visibleDomains}
          storefront={storefront}
        />
      ) : null}
      {sslOffers.length > 0 ? (
        <CatalogOfferSection
          title="Chứng chỉ SSL"
          emptyAll="Chưa có chứng chỉ SSL để đặt mua"
          emptyAllBody="Khi chứng chỉ SSL được mở bán, giá sẽ hiện tại đây."
          emptyQuery="Không có chứng chỉ SSL khớp từ khóa"
          offers={sslOffers}
          visible={visibleSsl}
          storefront={storefront}
        />
      ) : null}
    </div>
  );
}

function BuySupportLinks() {
  return (
    <div className="mt-4 flex flex-wrap gap-4">
      <Link href="/support" className={LINK_ACCENT_CLASS}>
        Hỗ trợ kỹ thuật
      </Link>
    </div>
  );
}

function CatalogOfferSection({
  title,
  emptyAll,
  emptyAllBody,
  emptyQuery,
  offers,
  visible,
  storefront,
}: {
  title: string;
  emptyAll: string;
  emptyAllBody: string;
  emptyQuery: string;
  offers: { slug: string; name: string; variantId: string; sku: string; priceVnd: number }[];
  visible: { slug: string; name: string; variantId: string; sku: string; priceVnd: number }[];
  storefront: string;
}) {
  return (
    <section className="space-y-3">
      <h2 className={CARD_TITLE_CLASS}>{title}</h2>
      {offers.length === 0 ? (
        <section className={CARD_PORTAL}>
          <p className={CARD_TITLE_CLASS}>{emptyAll}</p>
          <p className={`mt-2 ${SECTION_LEAD_CLASS}`}>{emptyAllBody}</p>
          <BuySupportLinks />
        </section>
      ) : visible.length === 0 ? (
        <section className={CARD_PORTAL}>
          <p className={CARD_TITLE_CLASS}>{emptyQuery}</p>
          <p className={`mt-2 ${SECTION_LEAD_CLASS}`}>Thử lại với tên gói hoặc mã gói khác.</p>
          <Link href="/buy" className={`mt-4 inline-flex ${LINK_ACCENT_CLASS}`}>
            Xem tất cả gói
          </Link>
        </section>
      ) : (
        <div className="grid gap-3 lg:grid-cols-3">
          {visible.map((offer) => (
            <section key={offer.slug} className={CARD_PORTAL}>
              <h3 className={CARD_TITLE_CLASS}>{offer.name}</h3>
              {offer.sku ? <p className={`mt-1 ${CARD_META_CLASS}`}>Mã gói {offer.sku}</p> : null}
              <p className={`mt-3 ${CARD_PRICE_CLASS}`}>{offer.priceVnd.toLocaleString("vi-VN")} ₫</p>
              <a
                href={portalProductHref(storefront, offer.slug, offer.variantId)}
                className={`mt-4 inline-flex h-10 items-center rounded-xl bg-accent px-3 text-white ${CTA_COMPACT_CLASS}`}
              >
                Chọn gói này
              </a>
            </section>
          ))}
        </div>
      )}
    </section>
  );
}

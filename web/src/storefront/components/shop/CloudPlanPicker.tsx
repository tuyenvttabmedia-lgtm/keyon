"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { formatVnd } from "@/storefront/components/shop/shop-utils";
import type { CloudBuyService, CloudBuyServiceId } from "@/storefront/lib/cloud-buy-catalog";
import {
  CARD_META_CLASS,
  CARD_PRICE_CLASS,
  CTA_COMPACT_CLASS,
  LINK_ACCENT_CLASS,
  SECTION_LEAD_CLASS,
  SECTION_TITLE_CLASS,
  SUBSECTION_TITLE_CLASS,
  TAB_ACTIVE_CLASS,
  TAB_CLASS,
  TABLE_CELL_CLASS,
  TABLE_HEADER_CLASS,
} from "@/storefront/typography";
import { ELEVATION_HAIRLINE, TRANSITION_UI } from "@/storefront/effects";

function syncBuyQuery(serviceId: string, locationId: string) {
  const url = new URL(window.location.href);
  url.searchParams.set("dich-vu", serviceId);
  url.searchParams.set("vi-tri", locationId);
  url.hash = "cau-hinh";
  window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
}

export function CloudPlanPicker({
  services,
  initialService,
  initialLocation,
}: {
  services: CloudBuyService[];
  initialService: CloudBuyServiceId;
  initialLocation: string;
}) {
  const [serviceId, setServiceId] = useState<CloudBuyServiceId>(
    services.some((service) => service.id === initialService) ? initialService : (services[0]?.id ?? "linux"),
  );
  const service = services.find((item) => item.id === serviceId) ?? services[0];
  const [locationId, setLocationId] = useState(initialLocation);
  const location = service?.locations.find((item) => item.id === locationId) ?? service?.locations[0];
  const showBandwidth = Boolean(location?.plans.some((plan) => plan.bandwidth));

  const serviceTabs = useMemo(() => services.map((item) => ({ id: item.id, label: item.title })), [services]);

  if (!service || !location) return null;

  return (
    <section id="cau-hinh" className="home-container scroll-mt-24 py-8 md:py-12">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className={SECTION_TITLE_CLASS}>Chọn ngay cấu hình phù hợp</h2>
          <p className={`mt-2 max-w-3xl ${SECTION_LEAD_CLASS}`}>
            Chọn vị trí trước. Bảng gói đổi theo vị trí đã chọn, rồi bạn chọn hệ điều hành ở bước tiếp theo.
          </p>
        </div>
        <a href="#dich-vu" className={LINK_ACCENT_CLASS}>
          Đổi dịch vụ
        </a>
      </div>

      <div role="tablist" aria-label="Dịch vụ" className="mt-5 flex flex-wrap gap-2">
        {serviceTabs.map((item) => {
          const selected = item.id === service.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => {
                const next = services.find((row) => row.id === item.id);
                const nextLocation =
                  next?.locations.some((row) => row.id === locationId) ? locationId : (next?.locations[0]?.id ?? "vn");
                setServiceId(item.id);
                setLocationId(nextLocation);
                syncBuyQuery(item.id, nextLocation);
              }}
              className={`inline-flex h-10 items-center rounded-xl border px-3 ${TRANSITION_UI} ${
                selected ? `${TAB_ACTIVE_CLASS} border-accent bg-accent-soft` : `${TAB_CLASS} border-border bg-white`
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <div role="tablist" aria-label="Vị trí đặt máy" className="mt-4 grid gap-1 rounded-2xl bg-surface p-1 sm:grid-cols-2 lg:grid-cols-4">
        {service.locations.map((item) => {
          const selected = item.id === location.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => {
                setLocationId(item.id);
                syncBuyQuery(service.id, item.id);
              }}
              className={`inline-flex h-11 items-center justify-center rounded-xl px-3 ${TRANSITION_UI} ${
                selected ? `${TAB_CLASS} bg-accent !text-white` : `${TAB_CLASS} bg-transparent text-navy hover:bg-white`
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <div className={`mt-4 overflow-x-auto rounded-2xl border border-border bg-white ${ELEVATION_HAIRLINE}`}>
        <div className="border-b border-border bg-surface/70 px-4 py-3">
          <p className={SUBSECTION_TITLE_CLASS}>
            {service.title} tại {location.label}
          </p>
          <p className={`mt-1 ${CARD_META_CLASS}`}>Giá một tháng, đã gồm VAT. Cấu hình lấy từ gói đang bán.</p>
        </div>
        <ul className="divide-y divide-border md:hidden">
          {location.plans.map((plan) => (
            <li key={plan.key} className="px-4 py-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-navy">{plan.key}</p>
                  <p className={`mt-1 ${CARD_META_CLASS}`}>
                    {[plan.cpu, plan.ram, plan.storage, plan.bandwidth].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <p className={CARD_PRICE_CLASS}>{formatVnd(plan.priceVnd)}</p>
              </div>
              <Link
                href={plan.href}
                className={`mt-3 inline-flex h-10 w-full items-center justify-center rounded-lg bg-accent px-3 text-white ${CTA_COMPACT_CLASS}`}
              >
                Chọn gói →
              </Link>
            </li>
          ))}
        </ul>
        <table className="hidden w-full min-w-[720px] text-left md:table">
          <thead>
            <tr className={`bg-surface ${TABLE_HEADER_CLASS}`}>
              <th className="px-4 py-3">Gói dịch vụ</th>
              <th className="px-4 py-3">CPU</th>
              <th className="px-4 py-3">RAM</th>
              <th className="px-4 py-3">Ổ cứng</th>
              {showBandwidth ? <th className="px-4 py-3">Băng thông</th> : null}
              <th className="px-4 py-3">Giá từ</th>
              <th className="px-4 py-3">
                <span className="sr-only">Chọn gói</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {location.plans.map((plan) => (
              <tr key={plan.key} className={`border-t border-border ${TABLE_CELL_CLASS}`}>
                <td className="px-4 py-3 font-semibold">{plan.key}</td>
                <td className="px-4 py-3">{plan.cpu || "—"}</td>
                <td className="px-4 py-3">{plan.ram || "—"}</td>
                <td className="px-4 py-3">{plan.storage || "—"}</td>
                {showBandwidth ? <td className="px-4 py-3">{plan.bandwidth || "—"}</td> : null}
                <td className={`px-4 py-3 ${CARD_PRICE_CLASS}`}>{formatVnd(plan.priceVnd)}</td>
                <td className="px-4 py-3 text-right">
                  <Link
                    href={plan.href}
                    className={`inline-flex h-9 items-center rounded-lg bg-accent px-3 text-white ${CTA_COMPACT_CLASS}`}
                  >
                    Chọn gói →
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Cloud, MapPin, Monitor, Server } from "lucide-react";
import { formatVnd } from "@/storefront/components/shop/shop-utils";
import type { CloudBuyService, CloudBuyServiceId } from "@/storefront/lib/cloud-buy-catalog";
import {
  CARD_META_CLASS,
  CARD_PRICE_CLASS,
  CARD_TITLE_CLASS,
  CTA_COMPACT_CLASS,
  SECTION_LEAD_CLASS,
  SECTION_TITLE_CLASS,
  SUBSECTION_TITLE_CLASS,
  TAB_CLASS,
  TABLE_CELL_CLASS,
  TABLE_HEADER_CLASS,
} from "@/storefront/typography";
import { ELEVATION_CTA_HOVER, ELEVATION_HAIRLINE, HOVER_ROW, TRANSITION_UI } from "@/storefront/effects";

const TAB_IDLE_CLASS = `${TAB_CLASS} border-border bg-white text-navy hover:border-accent hover:bg-accent-soft hover:text-accent`;
const TAB_SELECTED_CLASS = `${TAB_CLASS} border-accent bg-accent !text-white hover:bg-accent hover:text-white`;

function serviceTabIcon(id: CloudBuyServiceId) {
  if (id === "windows") return Monitor;
  if (id === "dedicated") return Server;
  return Cloud;
}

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
      <div>
        <h2 className={SECTION_TITLE_CLASS}>Chọn ngay cấu hình phù hợp</h2>
        <p className={`mt-2 w-full max-w-none ${SECTION_LEAD_CLASS}`}>
          Chọn dịch vụ và vị trí. Bảng gói đổi theo lựa chọn, hệ điều hành chọn ở bước tiếp theo.
        </p>
      </div>

      <div className={`mt-5 rounded-2xl border border-accent/25 bg-accent-soft/60 p-3 sm:p-4 ${ELEVATION_HAIRLINE}`}>
        <p className={CARD_TITLE_CLASS}>Dịch vụ</p>
        <div role="tablist" aria-label="Dịch vụ" className="mt-2 grid gap-2 sm:grid-cols-3">
          {serviceTabs.map((item) => {
            const selected = item.id === service.id;
            const Icon = serviceTabIcon(item.id);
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
                className={`inline-flex h-12 items-center justify-center gap-2 rounded-xl border px-4 ${TRANSITION_UI} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 ${
                  selected ? TAB_SELECTED_CLASS : TAB_IDLE_CLASS
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden />
                {item.label}
              </button>
            );
          })}
        </div>

        <p className={`mt-4 ${CARD_TITLE_CLASS}`}>Vị trí</p>
        <div
          role="tablist"
          aria-label="Vị trí đặt máy"
          className={`mt-2 grid grid-cols-2 gap-2 ${service.locations.length === 3 ? "lg:grid-cols-3" : "lg:grid-cols-4"}`}
        >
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
                className={`inline-flex h-12 items-center justify-center gap-2 rounded-xl border px-3 ${TRANSITION_UI} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 ${
                  selected ? TAB_SELECTED_CLASS : TAB_IDLE_CLASS
                }`}
              >
                <MapPin className="h-4 w-4 shrink-0" aria-hidden />
                {item.label}
              </button>
            );
          })}
        </div>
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
                className={`mt-3 inline-flex h-10 w-full items-center justify-center rounded-lg bg-accent px-3 text-white ${CTA_COMPACT_CLASS} ${TRANSITION_UI} ${ELEVATION_CTA_HOVER}`}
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
              <tr key={plan.key} className={`border-t border-border ${TABLE_CELL_CLASS} ${TRANSITION_UI} ${HOVER_ROW}`}>
                <td className="px-4 py-3 font-semibold">{plan.key}</td>
                <td className="px-4 py-3">{plan.cpu || "—"}</td>
                <td className="px-4 py-3">{plan.ram || "—"}</td>
                <td className="px-4 py-3">{plan.storage || "—"}</td>
                {showBandwidth ? <td className="px-4 py-3">{plan.bandwidth || "—"}</td> : null}
                <td className={`px-4 py-3 ${CARD_PRICE_CLASS}`}>{formatVnd(plan.priceVnd)}</td>
                <td className="px-4 py-3 text-right">
                  <Link
                    href={plan.href}
                    className={`inline-flex h-9 items-center rounded-lg bg-accent px-3 text-white ${CTA_COMPACT_CLASS} ${TRANSITION_UI} ${ELEVATION_CTA_HOVER}`}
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

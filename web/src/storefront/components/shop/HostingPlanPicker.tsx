"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { Globe, MapPin } from "lucide-react";
import { formatVnd } from "@/storefront/components/shop/shop-utils";
import { hostingLocationName, type HostingLocationId, type HostingLocation } from "@/storefront/lib/hosting-buy";
import {
  BODY_MUTED_CLASS,
  CARD_META_CLASS,
  CARD_PRICE_CLASS,
  CARD_TITLE_CLASS,
  CTA_COMPACT_CLASS,
  LINK_ACCENT_CLASS,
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

const COLUMNS = ["Website", "Email", "Dung lượng", "Cơ sở dữ liệu", "SSL"] as const;
const HOSTING_LOCATION_EVENT = "keyon:hosting-location";

function spec(specs: Array<{ label: string; value: string }>, label: string) {
  return specs.find((row) => row.label === label)?.value ?? "";
}

function resourcesFor(specs: Array<{ label: string; value: string }>) {
  const cpu = spec(specs, "CPU");
  const ram = spec(specs, "RAM");
  return [cpu, ram && `RAM ${ram.replace(/^Tối đa/, "tối đa")}`].filter(Boolean).join(" · ");
}

function sharedSpec(location: HostingLocation, label: string) {
  const values = location.plans.map((plan) => spec(plan.specs, label));
  return values.length && values[0] && values.every((value) => value === values[0]) ? values[0] : "";
}

function priceNoteFor(location: HostingLocation) {
  if (!location.plans.length) return "Thông tin gói sẽ hiển thị khi vị trí này mở bán.";
  const terms = [...new Set(location.plans.map((plan) => plan.termLabel))];
  const base =
    location.id === "intl"
      ? "Giá cho 12 tháng đầu, đã gồm VAT. Từ năm thứ 2, gia hạn theo giá ghi trên từng gói."
      : terms.length === 1
        ? `Giá cho ${terms[0]!.toLowerCase()}, đã gồm VAT.`
        : "Giá theo thời hạn của từng gói, đã gồm VAT.";
  const backup = sharedSpec(location, "Sao lưu");
  return `${base}${backup ? ` Sao lưu: ${backup}.` : ""} Thông số lấy từ gói đang bán.`;
}

function HostingFeatureCompare({ location }: { location: HostingLocation }) {
  const labels = [...new Set(
    [...location.plans]
      .sort((left, right) => right.features.length - left.features.length)
      .flatMap((plan) => plan.features.map((row) => row.label)),
  )];
  if (!labels.length) return null;
  const shared = labels.filter((label) => {
    const values = location.plans.map((plan) => spec(plan.features, label));
    return location.plans.length > 1 && values[0] && values.every((value) => value === values[0]);
  });
  const differing = labels.filter((label) => !shared.includes(label));
  const first = location.plans[0]!.features;
  return (
    <div id="tinh-nang-hosting" className={`mt-4 scroll-mt-24 overflow-hidden rounded-2xl border border-border bg-white ${ELEVATION_HAIRLINE}`}>
      <div className="border-b border-border bg-surface/70 px-4 py-3">
        <h3 className={SUBSECTION_TITLE_CLASS}>Tính năng đi kèm từng gói</h3>
        <p className={`mt-1 ${CARD_META_CLASS}`}>
          Các tính năng có trong gói đã gồm trong giá.{location.id === "intl" ? " Hộp thư email dùng tên miền chính của gói." : ""}
        </p>
      </div>
      {differing.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left">
            <thead>
              <tr className={`bg-surface ${TABLE_HEADER_CLASS}`}>
                <th scope="col" className="px-4 py-3">Tính năng</th>
                {location.plans.map((plan) => (
                  <th key={plan.key} scope="col" className="px-4 py-3">{plan.name}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {differing.map((label) => (
                <tr key={label} className={`border-t border-border align-top ${TABLE_CELL_CLASS} ${TRANSITION_UI} ${HOVER_ROW}`}>
                  <th scope="row" className="px-4 py-2.5 font-semibold">{label}</th>
                  {location.plans.map((plan) => (
                    <td key={plan.key} className="px-4 py-2.5">{spec(plan.features, label) || "—"}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {shared.length ? (
        <div className="border-t border-border px-4 py-3">
          <p className={CARD_TITLE_CLASS}>Thông tin chung của các gói</p>
          <ul className="mt-2 grid gap-x-6 gap-y-1.5 sm:grid-cols-2 lg:grid-cols-3">
            {shared.map((label) => (
              <li key={label} className={TABLE_CELL_CLASS}>
                {label}: {spec(first, label)}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

function syncLocation(locationId: HostingLocationId) {
  const url = new URL(window.location.href);
  url.searchParams.set("vi-tri", locationId);
  url.hash = "goi-hosting";
  window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
}

export function HostingLocationCta({
  location,
  href,
  className,
  children,
}: {
  location: HostingLocationId;
  href: string;
  className: string;
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      className={className}
      onClick={(event) => {
        event.preventDefault();
        window.dispatchEvent(new CustomEvent(HOSTING_LOCATION_EVENT, { detail: location }));
        document.getElementById("goi-hosting")?.scrollIntoView({
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
        });
      }}
    >
      {children}
    </a>
  );
}

export function HostingPlanPicker({
  locations,
  initialLocation,
}: {
  locations: HostingLocation[];
  initialLocation: HostingLocationId;
}) {
  const [locationId, setLocationId] = useState<HostingLocationId>(initialLocation);
  const location = locations.find((item) => item.id === locationId) ?? locations[0];

  useEffect(() => {
    setLocationId(initialLocation);
  }, [initialLocation]);

  useEffect(() => {
    function onPick(event: Event) {
      const next = (event as CustomEvent<HostingLocationId>).detail;
      if (next !== "vn" && next !== "intl") return;
      setLocationId(next);
      syncLocation(next);
    }
    window.addEventListener(HOSTING_LOCATION_EVENT, onPick);
    return () => window.removeEventListener(HOSTING_LOCATION_EVENT, onPick);
  }, []);

  if (!location) return null;
  const columns = COLUMNS.filter((label) => location.plans.some((plan) => spec(plan.specs, label)));
  const other = locations.find((item) => item.id !== location.id && item.plans.length);
  const sharedBackup = sharedSpec(location, "Sao lưu");
  const extraFor = (specs: Array<{ label: string; value: string }>) =>
    [resourcesFor(specs), !sharedBackup && spec(specs, "Sao lưu") ? `Sao lưu ${spec(specs, "Sao lưu")}` : ""]
      .filter(Boolean)
      .join(" · ");
  function pick(next: HostingLocationId) {
    setLocationId(next);
    syncLocation(next);
  }

  return (
    <section id="goi-hosting" className="home-container scroll-mt-24 py-8 md:py-12">
      <h2 className={SECTION_TITLE_CLASS}>Chọn gói Hosting phù hợp</h2>
      <p className={`mt-2 w-full max-w-none ${SECTION_LEAD_CLASS}`}>
        Chọn vị trí Hosting. Bảng gói đổi theo vị trí, thời hạn và tên miền nhập ở bước tiếp theo.
      </p>

      <div className={`mt-5 rounded-2xl border border-accent/25 bg-accent-soft/60 p-3 sm:p-4 ${ELEVATION_HAIRLINE}`}>
        <p className={CARD_TITLE_CLASS}>Vị trí</p>
        <div role="tablist" aria-label="Vị trí Hosting" className="mt-2 grid grid-cols-2 gap-2">
          {locations.map((item) => {
            const selected = item.id === location.id;
            const Icon = item.id === "vn" ? MapPin : Globe;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => pick(item.id)}
                className={`inline-flex h-12 items-center justify-center gap-2 rounded-xl border px-3 ${TRANSITION_UI} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 ${
                  selected ? TAB_SELECTED_CLASS : TAB_IDLE_CLASS
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className={`mt-4 overflow-x-auto rounded-2xl border border-border bg-white ${ELEVATION_HAIRLINE}`}>
        <div className="border-b border-border bg-surface/70 px-4 py-3">
          <p className={SUBSECTION_TITLE_CLASS}>Web Hosting {hostingLocationName(location)}</p>
          <p className={`mt-1 ${CARD_META_CLASS}`}>{priceNoteFor(location)}</p>
        </div>
        {location.plans.length === 0 ? (
          <div className="px-4 py-8 text-center sm:px-6">
            <p className={CARD_TITLE_CLASS}>Chưa có gói Hosting {hostingLocationName(location)} mở bán</p>
            <p className={`mx-auto mt-2 max-w-xl ${BODY_MUTED_CLASS}`}>
              {other
                ? "Bạn có thể gửi nhu cầu để KEYON tư vấn, hoặc xem các gói ở vị trí khác."
                : "Bạn có thể gửi nhu cầu để KEYON tư vấn."}
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-4">
              <Link
                href="/contact/quote"
                className={`inline-flex h-10 items-center justify-center rounded-lg bg-accent px-4 text-white ${CTA_COMPACT_CLASS} ${TRANSITION_UI} ${ELEVATION_CTA_HOVER}`}
              >
                Liên hệ tư vấn →
              </Link>
              {other ? (
                <button type="button" className={`cursor-pointer ${LINK_ACCENT_CLASS}`} onClick={() => pick(other.id)}>
                  Xem Hosting {hostingLocationName(other)}
                </button>
              ) : null}
            </div>
          </div>
        ) : (
          <>
            <ul className="divide-y divide-border md:hidden">
              {location.plans.map((plan) => (
                <li key={plan.key} className="px-4 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-navy">{plan.name}</p>
                      <p className={`mt-1 ${CARD_META_CLASS}`}>
                        {[
                          spec(plan.specs, "Website"),
                          spec(plan.specs, "Email"),
                          spec(plan.specs, "Dung lượng"),
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                      <p className={`mt-0.5 ${CARD_META_CLASS}`}>
                        {[
                          spec(plan.specs, "Cơ sở dữ liệu") && `CSDL ${spec(plan.specs, "Cơ sở dữ liệu")}`,
                          spec(plan.specs, "SSL") && `SSL ${spec(plan.specs, "SSL").toLowerCase()}`,
                          extraFor(plan.specs),
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                    <p className={`shrink-0 text-right ${CARD_PRICE_CLASS}`}>
                      {formatVnd(plan.priceVnd)}
                      <span className={`block font-normal ${CARD_META_CLASS}`}>12 tháng đầu</span>
                      {plan.renewPriceVnd ? (
                        <span className={`block font-normal ${CARD_META_CLASS}`}>Gia hạn {formatVnd(plan.renewPriceVnd)}</span>
                      ) : null}
                    </p>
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
            <table className="hidden w-full min-w-[820px] text-left md:table">
              <thead>
                <tr className={`bg-surface ${TABLE_HEADER_CLASS}`}>
                  <th className="px-4 py-3">Gói dịch vụ</th>
                  {columns.map((label) => (
                    <th key={label} className="px-4 py-3">{label}</th>
                  ))}
                  <th className="px-4 py-3">Giá</th>
                  <th className="px-4 py-3">
                    <span className="sr-only">Chọn gói</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {location.plans.map((plan) => {
                  const resources = extraFor(plan.specs);
                  return (
                    <tr key={plan.key} className={`border-t border-border ${TABLE_CELL_CLASS} ${TRANSITION_UI} ${HOVER_ROW}`}>
                      <td className="px-4 py-3">
                        <span className="block font-semibold">{plan.name}</span>
                        {resources ? <span className={`block ${CARD_META_CLASS}`}>{resources}</span> : null}
                      </td>
                      {columns.map((label) => (
                        <td key={label} className="px-4 py-3">{spec(plan.specs, label) || "—"}</td>
                      ))}
                      <td className={`px-4 py-3 ${CARD_PRICE_CLASS}`}>
                        {formatVnd(plan.priceVnd)}
                        <span className={`block font-normal ${CARD_META_CLASS}`}>12 tháng đầu</span>
                        {plan.renewPriceVnd ? (
                          <span className={`block font-normal ${CARD_META_CLASS}`}>Gia hạn {formatVnd(plan.renewPriceVnd)} / 12 tháng</span>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          href={plan.href}
                          className={`inline-flex h-9 items-center whitespace-nowrap rounded-lg bg-accent px-3 text-white ${CTA_COMPACT_CLASS} ${TRANSITION_UI} ${ELEVATION_CTA_HOVER}`}
                        >
                          Chọn gói →
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </>
        )}
      </div>
      {location.plans.length ? <HostingFeatureCompare location={location} /> : null}
    </section>
  );
}

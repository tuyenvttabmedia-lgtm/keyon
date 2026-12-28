import Link from "next/link";
import { readSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { CLOUDOPS_VN_SKUS, cloudOpsVnCatalog } from "@/lib/cloudops-vn";
import { AdminPageHeader } from "@/app/admin/ui/AdminPageHeader";
import { CLOUDNEST_ID, cloudNestLowBalanceThreshold, cloudNestProvider } from "@/server/cloudops/cloudnest/common";
import { cloudProviderGateEnabled, type CloudProviderGate } from "@/server/cloudops/gates";
import { listCloudProviderSecrets } from "@/server/cloudops/providers/secrets";
import { formatWhen, moneyVnd } from "../cloudops-chrome";
import { CloudNestButton, CloudNestLinkForm, CloudNestSecretForm } from "./actions";
import { BODY_CLASS, CARD_META_CLASS, CARD_TITLE_CLASS, LINK_ACCENT_CLASS, TABLE_CELL_CLASS, TABLE_HEADER_CLASS } from "@/storefront/typography";

export const dynamic = "force-dynamic";

const GATES: Array<[CloudProviderGate, string]> = [
  ["auto_provision", "Tự cấp phát"],
  ["provision", "Cấp phát"],
  ["renewal", "Gia hạn"],
  ["lifecycle", "Điều khiển máy"],
  ["reinstall", "Cài lại"],
];
const PANEL = "rounded-xl border border-border bg-card px-4 py-3 space-y-2";

export default async function CloudNestAdminPage() {
  const session = await readSession();
  const admin = session?.role === "ADMIN";
  const skus = [...CLOUDOPS_VN_SKUS];
  const [account, secrets, mappings, variants, attempts, renewals, services, events, snapshots] = await Promise.all([
    prisma.cloudProviderAccount.findUnique({ where: { id: CLOUDNEST_ID } }),
    listCloudProviderSecrets(CLOUDNEST_ID),
    prisma.cloudPlanMapping.findMany({ where: { providerAccountId: CLOUDNEST_ID } }),
    prisma.productVariant.findMany({ where: { sku: { in: skus } }, select: { sku: true, priceVnd: true, costVnd: true, active: true } }),
    prisma.cloudProvisionAttempt.findMany({
      where: { providerAccountId: CLOUDNEST_ID, status: { not: "SUCCEEDED" } },
      include: { orderItem: { include: { order: { select: { id: true, code: true } }, variant: { select: { sku: true } } } } },
      orderBy: { createdAt: "asc" },
      take: 50,
    }),
    prisma.cloudRenewal.findMany({
      where: { cloudService: { providerAccountId: CLOUDNEST_ID }, status: { in: ["PAID", "RENEWING", "FAILED", "UNKNOWN"] } },
      include: { orderItem: { include: { order: { select: { id: true, code: true } } } } },
      take: 50,
    }),
    prisma.cloudService.findMany({
      where: { providerAccountId: CLOUDNEST_ID, status: { in: ["ACTIVE", "EXPIRED"] } },
      include: { resources: { take: 1 } },
      orderBy: { expiresAt: "asc" },
      take: 100,
    }),
    prisma.cloudProviderWebhookEvent.findMany({ where: { providerAccountId: CLOUDNEST_ID }, orderBy: { receivedAt: "desc" }, take: 15 }),
    prisma.cloudCostSnapshot.aggregate({
      where: { sku: { in: skus }, providerCurrency: "VND", marginComplete: true },
      _sum: { salePriceVnd: true, estimatedCostVnd: true },
      _count: true,
    }),
  ]);
  const provider = await cloudNestProvider();
  const balance = provider ? await provider.balance().catch(() => null) : null;
  const mappingBySku = new Map(mappings.map((row) => [row.sku, row]));
  const variantBySku = new Map(variants.map((row) => [row.sku, row]));
  const revenue = snapshots._sum.salePriceVnd ?? 0;
  const cost = snapshots._sum.estimatedCostVnd ?? 0;
  const secret = (kind: string) => secrets.find((row) => row.kind === kind);

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title="CloudNest · VPS Việt Nam"
        lead="Kết nối nhà cung cấp, số dư ví, danh mục bán và đối soát VPS Việt Nam."
        crumbs={[{ label: "CloudOps", href: "/admin/cloudops" }, { label: "CloudNest" }]}
      />

      <section className={PANEL}>
        <h2 className={CARD_TITLE_CLASS}>Kết nối</h2>
        <p className={BODY_CLASS}>
          Tài khoản {account?.active ? "đang hoạt động" : "chưa kích hoạt"}
          {provider ? ` · chế độ ${provider.mode === "LIVE" ? "thật" : "sandbox"}` : ""}
        </p>
        <p className={CARD_META_CLASS}>
          Khóa API: {secret("API_KEY") ? `${secret("API_KEY")!.hint} (${secret("API_KEY")!.mode})` : "chưa lưu"} · Khóa webhook:{" "}
          {secret("WEBHOOK_SECRET") ? secret("WEBHOOK_SECRET")!.hint : "chưa lưu"}
        </p>
        <p className={CARD_META_CLASS}>URL webhook: https://keyon.vn/api/webhooks/cloudnest</p>
        <p className={CARD_META_CLASS}>
          {GATES.map(([gate, label]) => `${label}: ${cloudProviderGateEnabled(CLOUDNEST_ID, gate) ? "bật" : "tắt"}`).join(" · ")}
        </p>
        <p className={BODY_CLASS}>
          Số dư ví: {balance ? moneyVnd(balance.amount) : "chưa đọc được"} · ngưỡng cảnh báo {moneyVnd(cloudNestLowBalanceThreshold())}
        </p>
        <p className={CARD_META_CLASS}>
          Đồng bộ gần nhất {formatWhen(account?.lastSyncAt)} {account?.lastSyncNote ? `· ${account.lastSyncNote}` : ""}
        </p>
        {admin ? (
          <>
            <div className="flex flex-wrap gap-2">
              <CloudNestButton
                label={account?.active ? "Tạm dừng kết nối" : "Kích hoạt kết nối"}
                body={{ action: "account", active: !account?.active }}
                confirm={account?.active ? "Tạm dừng kết nối CloudNest? Các máy đang chạy sẽ không được đồng bộ." : undefined}
              />
              {provider ? <CloudNestButton label="Đồng bộ ngay" body={{ action: "sync" }} /> : null}
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <CloudNestSecretForm kind="API_KEY" label="Khóa API CloudNest" />
              <CloudNestSecretForm kind="WEBHOOK_SECRET" label="Khóa ký webhook" />
            </div>
          </>
        ) : null}
      </section>

      <section className={PANEL}>
        <h2 className={CARD_TITLE_CLASS}>Lợi nhuận</h2>
        <p className={BODY_CLASS}>
          {snapshots._count} giao dịch · doanh thu {moneyVnd(revenue)} · giá vốn {moneyVnd(cost)} · lãi gộp {moneyVnd(revenue - cost)}
        </p>
      </section>

      <section className={PANEL}>
        <h2 className={CARD_TITLE_CLASS}>Đối soát</h2>
        {attempts.length === 0 && renewals.length === 0 ? <p className={CARD_META_CLASS}>Không có cấp phát hoặc gia hạn đang chờ.</p> : null}
        {attempts.map((row) => (
          <div key={row.id} className="border-t border-border pt-2">
            <p className={BODY_CLASS}>
              <Link href={`/admin/orders/${row.orderItem.order.id}`} className={LINK_ACCENT_CLASS}>{row.orderItem.order.code}</Link> · {row.orderItem.variant.sku} · {row.status}
            </p>
            <p className={CARD_META_CLASS}>
              {row.errorNote ?? "—"} · đơn CloudNest {row.providerOrderId ?? "—"} · máy {row.serviceName ?? "—"}
            </p>
            {admin && row.status === "UNKNOWN" ? <CloudNestLinkForm orderItemId={row.orderItemId} /> : null}
          </div>
        ))}
        {renewals.map((row) => (
          <p key={row.id} className={CARD_META_CLASS}>
            Gia hạn <Link href={`/admin/orders/${row.orderItem.order.id}`} className={LINK_ACCENT_CLASS}>{row.orderItem.order.code}</Link> · {row.status} · {row.errorNote ?? "—"}
          </p>
        ))}
      </section>

      <section className={PANEL}>
        <h2 className={CARD_TITLE_CLASS}>Danh mục và ánh xạ SKU</h2>
        {admin ? (
          <div className="flex flex-wrap gap-2">
            <CloudNestButton label="Tạo danh mục còn thiếu" body={{ action: "seed" }} />
            <CloudNestButton label="Mở bán tất cả" body={{ action: "sales", enabled: true }} confirm="Mở bán toàn bộ gói VPS Việt Nam?" />
            <CloudNestButton label="Tắt bán tất cả" body={{ action: "sales", enabled: false }} confirm="Tắt bán toàn bộ gói VPS Việt Nam? Khách hiện có cũng sẽ không gia hạn trực tuyến được." />
          </div>
        ) : null}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left">
            <thead>
              <tr className={TABLE_HEADER_CLASS}>
                {["SKU", "Gói CloudNest", "Giá bán", "Giá vốn", "Lãi", "Trạng thái", ""].map((label) => (
                  <th key={label} className="px-2 py-2">{label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {cloudOpsVnCatalog().map((row) => {
                const mapping = mappingBySku.get(row.sku);
                const variant = variantBySku.get(row.sku);
                const price = variant?.priceVnd ?? row.priceVnd;
                const rowCost = variant?.costVnd ?? row.costVnd;
                return (
                  <tr key={row.sku} className={`border-t border-border ${TABLE_CELL_CLASS}`}>
                    <td className="px-2 py-2">{row.sku}</td>
                    <td className="px-2 py-2">{mapping?.planCode ?? "chưa gán"}</td>
                    <td className="px-2 py-2">{moneyVnd(price)}</td>
                    <td className="px-2 py-2">{moneyVnd(rowCost)}</td>
                    <td className="px-2 py-2">{moneyVnd(price - rowCost)}</td>
                    <td className="px-2 py-2">{mapping?.enabled && variant?.active ? "Đang bán" : "Tắt"}</td>
                    <td className="px-2 py-2">
                      {admin && mapping && variant ? (
                        <CloudNestButton label={mapping.enabled ? "Tắt" : "Bật"} body={{ action: "mapping", sku: row.sku, enabled: !mapping.enabled }} />
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className={PANEL}>
        <h2 className={CARD_TITLE_CLASS}>Máy đang quản lý ({services.length})</h2>
        {services.length === 0 ? <p className={CARD_META_CLASS}>Chưa có máy.</p> : null}
        {services.map((service) => {
          const resource = service.resources[0];
          return (
            <p key={service.id} className={CARD_META_CLASS}>
              <Link href={`/admin/cloudops/services/${service.id}`} className={LINK_ACCENT_CLASS}>{resource?.hostname ?? service.sku}</Link> · {service.customerEmail} ·{" "}
              {resource?.ipv4 ?? "—"} · {resource?.providerState ?? "—"} · hạn {formatWhen(service.expiresAt)}
              {resource?.syncNote ? ` · ${resource.syncNote}` : ""}
            </p>
          );
        })}
      </section>

      <section className={PANEL}>
        <h2 className={CARD_TITLE_CLASS}>Webhook gần đây</h2>
        {events.length === 0 ? <p className={CARD_META_CLASS}>Chưa nhận sự kiện nào.</p> : null}
        {events.map((event) => (
          <p key={event.id} className={CARD_META_CLASS}>
            {formatWhen(event.receivedAt)} · {event.event} · {event.providerResourceId ?? "—"} · {event.status}
            {event.errorNote ? ` · ${event.errorNote}` : ""}
          </p>
        ))}
      </section>
    </div>
  );
}

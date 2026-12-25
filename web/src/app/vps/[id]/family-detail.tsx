import Link from "next/link";
import { cloudDedicatedStatusLabel, cloudFamilyLabel, cloudFamilyLifecycleLabel, cloudResourceKindLabel, cloudUsageMeterLabel } from "@/server/cloudops/family";
import { cloudOperationLabel, cloudOperationStatusLabel } from "@/server/cloudops/portal-view";
import { cloudOpsBillingCycleLabel } from "@/lib/cloudops-renewal";
import { cloudResourceStatusLabel, cloudUsageReconcileLabel } from "@/lib/cloudops-labels";
import { cloudOpsDatacenterLabel } from "@/server/cloudops/sellable";
import { cloudOpsProviderStateLabel } from "@/server/cloudops/sync";
import {
  BODY_CLASS,
  CARD_META_CLASS,
  FIELD_VALUE_CLASS,
  FORM_LABEL_CLASS,
  LINK_ACCENT_CLASS,
  PAGE_TITLE_CLASS,
  SECTION_LEAD_CLASS,
} from "@/storefront/typography";
import { CARD_PORTAL } from "@/storefront/effects";

type FamilyResource = {
  id: string;
  kind: string;
  providerResourceId: string;
  hostname: string | null;
  ipv4: string;
  region: string;
  osImage: string;
  providerState: string | null;
  status: string;
  dedicatedSpec: {
    serverModel: string | null;
    cpu: string | null;
    ram: string | null;
    storage: string | null;
    raid: string | null;
    network: string | null;
    bandwidth: string | null;
    contractTerm: string | null;
    availabilityStatus: string | null;
    installationStatus: string | null;
  } | null;
};

type FamilyUsage = {
  id: string;
  meter: string;
  quantity: { toString(): string };
  unit: string;
  periodStart: Date;
  periodEnd: Date;
  reconcileStatus: string;
  unitCostCents: number | null;
};

export function CloudFamilyDetail({
  family,
  orderId,
  orderCode,
  orderPaid,
  storefront,
  sku,
  planLabel,
  datacenter,
  osImage,
  status,
  lifecyclePhase,
  expiresAt,
  startsAt,
  skuCycle,
  projectRef,
  tenantRef,
  resources,
  usageRecords,
  operations,
}: {
  family: string;
  orderId: string;
  orderCode: string;
  orderPaid: boolean;
  storefront: string;
  sku: string;
  planLabel: string;
  datacenter: string;
  osImage: string;
  status: string;
  lifecyclePhase: string | null;
  expiresAt: Date;
  startsAt: Date;
  skuCycle: string;
  projectRef: string | null;
  tenantRef: string | null;
  resources: FamilyResource[];
  usageRecords: FamilyUsage[];
  operations: Array<{ id: string; type: string; status: string }>;
}) {
  const dedicated = resources.find((row) => row.kind === "DEDICATED_SERVER") ?? resources[0];
  const spec = dedicated?.dedicatedSpec;
  const grouped = (kind: string) => resources.filter((row) => row.kind === kind);

  return (
    <div className="space-y-6">
      <div>
        <Link href={family === "DEDICATED" ? "/dedicated" : "/public-cloud"} className={LINK_ACCENT_CLASS}>
          {family === "DEDICATED" ? "Dedicated Server" : "Public Cloud"}
        </Link>
        <h1 className={`mt-3 ${PAGE_TITLE_CLASS}`}>{cloudFamilyLabel(family)}</h1>
        <p className={`mt-2 ${SECTION_LEAD_CLASS}`}>
          Đơn{" "}
          <a href={orderPaid ? `${storefront}/account/orders/${orderId}` : `${storefront}/checkout/${orderId}`} className={LINK_ACCENT_CLASS}>
            {orderCode}
          </a>
        </p>
      </div>
      <section className={CARD_PORTAL}>
        <dl className="grid gap-4 sm:grid-cols-2">
          <div>
            <dt className={FORM_LABEL_CLASS}>Mã gói</dt>
            <dd className={FIELD_VALUE_CLASS}>{sku}</dd>
          </div>
          <div>
            <dt className={FORM_LABEL_CLASS}>Gói</dt>
            <dd className={FIELD_VALUE_CLASS}>{planLabel}</dd>
          </div>
          <div>
            <dt className={FORM_LABEL_CLASS}>Khu vực</dt>
            <dd className={FIELD_VALUE_CLASS}>{cloudOpsDatacenterLabel(datacenter) || datacenter}</dd>
          </div>
          <div>
            <dt className={FORM_LABEL_CLASS}>Ngày bắt đầu</dt>
            <dd className={FIELD_VALUE_CLASS}>{startsAt.toLocaleDateString("vi-VN")}</dd>
          </div>
          <div>
            <dt className={FORM_LABEL_CLASS}>Hạn dùng</dt>
            <dd className={FIELD_VALUE_CLASS}>{expiresAt.toLocaleDateString("vi-VN")}</dd>
          </div>
          <div>
            <dt className={FORM_LABEL_CLASS}>Chu kỳ</dt>
            <dd className={FIELD_VALUE_CLASS}>{cloudOpsBillingCycleLabel(skuCycle)}</dd>
          </div>
          <div>
            <dt className={FORM_LABEL_CLASS}>Trạng thái</dt>
            <dd className={FIELD_VALUE_CLASS}>
              {cloudFamilyLifecycleLabel({ family, status, lifecyclePhase, expiresAt }) ?? "Đã ghi nhận"}
            </dd>
          </div>
          {family === "DEDICATED" ? (
            <>
              <div>
                <dt className={FORM_LABEL_CLASS}>Hệ điều hành</dt>
                <dd className={FIELD_VALUE_CLASS}>{osImage || "Chưa có dữ liệu xác minh"}</dd>
              </div>
              <div>
                <dt className={FORM_LABEL_CLASS}>Mẫu máy</dt>
                <dd className={FIELD_VALUE_CLASS}>{spec?.serverModel || "Chưa có dữ liệu xác minh"}</dd>
              </div>
              <div>
                <dt className={FORM_LABEL_CLASS}>CPU</dt>
                <dd className={FIELD_VALUE_CLASS}>{spec?.cpu || "Chưa có dữ liệu xác minh"}</dd>
              </div>
              <div>
                <dt className={FORM_LABEL_CLASS}>RAM</dt>
                <dd className={FIELD_VALUE_CLASS}>{spec?.ram || "Chưa có dữ liệu xác minh"}</dd>
              </div>
              <div>
                <dt className={FORM_LABEL_CLASS}>Ổ cứng</dt>
                <dd className={FIELD_VALUE_CLASS}>{spec?.storage || "Chưa có dữ liệu xác minh"}</dd>
              </div>
              <div>
                <dt className={FORM_LABEL_CLASS}>RAID</dt>
                <dd className={FIELD_VALUE_CLASS}>{spec?.raid || "Chưa có dữ liệu xác minh"}</dd>
              </div>
              <div>
                <dt className={FORM_LABEL_CLASS}>Mạng</dt>
                <dd className={FIELD_VALUE_CLASS}>{spec?.network || dedicated?.ipv4 || "Chưa có dữ liệu xác minh"}</dd>
              </div>
              <div>
                <dt className={FORM_LABEL_CLASS}>Băng thông</dt>
                <dd className={FIELD_VALUE_CLASS}>{spec?.bandwidth || "Chưa có dữ liệu xác minh"}</dd>
              </div>
              <div>
                <dt className={FORM_LABEL_CLASS}>Thời hạn hợp đồng</dt>
                <dd className={FIELD_VALUE_CLASS}>{spec?.contractTerm || "Chưa có dữ liệu xác minh"}</dd>
              </div>
              <div>
                <dt className={FORM_LABEL_CLASS}>Tình trạng sẵn sàng</dt>
                <dd className={FIELD_VALUE_CLASS}>{cloudDedicatedStatusLabel(spec?.availabilityStatus)}</dd>
              </div>
              <div>
                <dt className={FORM_LABEL_CLASS}>Tình trạng cài đặt</dt>
                <dd className={FIELD_VALUE_CLASS}>{cloudDedicatedStatusLabel(spec?.installationStatus)}</dd>
              </div>
            </>
          ) : (
            <>
              <div>
                <dt className={FORM_LABEL_CLASS}>Mã dự án</dt>
                <dd className={FIELD_VALUE_CLASS}>{projectRef || "Chưa gắn mã dự án"}</dd>
              </div>
              <div>
                <dt className={FORM_LABEL_CLASS}>Mã tài khoản dự án</dt>
                <dd className={FIELD_VALUE_CLASS}>{tenantRef || "Chưa gắn mã tài khoản dự án"}</dd>
              </div>
            </>
          )}
        </dl>
      </section>
      {family === "PUBLIC_CLOUD"
        ? (["INSTANCE", "VOLUME", "NETWORK", "PUBLIC_IP", "SNAPSHOT", "BACKUP"] as const).map((kind) => {
            const rows = grouped(kind);
            return (
              <section key={kind} className={CARD_PORTAL}>
                <h2 className={BODY_CLASS}>{cloudResourceKindLabel(kind)}</h2>
                {rows.length === 0 ? (
                  <p className={`mt-2 ${CARD_META_CLASS}`}>Chưa có {cloudResourceKindLabel(kind).toLowerCase()}.</p>
                ) : (
                  <ul className="mt-3 space-y-2">
                    {rows.map((row) => (
                      <li key={row.id} className={CARD_META_CLASS}>
                        {row.hostname || row.providerResourceId}
                        {row.ipv4 ? ` · ${row.ipv4}` : ""}
                        {` · ${cloudOpsDatacenterLabel(row.region) || row.region}`}
                        {` · ${cloudResourceStatusLabel(row.status)}`}
                        {row.providerState ? ` · ${cloudOpsProviderStateLabel(row.providerState) ?? "Đã ghi nhận"}` : ""}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })
        : null}
      {family === "PUBLIC_CLOUD" ? (
        <section className={CARD_PORTAL}>
          <h2 className={BODY_CLASS}>Mức sử dụng</h2>
          {usageRecords.length === 0 ? (
            <p className={`mt-2 ${CARD_META_CLASS}`}>Chưa có bản ghi mức sử dụng đã xác minh.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {usageRecords.map((row) => (
                <li key={row.id} className={CARD_META_CLASS}>
                  {cloudUsageMeterLabel(row.meter)} · {row.quantity.toString()} {row.unit} · {row.periodStart.toLocaleDateString("vi-VN")}–
                  {row.periodEnd.toLocaleDateString("vi-VN")} · {cloudUsageReconcileLabel(row.reconcileStatus)}
                  {row.unitCostCents == null ? " · chưa có đơn giá xác minh" : ""}
                </li>
              ))}
            </ul>
          )}
          <p className={`mt-3 ${CARD_META_CLASS}`}>KEYON chưa thu phí mức sử dụng tự động.</p>
        </section>
      ) : null}
      <section className={CARD_PORTAL}>
        <h2 className={BODY_CLASS}>Thao tác gần đây</h2>
        {operations.length === 0 ? (
          <p className={`mt-2 ${CARD_META_CLASS}`}>Chưa có thao tác trên dịch vụ này.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {operations.map((row) => (
              <li key={row.id} className={CARD_META_CLASS}>
                {cloudOperationLabel(row.type)} · {cloudOperationStatusLabel(row.status)}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

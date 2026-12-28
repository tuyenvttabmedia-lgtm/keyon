import Link from "next/link";
import { cloudDedicatedStatusLabel, cloudFamilyLabel, cloudFamilyLifecycleLabel, cloudResourceKindLabel, cloudUsageMeterLabel } from "@/server/cloudops/family";
import { cloudOperationLabel, cloudOperationStatusLabel } from "@/server/cloudops/portal-view";
import { portalCustomerActionError } from "@/lib/portal-copy";
import { cloudOpsBillingCycleLabel } from "@/lib/cloudops-renewal";
import { cloudResourceStatusLabel, cloudUsageReconcileLabel } from "@/lib/cloudops-labels";
import { cloudOpsDatacenterLabel } from "@/server/cloudops/sellable";
import { cloudOpsProviderStateLabel } from "@/server/cloudops/sync";
import {
  CARD_META_CLASS,
  CARD_TITLE_CLASS,
  FIELD_VALUE_CLASS,
  FORM_LABEL_CLASS,
  LINK_ACCENT_CLASS,
  SECTION_LEAD_CLASS,
  SECTION_TITLE_CLASS,
} from "@/storefront/typography";
import { CARD_PORTAL } from "@/storefront/effects";
import { CopyValue } from "../copy-value";
import { PortalServiceRequest } from "../service-request";
import { PortalRequestHistory } from "../request-history";
import type { PortalTicketRow } from "@/server/cloudops/portal-account";

type FamilyResource = {
  id: string;
  kind: string;
  providerResourceId: string;
  hostname: string | null;
  ipv4: string;
  region: string;
  osImage: string;
  providerState: string | null;
  lastSyncedAt: Date | null;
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
  tickets,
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
  operations: Array<{ id: string; type: string; status: string; createdAt?: Date; safeErrorMessage?: string | null }>;
  tickets: PortalTicketRow[];
}) {
  const dedicated = resources.find((row) => row.kind === "DEDICATED_SERVER") ?? resources[0];
  const spec = dedicated?.dedicatedSpec;
  const grouped = (kind: string) => resources.filter((row) => row.kind === kind);
  const recorded = "Chưa có trên dịch vụ đã ghi nhận";
  const daysLeft = Math.ceil((expiresAt.getTime() - Date.now()) / (24 * 60 * 60 * 1000));
  const hosting = family === "HOSTING";
  const familyName = cloudFamilyLabel(family);
  const requestTarget = family === "DEDICATED" ? dedicated?.hostname || dedicated?.ipv4 || sku : hosting ? osImage || sku : projectRef || sku;

  return (
    <div className="space-y-6">
      <div>
        <Link href={family === "DEDICATED" ? "/dedicated" : hosting ? "/hosting" : "/public-cloud"} className={LINK_ACCENT_CLASS}>
          {familyName}
        </Link>
        <h1 className={`mt-3 break-words ${SECTION_TITLE_CLASS}`}>{hosting && osImage ? osImage : familyName}</h1>
        <p className={`mt-2 ${SECTION_LEAD_CLASS}`}>
          Đơn{" "}
          <a href={orderPaid ? `${storefront}/account/orders/${orderId}` : `${storefront}/checkout/${orderId}`} className={LINK_ACCENT_CLASS}>
            {orderCode}
          </a>
          {` · ${planLabel}`}
          {daysLeft >= 0 ? ` · Còn ${daysLeft} ngày` : " · Đã tới hạn"}
        </p>
      </div>
      <section className={CARD_PORTAL}>
        <dl className="grid gap-4 sm:grid-cols-2">
          <div>
            <dt className={FORM_LABEL_CLASS}>Mã gói</dt>
            <dd>
              <CopyValue value={sku} label="mã gói" />
            </dd>
          </div>
          <div>
            <dt className={FORM_LABEL_CLASS}>Gói</dt>
            <dd className={FIELD_VALUE_CLASS}>{planLabel}</dd>
          </div>
          {hosting ? (
            <div>
              <dt className={FORM_LABEL_CLASS}>Tên miền</dt>
              <dd>
                <CopyValue value={osImage || recorded} label="tên miền" />
              </dd>
            </div>
          ) : (
            <div>
              <dt className={FORM_LABEL_CLASS}>Khu vực</dt>
              <dd className={FIELD_VALUE_CLASS}>{cloudOpsDatacenterLabel(datacenter) || datacenter}</dd>
            </div>
          )}
          <div>
            <dt className={FORM_LABEL_CLASS}>Ngày bắt đầu</dt>
            <dd className={FIELD_VALUE_CLASS}>{startsAt.toLocaleDateString("vi-VN")}</dd>
          </div>
          <div>
            <dt className={FORM_LABEL_CLASS}>Hạn dùng</dt>
            <dd className={FIELD_VALUE_CLASS}>
              {expiresAt.toLocaleDateString("vi-VN")}
              {daysLeft >= 0 ? ` · Còn ${daysLeft} ngày` : " · Đã tới hạn"}
            </dd>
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
          <div>
            <dt className={FORM_LABEL_CLASS}>Thanh toán</dt>
            <dd className={FIELD_VALUE_CLASS}>{orderPaid ? "Đã thanh toán" : "Chờ thanh toán"}</dd>
          </div>
          <div>
            <dt className={FORM_LABEL_CLASS}>Đồng bộ gần nhất</dt>
            <dd className={FIELD_VALUE_CLASS}>
              {dedicated?.lastSyncedAt ? dedicated.lastSyncedAt.toLocaleString("vi-VN") : "Chưa đồng bộ trạng thái"}
            </dd>
          </div>
          {family === "DEDICATED" ? (
            <div>
              <dt className={FORM_LABEL_CLASS}>Tên máy</dt>
              <dd>
                <CopyValue value={dedicated?.hostname || dedicated?.providerResourceId || "Đang cấp"} label="tên máy" />
              </dd>
            </div>
          ) : null}
          {family === "DEDICATED" ? (
            <div>
              <dt className={FORM_LABEL_CLASS}>IPv4</dt>
              <dd>
                <CopyValue value={dedicated?.ipv4 || "Đang cấp"} label="IPv4" />
              </dd>
            </div>
          ) : null}
          {family === "DEDICATED" ? (
            <>
              <div>
                <dt className={FORM_LABEL_CLASS}>Hệ điều hành</dt>
                <dd className={FIELD_VALUE_CLASS}>{osImage || recorded}</dd>
              </div>
              <div>
                <dt className={FORM_LABEL_CLASS}>Dòng máy</dt>
                <dd className={FIELD_VALUE_CLASS}>{spec?.serverModel || recorded}</dd>
              </div>
              <div>
                <dt className={FORM_LABEL_CLASS}>CPU</dt>
                <dd className={FIELD_VALUE_CLASS}>{spec?.cpu || recorded}</dd>
              </div>
              <div>
                <dt className={FORM_LABEL_CLASS}>RAM</dt>
                <dd className={FIELD_VALUE_CLASS}>{spec?.ram || recorded}</dd>
              </div>
              <div>
                <dt className={FORM_LABEL_CLASS}>Ổ cứng</dt>
                <dd className={FIELD_VALUE_CLASS}>{spec?.storage || recorded}</dd>
              </div>
              <div>
                <dt className={FORM_LABEL_CLASS}>RAID</dt>
                <dd className={FIELD_VALUE_CLASS}>{spec?.raid || recorded}</dd>
              </div>
              <div>
                <dt className={FORM_LABEL_CLASS}>Mạng</dt>
                <dd className={FIELD_VALUE_CLASS}>{spec?.network || dedicated?.ipv4 || recorded}</dd>
              </div>
              <div>
                <dt className={FORM_LABEL_CLASS}>Băng thông</dt>
                <dd className={FIELD_VALUE_CLASS}>{spec?.bandwidth || recorded}</dd>
              </div>
              <div>
                <dt className={FORM_LABEL_CLASS}>Thời hạn hợp đồng</dt>
                <dd className={FIELD_VALUE_CLASS}>{spec?.contractTerm || recorded}</dd>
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
          ) : hosting ? (
            <>
              <div>
                <dt className={FORM_LABEL_CLASS}>IPv4 trỏ tên miền</dt>
                <dd>
                  <CopyValue value={dedicated?.ipv4 || "Đang cấp"} label="IPv4" />
                </dd>
              </div>
              <div>
                <dt className={FORM_LABEL_CLASS}>Trạng thái Hosting</dt>
                <dd className={FIELD_VALUE_CLASS}>
                  {cloudOpsProviderStateLabel(dedicated?.providerState) ?? cloudResourceStatusLabel(dedicated?.status)}
                </dd>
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
        {hosting || family === "DEDICATED" ? (
          <p className={`mt-4 ${CARD_META_CLASS}`}>
            Thông tin truy cập xem trong{" "}
            <a href={`${storefront}/account/assets`} className={LINK_ACCENT_CLASS}>
              Tài khoản KEYON
            </a>
            . Để gia hạn dịch vụ này, gửi yêu cầu hỗ trợ bên dưới.
          </p>
        ) : null}
      </section>
      {family === "PUBLIC_CLOUD"
        ? (["INSTANCE", "VOLUME", "NETWORK", "PUBLIC_IP", "SNAPSHOT", "BACKUP"] as const).map((kind) => {
            const rows = grouped(kind);
            return (
              <section key={kind} className={CARD_PORTAL}>
                <h2 className={CARD_TITLE_CLASS}>{cloudResourceKindLabel(kind)}</h2>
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
          <h2 className={CARD_TITLE_CLASS}>Mức sử dụng</h2>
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
        <h2 className={CARD_TITLE_CLASS}>Thao tác gần đây</h2>
        {operations.length === 0 ? (
          <p className={`mt-2 ${CARD_META_CLASS}`}>Chưa có thao tác trên dịch vụ này.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {operations.map((row) => (
              <li key={row.id} className={CARD_META_CLASS}>
                {row.createdAt ? `${row.createdAt.toLocaleString("vi-VN")} · ` : ""}
                {cloudOperationLabel(row.type)} · {cloudOperationStatusLabel(row.status)}
                {row.safeErrorMessage ? ` · ${portalCustomerActionError(row.safeErrorMessage)}` : ""}
              </li>
            ))}
          </ul>
        )}
      </section>
      <section id="request" className={CARD_PORTAL}>
        <h2 className={CARD_TITLE_CLASS}>Yêu cầu hỗ trợ dịch vụ</h2>
        <p className={`mt-2 ${CARD_META_CLASS}`}>
          Ghi việc cần KEYON xử lý trên dịch vụ này. KEYON phản hồi trong giờ làm việc.
        </p>
        <PortalServiceRequest
          subjectPrefix={family === "DEDICATED" ? "[Dedicated]" : hosting ? "[Hosting]" : "[Public Cloud]"}
          defaultSubject={family === "DEDICATED" ? `Yêu cầu Dedicated ${sku}` : hosting ? `Yêu cầu Hosting ${sku}` : `Yêu cầu Public Cloud ${sku}`}
          submitLabel="Gửi yêu cầu hỗ trợ"
          orders={[{ id: orderId, label: `${orderCode} · ${planLabel} · Mã gói ${sku}` }]}
          fields={[
            {
              name: "machine",
              label: family === "DEDICATED" ? "Máy hoặc IP" : hosting ? "Tên miền" : "Dự án hoặc mã dịch vụ",
              placeholder: requestTarget,
              defaultValue: requestTarget,
              required: true,
            },
            {
              name: "action",
              label: "Việc cần làm",
              placeholder: family === "DEDICATED"
                ? "Khởi động lại, mạng hoặc hỗ trợ phần cứng"
                : hosting
                  ? "Cài website, SSL, email, cơ sở dữ liệu hoặc gia hạn"
                  : "Instance, mạng, IP hoặc hỗ trợ dự án",
              required: true,
            },
            { name: "note", label: "Ghi chú", multiline: true },
          ]}
        />
      </section>
      {tickets.length > 0 ? (
        <PortalRequestHistory
          title={family === "DEDICATED" ? "Yêu cầu Dedicated của tôi" : hosting ? "Yêu cầu Hosting của tôi" : "Yêu cầu Public Cloud của tôi"}
          tickets={tickets}
          storefront={storefront}
          orders={[{ id: orderId, code: orderCode, paid: orderPaid }]}
        />
      ) : (
        <p className={CARD_META_CLASS}>Chưa có yêu cầu hỗ trợ gắn với dịch vụ này. Gửi yêu cầu ở khung bên trên khi cần KEYON xử lý.</p>
      )}
    </div>
  );
}

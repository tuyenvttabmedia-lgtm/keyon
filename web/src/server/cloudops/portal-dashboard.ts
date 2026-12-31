import { prisma } from "@/lib/db";
import { customerOrderWhere } from "@/server/org/customer-order-access";
import { listCustomerCloudServices } from "@/server/cloudops/access";
import { cloudServiceSpecs, cloudOperationLabel, cloudOperationStatusLabel, portalPlanLabel } from "@/server/cloudops/portal-view";
import { cloudOpsProviderStateLabel } from "@/server/cloudops/sync";
import { cloudServiceLifecycleLabel } from "@/server/cloudops/lifecycle";
import { cloudFamilyLabel, cloudFamilyLifecycleLabel } from "@/server/cloudops/family";
import { cloudOpsDatacenterLabel } from "@/server/cloudops/sellable";
import { parseCloudOpsVnPublicSku } from "@/lib/cloudops-vn-public";
import { CLOUD_VN_ADDONS_NONE, cloudVnEffectiveResources } from "@/lib/cloudops-vn-addons";
import { readCloudVnOrderConfigs } from "@/server/cloudops/cloudnest/addons";

export type PortalMachineRow = {
  id: string;
  family: string;
  name: string;
  plan: string;
  sku: string;
  orderId: string;
  orderCode: string;
  osImage: string;
  datacenter: string;
  datacenterLabel: string;
  cpu: string;
  ram: string;
  storage: string;
  spec: string;
  ipv4: string;
  providerState: string | null;
  serviceStatus: string;
  stateLabel: string;
  lifecycleLabel: string;
  activityLabel: string;
  expiresLabel: string;
  daysLeft: number;
  active: boolean;
  lastSyncedLabel: string;
  providerExpiresLabel: string;
  /** False for a Vietnam VPS bought without a backup plan. */
  hasBackup: boolean;
  hasSnapshot: boolean;
};

export async function loadPortalDashboard(actor: { id: string; email: string }) {
  const services = await listCustomerCloudServices(actor);
  const configs = await readCloudVnOrderConfigs(services.filter((row) => parseCloudOpsVnPublicSku(row.sku)).map((row) => row.orderItemId));
  const specsOf = (service: (typeof services)[number]) => {
    const vn = parseCloudOpsVnPublicSku(service.sku);
    const config = configs.get(service.orderItemId);
    if (!vn || !config) return cloudServiceSpecs(service.orderItem.variant.planSpecs);
    const total = cloudVnEffectiveResources(vn.plan, config);
    return { cpu: `${total.vcpu} vCPU`, ram: `${total.ramGb} GB`, storage: `${total.diskGb} GB` };
  };
  const machines: PortalMachineRow[] = services.map((service) => {
    const resource =
      service.resources.find((row) => row.kind === "VPS" || row.kind === "DEDICATED_SERVER" || row.kind === "PROJECT") ??
      service.resources[0];
    const specs = specsOf(service);
    const plan = portalPlanLabel(service.orderItem.variant.product.name, service.orderItem.variant.name);
    const spec = [specs.cpu, specs.ram, specs.storage].filter(Boolean).join(" / ") || plan;
    const daysLeft = Math.ceil((service.expiresAt.getTime() - Date.now()) / (24 * 60 * 60 * 1000));
    const runningDays = Math.max(0, Math.floor((Date.now() - service.startsAt.getTime()) / (24 * 60 * 60 * 1000)));
    const providerState = resource?.providerState ?? null;
    return {
      id: service.id,
      family: service.family,
      name: resource?.hostname || resource?.providerResourceId || service.osImage || cloudFamilyLabel(service.family),
      plan,
      sku: service.sku,
      orderId: service.orderId,
      orderCode: service.order.code,
      osImage: service.osImage,
      datacenter: service.datacenter,
      datacenterLabel: cloudOpsDatacenterLabel(service.datacenter) || service.datacenter,
      cpu: specs.cpu || "",
      ram: specs.ram || "",
      storage: specs.storage || "",
      spec,
      ipv4: resource?.ipv4 || "Đang cấp",
      providerState,
      serviceStatus: service.status,
      stateLabel: cloudOpsProviderStateLabel(providerState) ?? "Đã ghi nhận",
      lifecycleLabel:
        service.family === "VPS"
          ? cloudServiceLifecycleLabel({
              status: service.status,
              expiresAt: service.expiresAt,
              renewalStatus: service.renewals[0]?.status,
              resourceState: resource?.providerState,
            })
          : cloudFamilyLifecycleLabel({
              family: service.family,
              status: service.status,
              lifecyclePhase: service.lifecyclePhase,
              expiresAt: service.expiresAt,
            }) ?? "Đã ghi nhận",
      activityLabel:
        providerState === "running"
          ? `Hoạt động ${runningDays} ngày`
          : providerState === "stopped"
            ? "Đã dừng"
            : cloudOpsProviderStateLabel(providerState) ?? "Đã ghi nhận",
      expiresLabel: service.expiresAt.toLocaleDateString("vi-VN"),
      daysLeft,
      active: service.status === "ACTIVE" && service.expiresAt.getTime() >= Date.now(),
      lastSyncedLabel: resource?.lastSyncedAt ? resource.lastSyncedAt.toLocaleString("vi-VN") : "Chưa đồng bộ",
      providerExpiresLabel: resource?.providerExpiresAt ? resource.providerExpiresAt.toLocaleDateString("vi-VN") : "",
      hasBackup: parseCloudOpsVnPublicSku(service.sku) ? Boolean((configs.get(service.orderItemId) ?? CLOUD_VN_ADDONS_NONE).backup) : true,
      hasSnapshot: !parseCloudOpsVnPublicSku(service.sku),
    };
  });

  const serviceIds = services.map((service) => service.id);
  const operations =
    serviceIds.length === 0
      ? []
      : await prisma.cloudOperation.findMany({
          where: { cloudServiceId: { in: serviceIds } },
          orderBy: { createdAt: "desc" },
          take: 8,
          select: {
            id: true,
            type: true,
            status: true,
            createdAt: true,
            cloudServiceId: true,
          },
        });
  const serviceOperations = operations.filter((row) => row.cloudServiceId);

  const orderWhere = await customerOrderWhere(actor);
  const orders = await prisma.order.findMany({
    where: {
      ...orderWhere,
      items: { some: { cloudService: { isNot: null } } },
    },
    orderBy: { createdAt: "desc" },
    take: 30,
    select: {
      id: true,
      code: true,
      status: true,
      paidAt: true,
      createdAt: true,
      totalVnd: true,
    },
  });

  const networkUsage = services.flatMap((service) =>
    service.usageRecords
      .filter((row) => row.meter === "NETWORK")
      .map((row) => ({
        id: row.id,
        serviceId: service.id,
        quantity: row.quantity.toString(),
        unit: row.unit,
        periodStart: row.periodStart,
        periodEnd: row.periodEnd,
      })),
  );

  const focus = services.find((service) => service.family === "VPS") ?? services[0] ?? null;
  const focusResource =
    focus?.resources.find((row) => row.kind === "VPS" || row.kind === "DEDICATED_SERVER" || row.kind === "PROJECT") ??
    focus?.resources[0] ??
    null;
  const focusSpecs = focus ? specsOf(focus) : null;

  return {
    services,
    machines,
    activeVps: machines.filter((row) => row.family === "VPS" && row.active).length,
    expiringSoon: machines.filter((row) => row.active && row.daysLeft <= 14).length,
    operations: serviceOperations.map((row) => ({
      id: row.id,
      serviceId: row.cloudServiceId as string,
      label: `${cloudOperationLabel(row.type)} · ${cloudOperationStatusLabel(row.status)}`,
      atLabel: row.createdAt.toLocaleString("vi-VN"),
    })),
    orders: orders.map((order) => ({
      id: order.id,
      code: order.code,
      status: order.status,
      paid: Boolean(order.paidAt) || order.status === "PAID" || order.status === "COMPLETED" || order.status === "FULFILLING",
      paidAt: order.paidAt,
      createdLabel: order.createdAt.toLocaleDateString("vi-VN"),
      totalVnd: order.totalVnd,
    })),
    networkUsage,
    focus: focus
      ? {
          id: focus.id,
          hasSnapshot: !parseCloudOpsVnPublicSku(focus.sku),
          hasBackup: parseCloudOpsVnPublicSku(focus.sku) ? Boolean(configs.get(focus.orderItemId)?.backup) : true,
          name: focusResource?.hostname || focusResource?.providerResourceId || focus.osImage,
          cpu: focusSpecs?.cpu || null,
          ram: focusSpecs?.ram || null,
          storage: focusSpecs?.storage || null,
          providerState: focusResource?.providerState ?? null,
          family: focus.family,
        }
      : null,
  };
}

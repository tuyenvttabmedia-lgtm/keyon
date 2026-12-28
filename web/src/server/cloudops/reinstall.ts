import { getCustomerCloudService } from "@/server/cloudops/access";
import { cloudOpsReinstallEnabled } from "@/server/cloudops/gates";
import { mappingOsImages } from "@/server/cloudops/pricing";
import { prisma } from "@/lib/db";
import { CLOUDOPS_CLOUDNEST_ACCOUNT_ID, isOvhCloudAccount } from "@/lib/cloudops-providers";
import { runCloudNestReinstall } from "@/server/cloudops/cloudnest/lifecycle";
import { finishCloudOperation } from "@/server/cloudops/operations";
import { beginLockedCloudOperation, findConflictingCloudOperation } from "@/server/cloudops/resource-lock";
import type { CustomerActor } from "@/server/org/customer-order-access";
import { cloudOpsFamilyAllowsVpsWorkflow } from "@/server/cloudops/family";

export async function readCustomerCloudReinstallOffer(actor: CustomerActor, serviceId: string) {
  const service = await getCustomerCloudService(actor, serviceId);
  if (!service || !isOvhCloudAccount(service.providerAccountId)) return null;
  const mapping = await prisma.cloudPlanMapping.findUnique({ where: { sku: service.sku } });
  return {
    enabled: cloudOpsReinstallEnabled(),
    osImages: mappingOsImages(mapping?.osImages),
    currentOs: service.osImage,
  };
}

export async function requestCustomerCloudReinstall(input: {
  actor: CustomerActor;
  serviceId: string;
  confirm: boolean;
  confirmAgain: boolean;
  osImage?: string;
}) {
  const service = await getCustomerCloudService(input.actor, input.serviceId);
  if (!service) return { ok: false as const, status: 404, error: "Không tìm thấy máy" };
  if (!cloudOpsFamilyAllowsVpsWorkflow(service.family)) {
    return { ok: false as const, status: 409, error: "Cài lại máy chỉ áp dụng cho VPS." };
  }
  if (service.providerAccountId === CLOUDOPS_CLOUDNEST_ACCOUNT_ID) {
    return runCloudNestReinstall(service, input.actor, input);
  }
  if (!isOvhCloudAccount(service.providerAccountId)) {
    return { ok: false as const, status: 409, error: "Thao tác này chưa mở cho máy." };
  }
  if (!cloudOpsReinstallEnabled()) {
    return { ok: false as const, status: 409, error: "Cài lại máy đang tắt." };
  }
  if (!input.confirm || !input.confirmAgain) {
    return { ok: false as const, status: 400, error: "Xác nhận mất dữ liệu hai lần trước khi cài lại máy." };
  }
  const offer = await readCustomerCloudReinstallOffer(input.actor, input.serviceId);
  if (input.osImage && offer && !offer.osImages.includes(input.osImage)) {
    return { ok: false as const, status: 400, error: "Hệ điều hành này chưa được hỗ trợ." };
  }
  const open = await findConflictingCloudOperation(service.id);
  if (open) {
    return { ok: false as const, status: 409, error: "Máy đang có thao tác chưa xong." };
  }
  const claimed = await beginLockedCloudOperation({
    type: "REINSTALL",
    idempotencyKey: `cloudops-reinstall:${service.id}:${Date.now()}`,
    actorId: input.actor.id,
    actorSource: "CUSTOMER",
    cloudServiceId: service.id,
    cloudResourceId: service.resources[0]?.id,
    orderId: service.orderId,
    orderItemId: service.orderItemId,
    providerResourceId: service.resources[0]?.providerResourceId,
  });
  if (claimed.blocked || !claimed.operation || claimed.replay) {
    return { ok: false as const, status: 409, error: "Máy đang có thao tác chưa xong." };
  }
  await finishCloudOperation(claimed.operation.id, {
    status: "FAILED",
    retryEligible: false,
    safeErrorCode: "REINSTALL_NOT_ACCEPTED",
    safeErrorMessage: "Cài lại máy chưa được mở trên máy thật.",
  });
  return {
    ok: false as const,
    status: 409,
    error: "Cài lại máy chưa được mở trên máy thật.",
  };
}

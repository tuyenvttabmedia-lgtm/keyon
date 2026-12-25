import { getCustomerCloudService } from "@/server/cloudops/access";
import { cloudOpsReinstallEnabled } from "@/server/cloudops/gates";
import { findOpenCloudOperation } from "@/server/cloudops/operations";
import type { CustomerActor } from "@/server/org/customer-order-access";

export async function requestCustomerCloudReinstall(input: {
  actor: CustomerActor;
  serviceId: string;
  confirm: boolean;
}) {
  if (!cloudOpsReinstallEnabled()) {
    return { ok: false as const, status: 409, error: "Cài lại máy đang tắt." };
  }
  const service = await getCustomerCloudService(input.actor, input.serviceId);
  if (!service) return { ok: false as const, status: 404, error: "Không tìm thấy máy" };
  if (!input.confirm) {
    return { ok: false as const, status: 400, error: "Xác nhận cài lại máy trước khi tiếp tục." };
  }
  const open = await findOpenCloudOperation({ cloudServiceId: service.id });
  if (open) {
    return { ok: false as const, status: 409, error: "Máy đang có thao tác chưa xong." };
  }
  return {
    ok: false as const,
    status: 409,
    error: "Cài lại máy chưa được mở trên máy thật.",
  };
}

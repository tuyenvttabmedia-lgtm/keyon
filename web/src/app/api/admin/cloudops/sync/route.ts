import { NextResponse } from "next/server";
import { audit } from "@/lib/audit";
import { toErrorResponse } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";
import { requireStaffSession } from "@/server/auth/require-staff";
import { syncCloudOpsResources } from "@/server/cloudops/sync";
import { beginCloudOperation, finishCloudOperation } from "@/server/cloudops/operations";

export async function POST() {
  try {
    const session = await requireStaffSession({ capability: "fulfillment" });
    const rl = await rateLimit(`cloudops-sync:${session.id}`, 20);
    if (!rl.ok) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }
    const operation = await beginCloudOperation({
      type: "SYNC",
      idempotencyKey: `cloudops-sync:${session.id}:${Date.now()}`,
      actorId: session.id,
      actorSource: "ADMIN",
    });
    const result = await syncCloudOpsResources();
    await finishCloudOperation(operation.id, {
      status: result.configured && result.reachable ? "SUCCEEDED" : "FAILED",
      reconciliationNote: result.configured
        ? `Đồng bộ ${result.synced} máy`
        : "Chưa cấu hình kết nối OVHcloud",
      safeErrorMessage: result.configured && !result.reachable ? "Chưa đọc được tài khoản OVHcloud" : null,
      retryEligible: result.configured && !result.reachable,
    });
    await audit("cloudops.readonly_sync", "CloudProviderAccount", "cloudops-ovh-we", session.id, {
      reachable: result.reachable,
      providerMachineCount: result.providerMachineCount,
      synced: result.synced,
      missing: result.missing,
      unknown: result.unknown,
    });
    return NextResponse.json(result);
  } catch (error) {
    return toErrorResponse(error);
  }
}

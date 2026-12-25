import { NextResponse } from "next/server";
import { readPortalSession } from "@/server/cloudops/portal-session";
import { getCustomerCloudService } from "@/server/cloudops/access";
import { listCloudOperations } from "@/server/cloudops/operations";
import { cloudOperationLabel, cloudOperationStatusLabel } from "@/server/cloudops/portal-view";
import { portalCustomerActionError } from "@/lib/portal-copy";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await readPortalSession();
  if (!session) {
    return NextResponse.json({ error: portalCustomerActionError("Unauthorized") }, { status: 401 });
  }
  const { id } = await context.params;
  const service = await getCustomerCloudService({ id: session.id, email: session.email }, id);
  if (!service) {
    return NextResponse.json({ error: "Không tìm thấy máy" }, { status: 404 });
  }
  const rows = await listCloudOperations({ cloudServiceId: service.id }, 20);
  return NextResponse.json({
    operations: rows.map((row) => ({
      id: row.id,
      type: cloudOperationLabel(row.type),
      status: cloudOperationStatusLabel(row.status),
      createdAt: row.createdAt.toISOString(),
      message: row.safeErrorMessage ? portalCustomerActionError(row.safeErrorMessage) : null,
    })),
  });
}

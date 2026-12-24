import { NextResponse } from "next/server";
import { readSession } from "@/lib/auth";
import { getCustomerCloudService } from "@/server/cloudops/access";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await readSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await context.params;
  const service = await getCustomerCloudService(
    { id: session.id, email: session.email },
    id,
  );
  if (!service) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const resource = service.resources[0];
  return NextResponse.json({
    id: service.id,
    orderCode: service.order.code,
    ipv4: resource?.ipv4 ?? null,
    osImage: service.osImage,
    datacenter: service.datacenter,
    expiresAt: service.expiresAt.toISOString(),
    status: service.status,
    providerState: resource?.providerState ?? null,
  });
}

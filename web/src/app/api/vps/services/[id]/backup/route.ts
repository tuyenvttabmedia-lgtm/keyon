import { NextResponse } from "next/server";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { rateLimit } from "@/lib/rate-limit";
import { readPortalSession } from "@/server/cloudops/portal-session";
import { restoreCustomerCloudBackup } from "@/server/cloudops/recovery";
import { portalCustomerActionError } from "@/lib/portal-copy";

const schema = z.object({
  restorePoint: z.string().min(1),
  confirm: z.boolean(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await readPortalSession();
  if (!session) {
    return NextResponse.json({ error: portalCustomerActionError("Unauthorized") }, { status: 401 });
  }
  const limited = await rateLimit(`cloudops-backup:${session.id}`, 10);
  if (!limited.ok) {
    return NextResponse.json({ error: portalCustomerActionError("Too many requests") }, { status: 429 });
  }
  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Chọn điểm sao lưu" }, { status: 400 });
  }
  const { id } = await context.params;
  const result = await restoreCustomerCloudBackup({
    actor: { id: session.id, email: session.email },
    serviceId: id,
    restorePoint: parsed.data.restorePoint,
    confirm: parsed.data.confirm === true,
    idempotencyKey: req.headers.get("idempotency-key"),
  });
  if (!result.ok) {
    return NextResponse.json({ error: portalCustomerActionError(result.error) }, { status: result.status });
  }
  await audit("cloudops.portal_backup_restore", "CloudService", id, session.id, {
    restorePoint: parsed.data.restorePoint,
  });
  return NextResponse.json({ ok: true });
}

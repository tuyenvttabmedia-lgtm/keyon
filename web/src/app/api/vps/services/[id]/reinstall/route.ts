import { NextResponse } from "next/server";
import { z } from "zod";
import { rateLimit } from "@/lib/rate-limit";
import { readPortalSession } from "@/server/cloudops/portal-session";
import { requestCustomerCloudReinstall } from "@/server/cloudops/reinstall";

const schema = z.object({
  confirm: z.boolean(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await readPortalSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const limited = await rateLimit(`cloudops-reinstall:${session.id}`, 5);
  if (!limited.ok) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }
  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Xác nhận thao tác trước khi tiếp tục." }, { status: 400 });
  }
  const { id } = await context.params;
  const result = await requestCustomerCloudReinstall({
    actor: { id: session.id, email: session.email },
    serviceId: id,
    confirm: parsed.data.confirm === true,
  });
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ ok: true });
}

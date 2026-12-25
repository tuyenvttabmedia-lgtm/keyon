import { NextResponse } from "next/server";
import { z } from "zod";
import { rateLimit } from "@/lib/rate-limit";
import { readPortalSession } from "@/server/cloudops/portal-session";
import { requestCustomerCloudReinstall } from "@/server/cloudops/reinstall";
import { portalCustomerActionError } from "@/lib/portal-copy";

const schema = z.object({
  confirm: z.boolean(),
  confirmAgain: z.boolean(),
  osImage: z.string().optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await readPortalSession();
  if (!session) {
    return NextResponse.json({ error: portalCustomerActionError("Unauthorized") }, { status: 401 });
  }
  const limited = await rateLimit(`cloudops-reinstall:${session.id}`, 5);
  if (!limited.ok) {
    return NextResponse.json({ error: portalCustomerActionError("Too many requests") }, { status: 429 });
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
    confirmAgain: parsed.data.confirmAgain === true,
    osImage: parsed.data.osImage,
  });
  if (!result.ok) {
    return NextResponse.json({ error: portalCustomerActionError(result.error) }, { status: result.status });
  }
  return NextResponse.json({ ok: true });
}

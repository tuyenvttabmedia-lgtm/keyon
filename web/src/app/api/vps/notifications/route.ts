import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { readPortalSession } from "@/server/cloudops/portal-session";
import { portalCustomerActionError } from "@/lib/portal-copy";

const schema = z.object({
  id: z.string().trim().min(1).optional(),
  all: z.boolean().optional(),
});

export async function POST(req: Request) {
  const session = await readPortalSession();
  if (!session) {
    return NextResponse.json({ error: portalCustomerActionError("Unauthorized") }, { status: 401 });
  }
  const limited = await rateLimit(`portal-notifications:${session.id}`, 40);
  if (!limited.ok) {
    return NextResponse.json({ error: portalCustomerActionError("Too many requests") }, { status: 429 });
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success || (!parsed.data.id && !parsed.data.all)) {
    return NextResponse.json({ error: "Yêu cầu chưa hợp lệ" }, { status: 400 });
  }
  await prisma.userNotification.updateMany({
    where: {
      userId: session.id,
      readAt: null,
      ...(parsed.data.all ? {} : { id: parsed.data.id }),
    },
    data: { readAt: new Date() },
  });
  return NextResponse.json({ ok: true });
}

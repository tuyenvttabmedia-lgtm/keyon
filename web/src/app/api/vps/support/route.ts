import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { customerCanAccessOrder } from "@/server/org/customer-order-access";
import { readPortalSession } from "@/server/cloudops/portal-session";
import { portalCustomerActionError } from "@/lib/portal-copy";

const schema = z.object({
  subject: z.string().trim().min(3).max(200),
  body: z.string().trim().min(5).max(5000),
  orderId: z.string().trim().min(1).optional(),
});

export async function POST(req: Request) {
  const session = await readPortalSession();
  if (!session) {
    return NextResponse.json({ error: portalCustomerActionError("Unauthorized") }, { status: 401 });
  }
  const limited = await rateLimit(`portal-ticket:${session.id}`, 20);
  if (!limited.ok) {
    return NextResponse.json({ error: portalCustomerActionError("Too many requests") }, { status: 429 });
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Nội dung yêu cầu chưa hợp lệ" }, { status: 400 });
  }
  if (parsed.data.orderId) {
    const order = await prisma.order.findUnique({
      where: { id: parsed.data.orderId },
      select: { id: true, userId: true, email: true },
    });
    const allowed = order ? await customerCanAccessOrder({ id: session.id, email: session.email }, order) : false;
    if (!allowed) {
      return NextResponse.json({ error: "Không tìm thấy đơn" }, { status: 404 });
    }
  }
  const ticket = await prisma.supportTicket.create({
    data: {
      userId: session.id,
      subject: parsed.data.subject,
      body: parsed.data.body,
      orderId: parsed.data.orderId,
    },
    select: { id: true, subject: true, orderId: true },
  });
  await prisma.userNotification.create({
    data: {
      userId: session.id,
      title: "Yêu cầu hỗ trợ đã được ghi nhận",
      body: ticket.subject,
      href: ticket.orderId ? `/support?order=${encodeURIComponent(ticket.orderId)}` : "/support",
    },
  });
  return NextResponse.json({ ticket: { id: ticket.id } });
}

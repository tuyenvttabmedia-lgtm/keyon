import { prisma } from "@/lib/db";
import { enqueueEmail } from "@/server/queue";
import { childLogger } from "@/lib/logger";

const log = childLogger("cloudops-notice");

/** Customer notice using the existing email queue and UserNotification. Same title and href are not sent twice. */
export async function notifyCloudCustomer(input: {
  userId?: string | null;
  email: string;
  title: string;
  body: string;
  href: string;
  skipEmail?: boolean;
}) {
  const title = input.title.replace(/^\[KEYON\]\s*/, "").slice(0, 180);
  const body = input.body.slice(0, 500);
  if (input.userId) {
    const existing = await prisma.userNotification.findFirst({
      where: { userId: input.userId, title, href: input.href },
      select: { id: true },
    });
    if (existing) return false;
    await prisma.userNotification.create({
      data: { userId: input.userId, title, body, href: input.href },
    });
  }
  if (!input.skipEmail) {
    await enqueueEmail({
      type: "generic",
      to: input.email,
      subject: `[KEYON] ${title}`,
      text: body,
      html: `<p>${body}</p>`,
    }).catch((err) => log.warn({ err }, "cloud customer email enqueue failed"));
  }
  return true;
}

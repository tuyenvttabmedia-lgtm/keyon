import { NextResponse } from "next/server";
import { z } from "zod";
import { readSession } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { toErrorResponse } from "@/lib/errors";
import { createCloudRenewalOrder } from "@/server/cloudops/renewal";

const schema = z.object({
  sku: z.string().min(1),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await readSession();
    if (!session || session.role !== "CUSTOMER") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const limited = await rateLimit(`cloudops-renew:${session.id}`, 10);
    if (!limited.ok) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Chọn thời hạn gia hạn" }, { status: 400 });
    }
    const { id } = await context.params;
    const result = await createCloudRenewalOrder({
      actor: { id: session.id, email: session.email },
      serviceId: id,
      sku: parsed.data.sku,
    });
    return NextResponse.json({ orderId: result.orderId });
  } catch (error) {
    return toErrorResponse(error, "cloudops-renew");
  }
}

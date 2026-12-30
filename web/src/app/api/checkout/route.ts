import { NextResponse } from "next/server";
import { z } from "zod";
import { readSession } from "@/lib/auth";
import { createCheckoutOrder } from "@/server/checkout";
import { toErrorResponse } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";
import { CHECKOUT_QUANTITY_CEILING } from "@/lib/variant-quantity-rules";

const schema = z.object({
  variantId: z.string().min(1),
  email: z.string().email(),
  quantity: z.number().int().min(1).max(CHECKOUT_QUANTITY_CEILING).optional(),
  osImage: z.string().trim().min(1).max(80).optional(),
  datacenter: z.string().trim().min(2).max(32).optional(),
  domain: z.string().trim().min(3).max(253).optional(),
  addons: z
    .object({
      addCpu: z.number().int().min(0).max(16).optional(),
      addRamGb: z.number().int().min(0).max(64).optional(),
      addDiskGb: z.number().int().min(0).max(500).optional(),
      addIp: z.number().int().min(0).max(8).optional(),
      backup: z.enum(["", "7d", "30d"]).optional(),
      region: z.enum(["auto", "hcm", "hn"]).optional(),
    })
    .optional(),
});

export async function POST(req: Request) {
  try {
    const ip = req.headers.get("x-forwarded-for") ?? "local";
    const rl = await rateLimit(`checkout:${ip}`);
    if (!rl.ok) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }
    const session = await readSession();
    const body = schema.parse(await req.json());
    const result = await createCheckoutOrder({
      variantId: body.variantId,
      email: session?.email ?? body.email,
      userId: session?.id,
      quantity: body.quantity ?? 1,
      osImage: body.osImage,
      datacenter: body.datacenter,
      domain: body.domain,
      addons: body.addons,
    });
    return NextResponse.json({
      orderId: result.order.id,
      code: result.order.code,
      paymentReference: result.paymentReference,
      instructions: result.instructions,
    });
  } catch (e) {
    return toErrorResponse(e, "checkout");
  }
}

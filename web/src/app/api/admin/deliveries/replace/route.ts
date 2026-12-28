import { NextResponse } from "next/server";
import { z } from "zod";
import { replaceDelivery } from "@/server/fulfillment/replace";
import { AppError, toErrorResponse } from "@/lib/errors";
import { requireStaffSession } from "@/server/auth/require-staff";
import { prisma } from "@/lib/db";
import { isCloudOpsOrderSku } from "@/lib/cloudops-order";
import { isCloudOpsVnSku } from "@/lib/cloudops-vn";
import {
  parseCloudOpsManualInput,
  serializeCloudOpsManualRecord,
  type CloudOpsManualRecord,
} from "@/lib/cloudops-manual-delivery";
import { recordCloudOpsHandoff } from "@/server/cloudops/handoff";

const schema = z.object({
  deliveryId: z.string().min(1),
  plainPayload: z.string().min(1),
  reason: z.string().optional(),
});

export async function POST(req: Request) {
  try {
    const session = await requireStaffSession({ capability: "fulfillment" });
    const body = schema.parse(await req.json());
    const current = await prisma.delivery.findUnique({
      where: { id: body.deliveryId },
      include: { orderItem: { include: { variant: true } } },
    });
    if (!current) throw new AppError("Delivery not found", 404);

    let plainPayload = body.plainPayload;
    let record: CloudOpsManualRecord | null = null;
    if (isCloudOpsVnSku(current.orderItem.variant.sku)) {
      try {
        plainPayload = serializeCloudOpsManualRecord(
          parseCloudOpsManualInput(body.plainPayload, { sku: current.orderItem.variant.sku, orderTitle: current.orderItem.title }),
        );
      } catch (error) {
        throw new AppError(error instanceof Error ? error.message : "Bản ghi VPS không hợp lệ", 400, "CLOUDOPS_MANUAL_INVALID");
      }
    }
    if (isCloudOpsOrderSku(current.orderItem.variant.sku)) {
      try {
        record = parseCloudOpsManualInput(body.plainPayload, {
          sku: current.orderItem.variant.sku,
          orderTitle: current.orderItem.title,
        });
        plainPayload = serializeCloudOpsManualRecord(record);
      } catch (error) {
        throw new AppError(
          error instanceof Error ? error.message : "Bản ghi VPS không hợp lệ",
          400,
          "CLOUDOPS_MANUAL_INVALID",
        );
      }
    }

    const delivery = await replaceDelivery({
      deliveryId: body.deliveryId,
      plainPayload,
      actorId: session.id,
      reason: body.reason,
    });
    if (record) {
      const { verifyCloudOpsMachineReady } = await import("@/server/cloudops/ready");
      const ready = await verifyCloudOpsMachineReady({
        serviceName: record.serviceName,
        ipv4: record.ipv4,
      });
      if (!ready.ok) {
        throw new AppError(ready.note, 409, "CLOUDOPS_NOT_READY");
      }
      await recordCloudOpsHandoff({
        orderItemId: current.orderItemId,
        record,
      });
    }
    return NextResponse.json({ ok: true, deliveryId: delivery.id });
  } catch (e) {
    return toErrorResponse(e, "delivery.replace");
  }
}

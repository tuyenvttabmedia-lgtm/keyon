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
import { assertCloudOpsHandoffOwner, recordCloudOpsHandoff } from "@/server/cloudops/handoff";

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

    let verified: { hostname: string } | null = null;
    if (record) {
      const renewal = await prisma.cloudRenewal.findUnique({ where: { orderItemId: current.orderItemId }, select: { id: true } });
      if (renewal) throw new AppError("Không thay thông tin bàn giao của đơn gia hạn", 409, "CLOUDOPS_RENEWAL");
      await assertCloudOpsHandoffOwner(current.orderItemId, record.serviceName);
      const { verifyCloudOpsMachineReady } = await import("@/server/cloudops/ready");
      const ready = await verifyCloudOpsMachineReady({
        serviceName: record.serviceName,
        ipv4: record.ipv4,
        sku: current.orderItem.variant.sku,
      });
      if (!ready.ok) {
        throw new AppError(ready.note, 409, "CLOUDOPS_NOT_READY");
      }
      verified = { hostname: ready.hostname };
    }

    const delivery = await replaceDelivery({
      deliveryId: body.deliveryId,
      plainPayload,
      actorId: session.id,
      reason: body.reason,
    });
    if (record) {
      await recordCloudOpsHandoff({
        orderItemId: current.orderItemId,
        record,
        verified,
      });
    }
    return NextResponse.json({ ok: true, deliveryId: delivery.id });
  } catch (e) {
    return toErrorResponse(e, "delivery.replace");
  }
}

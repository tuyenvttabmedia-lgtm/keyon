import { NextResponse } from "next/server";
import { z } from "zod";
import { completeManualDelivery } from "@/server/fulfillment";
import { AppError, toErrorResponse } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";
import { requireStaffSession } from "@/server/auth/require-staff";
import { prisma } from "@/lib/db";
import { audit } from "@/lib/audit";
import { isCloudOpsOrderSku } from "@/lib/cloudops-order";
import { isCloudOpsVnSku } from "@/lib/cloudops-vn";
import { cloudOpsPaymentBlockReason } from "@/server/cloudops/payment-gate";
import {
  cloudOpsManualAuditMeta,
  cloudOpsManualDisplayHint,
  parseCloudOpsManualInput,
  serializeCloudOpsManualRecord,
} from "@/lib/cloudops-manual-delivery";
import {
  customerNoteContainsKey,
  customerNoteContainsPassword,
  normalizeCustomerNote,
} from "@/lib/customer-delivery-note";

const schema = z.object({
  jobId: z.string().min(1),
  plainPayload: z.string().min(1),
  customerNote: z.string().max(4000).optional(),
});

function readCustomerNote(raw: unknown): string | null {
  try {
    return normalizeCustomerNote(raw);
  } catch (error) {
    throw new AppError(
      error instanceof Error ? error.message : "Lưu ý cho khách không hợp lệ",
      400,
      "CUSTOMER_NOTE_INVALID",
    );
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireStaffSession({ capability: "fulfillment" });
    const rl = await rateLimit(`fulfill-complete:${session.id}`, 60);
    if (!rl.ok) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }
    const body = schema.parse(await req.json());
    const job = await prisma.fulfillmentJob.findUnique({
      where: { id: body.jobId },
      include: {
        order: { include: { payments: { select: { status: true } } } },
        orderItem: { include: { variant: true } },
      },
    });
    if (!job) throw new AppError("Không tìm thấy việc giao", 404, "JOB_NOT_FOUND");

    let plainPayload = body.plainPayload;
    let displayHint: string | undefined;
    const renewal = await prisma.cloudRenewal.findUnique({
      where: { orderItemId: job.orderItemId },
      select: { id: true },
    });
    if (renewal) {
      throw new AppError("Đơn gia hạn được hoàn tất sau khi máy được gia hạn", 409, "CLOUDOPS_RENEWAL");
    }
    if (isCloudOpsVnSku(job.orderItem.variant.sku)) {
      throw new AppError("VPS Việt Nam được bàn giao tự động khi máy sẵn sàng. Dùng đối soát cấp phát.", 409, "CLOUDOPS_AUTO_DELIVERY");
    }
    if (isCloudOpsOrderSku(job.orderItem.variant.sku)) {
      const paymentBlock = cloudOpsPaymentBlockReason(job.order);
      if (paymentBlock) {
        throw new AppError(paymentBlock, 409, "PAYMENT_REQUIRED");
      }
      try {
        const record = parseCloudOpsManualInput(body.plainPayload, {
          sku: job.orderItem.variant.sku,
          orderTitle: job.orderItem.title,
        });
        plainPayload = serializeCloudOpsManualRecord(record);
        displayHint = cloudOpsManualDisplayHint(record);
        if (customerNoteContainsPassword(record.note, record.password)) {
          throw new AppError("Không đưa mật khẩu vào ghi chú cho khách", 400, "CUSTOMER_NOTE_SECRET");
        }
        const { verifyCloudOpsMachineReady } = await import("@/server/cloudops/ready");
        const { assertCloudOpsHandoffOwner, recordCloudOpsHandoff } = await import("@/server/cloudops/handoff");
        await assertCloudOpsHandoffOwner(job.orderItemId, record.serviceName);
        const ready = await verifyCloudOpsMachineReady({
          serviceName: record.serviceName,
          ipv4: record.ipv4,
          sku: job.orderItem.variant.sku,
        });
        if (!ready.ok) {
          throw new AppError(ready.note, 409, "CLOUDOPS_NOT_READY");
        }
        await completeManualDelivery({
          jobId: body.jobId,
          plainPayload,
          displayHint,
          customerNote: record.note || null,
          actorId: session.id,
        });
        await recordCloudOpsHandoff({
          orderItemId: job.orderItemId,
          record,
          verified: { hostname: ready.hostname },
        });
        await audit(
          "cloudops.manual_record",
          "FulfillmentJob",
          job.id,
          session.id,
          cloudOpsManualAuditMeta(record),
        );
      } catch (error) {
        if (error instanceof AppError) throw error;
        throw new AppError(
          error instanceof Error ? error.message : "Bản ghi VPS không hợp lệ",
          400,
          "CLOUDOPS_MANUAL_INVALID",
        );
      }
      return NextResponse.json({ ok: true });
    }

    const customerNote = readCustomerNote(body.customerNote);
    if (
      customerNote &&
      job.orderItem.variant.deliverableType === "KEY" &&
      customerNoteContainsKey(customerNote, plainPayload)
    ) {
      throw new AppError("Không dán key vào lưu ý cho khách", 400, "CUSTOMER_NOTE_SECRET");
    }

    await completeManualDelivery({
      jobId: body.jobId,
      plainPayload,
      customerNote,
      actorId: session.id,
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return toErrorResponse(e, "fulfillment.complete");
  }
}

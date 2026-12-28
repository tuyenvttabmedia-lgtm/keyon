import { prisma } from "@/lib/db";
import { encryptPayload } from "@/lib/crypto";
import { audit } from "@/lib/audit";
import { AppError } from "@/lib/errors";
import { getFulfillmentStrategy } from "./registry";
import { hintFor } from "./types";
import { enqueueEmail } from "@/server/queue";
import { emailDeliveryReady, emailDeliveryResend } from "@/server/mail/templates";
import { childLogger } from "@/lib/logger";

const log = childLogger("fulfillment.engine");

export async function processFulfillmentForOrder(orderId: string) {
  const jobIdsToRun: string[] = [];

  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT id FROM "Order" WHERE id = ${orderId} FOR UPDATE`;
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: {
        items: { include: { variant: true } },
        fulfillmentJobs: true,
      },
    });
    if (!order) throw new AppError("Order not found", 404, "ORDER_NOT_FOUND");
    if (order.status !== "PAID" && order.status !== "FULFILLING") {
      return;
    }

    await tx.order.update({
      where: { id: orderId },
      data: { status: "FULFILLING" },
    });

    for (const item of order.items) {
      const already = order.fulfillmentJobs.find((j) => j.orderItemId === item.id);
      if (already) {
        if (
          already.status === "QUEUED" ||
          already.status === "PROCESSING" ||
          already.status === "FAILED" ||
          already.status === "WAITING_STOCK"
        ) {
          jobIdsToRun.push(already.id);
        }
        continue;
      }

      const job = await tx.fulfillmentJob.create({
        data: {
          orderId,
          orderItemId: item.id,
          strategy: item.variant.fulfillmentStrategy,
          status: "QUEUED",
        },
      });
      jobIdsToRun.push(job.id);
    }
  });

  for (const jobId of jobIdsToRun) {
    await runFulfillmentJob(jobId);
  }

  await refreshOrderCompletion(orderId);
}

export async function runFulfillmentJob(jobId: string) {
  const job = await prisma.fulfillmentJob.findUnique({
    where: { id: jobId },
    include: {
      orderItem: { include: { variant: true, deliveries: true } },
    },
  });
  if (!job) return;

  if (job.orderItem.deliveries.length > 0) {
    await prisma.fulfillmentJob.update({
      where: { id: jobId },
      data: { status: "SUCCEEDED", finishedAt: new Date() },
    });
    return;
  }

  await prisma.fulfillmentJob.update({
    where: { id: jobId },
    data: { status: "PROCESSING", startedAt: new Date() },
  });

  const handler = getFulfillmentStrategy(job.orderItem.variant.fulfillmentStrategy);
  log.info({ jobId, strategy: handler.strategy }, "execute strategy");
  await handler.execute({
    jobId: job.id,
    orderItemId: job.orderItemId,
    variant: job.orderItem.variant,
  });
}

/**
 * After restocking Instant pool: re-run WAITING_STOCK Instant job (reserve/consume only — no provider buy).
 */
export async function retryInstantWaitingStock(input: {
  jobId: string;
  actorId: string;
}) {
  const job = await prisma.fulfillmentJob.findUnique({
    where: { id: input.jobId },
    include: {
      orderItem: { include: { variant: true, deliveries: true } },
    },
  });
  if (!job) throw new AppError("Job not found", 404);
  if (job.status !== "WAITING_STOCK") {
    throw new AppError(`Job không ở WAITING_STOCK (hiện: ${job.status})`, 400);
  }
  if (job.strategy !== "INSTANT") {
    throw new AppError("Chỉ retry Instant từ License Pool", 400);
  }
  if (job.orderItem.deliveries.length > 0) {
    throw new AppError("Đã có delivery", 400);
  }

  await prisma.fulfillmentJob.update({
    where: { id: job.id },
    data: {
      status: "QUEUED",
      notes: "Retry Instant sau nhập kho",
      startedAt: null,
      finishedAt: null,
    },
  });

  await runFulfillmentJob(job.id);
  await refreshOrderCompletion(job.orderId);
  await audit("fulfillment.instant_retry", "FulfillmentJob", job.id, input.actorId, {
    orderItemId: job.orderItemId,
  });

  const refreshed = await prisma.fulfillmentJob.findUnique({
    where: { id: job.id },
    select: { status: true, notes: true },
  });
  return refreshed;
}

export async function completeManualDelivery(input: {
  jobId: string;
  plainPayload: string;
  actorId: string;
  displayHint?: string;
  customerNote?: string | null;
}) {
  const job = await prisma.fulfillmentJob.findUnique({
    where: { id: input.jobId },
    include: {
      order: true,
      orderItem: { include: { variant: true, deliveries: true } },
    },
  });
  if (!job) throw new AppError("Không tìm thấy việc giao", 404, "JOB_NOT_FOUND");
  if (job.orderItem.deliveries.length > 0) {
    if (job.status !== "SUCCEEDED") {
      await prisma.fulfillmentJob.update({
        where: { id: job.id },
        data: {
          status: "SUCCEEDED",
          finishedAt: new Date(),
          notes: "Đã có bàn giao — đóng job trùng",
        },
      });
      await audit("fulfillment.manual_complete", "FulfillmentJob", job.id, input.actorId, {
        duplicate: true,
      });
    }
    await refreshOrderCompletion(job.orderId);
    return;
  }
  if (
    !["WAITING_HUMAN", "WAITING_STOCK", "QUEUED", "PROCESSING", "FAILED"].includes(job.status)
  ) {
    throw new AppError(
      `Không hoàn tất được việc giao ở trạng thái ${job.status}`,
      400,
      "JOB_NOT_COMPLETABLE",
    );
  }

  const type = job.orderItem.variant.deliverableType;
  const payloadEnc = encryptPayload(input.plainPayload);

  await prisma.$transaction(async (tx) => {
    await tx.delivery.create({
      data: {
        orderItemId: job.orderItemId,
        fulfillmentJobId: job.id,
        deliverableType: type,
        payloadEnc,
        displayHint: input.displayHint ?? hintFor(type, input.plainPayload),
        customerNote: input.customerNote ?? null,
      },
    });
    await tx.fulfillmentJob.update({
      where: { id: job.id },
      data: { status: "SUCCEEDED", finishedAt: new Date(), notes: "Manual complete" },
    });
  });

  await audit("fulfillment.manual_complete", "FulfillmentJob", job.id, input.actorId);
  await refreshOrderCompletion(job.orderId);

  const mail = emailDeliveryReady({
    orderCode: job.order.code,
    orderId: job.order.id,
    productTitle: job.orderItem.title,
    customerNote: input.customerNote ?? null,
  });
  await enqueueEmail({
    type: "delivery_notice",
    to: job.order.email,
    ...mail,
  }).catch((err) => log.warn({ err }, "email enqueue failed"));
}

export async function refreshOrderCompletion(orderId: string) {
  const jobs = await prisma.fulfillmentJob.findMany({ where: { orderId } });
  if (jobs.length === 0) return;
  const allOk = jobs.every((j) => j.status === "SUCCEEDED");
  if (allOk) {
    await prisma.order.update({
      where: { id: orderId },
      data: { status: "COMPLETED", completedAt: new Date() },
    });
    await audit("order.completed", "Order", orderId, null);
  }
}

export async function resendDelivery(input: {
  deliveryId: string;
  actorId?: string;
  reason?: string;
  maxResends?: number;
}) {
  const max = input.maxResends ?? 5;
  const delivery = await prisma.delivery.findUnique({
    where: { id: input.deliveryId },
    include: { orderItem: { include: { order: true } } },
  });
  if (!delivery) throw new Error("Delivery not found");
  if (delivery.resendCount >= max) throw new Error("Resend limit reached");

  await prisma.$transaction(async (tx) => {
    await tx.delivery.update({
      where: { id: delivery.id },
      data: { resendCount: { increment: 1 } },
    });
    await tx.deliveryResend.create({
      data: {
        deliveryId: delivery.id,
        actorId: input.actorId,
        reason: input.reason ?? "resend",
      },
    });
  });

  await audit("delivery.resend", "Delivery", delivery.id, input.actorId ?? null, {
    count: delivery.resendCount + 1,
  });

  const count = delivery.resendCount + 1;
  const mail = emailDeliveryResend({
    orderCode: delivery.orderItem.order.code,
    resendCount: count,
  });
  await enqueueEmail({
    type: "delivery_notice",
    to: delivery.orderItem.order.email,
    ...mail,
  }).catch((err) => log.warn({ err }, "resend email enqueue failed"));

  return { ok: true, resendCount: count };
}

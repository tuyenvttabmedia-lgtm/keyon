import { NextResponse } from "next/server";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { AppError, toErrorResponse } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";
import { requireStaffSession } from "@/server/auth/require-staff";
import { provisionPaidCloudOrder } from "@/server/cloudops/provision";

const schema = z.object({
  jobId: z.string().min(1),
});

export async function POST(req: Request) {
  try {
    const session = await requireStaffSession({ capability: "fulfillment" });
    const rl = await rateLimit(`cloudops-provision:${session.id}`, 10);
    if (!rl.ok) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }
    const body = schema.parse(await req.json());
    const job = await prisma.fulfillmentJob.findUnique({
      where: { id: body.jobId },
      select: { id: true, orderItemId: true },
    });
    if (!job) throw new AppError("Không tìm thấy việc giao", 404, "JOB_NOT_FOUND");

    const result = await provisionPaidCloudOrder(job.orderItemId);
    await audit("cloudops.admin_provision", "FulfillmentJob", job.id, session.id, {
      status: result.status,
      serviceName: result.serviceName,
      ipv4: result.ipv4,
    });
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof Error && !(error instanceof AppError) && error.message.startsWith("Đơn")) {
      return toErrorResponse(new AppError(error.message, 400, "CLOUDOPS_PROVISION_INVALID"));
    }
    if (error instanceof Error && error.message.startsWith("Pilot")) {
      return toErrorResponse(new AppError(error.message, 400, "CLOUDOPS_PROVISION_INVALID"));
    }
    if (error instanceof Error && error.message.startsWith("Chỉ cấp phát")) {
      return toErrorResponse(new AppError(error.message, 400, "CLOUDOPS_PROVISION_INVALID"));
    }
    return toErrorResponse(error);
  }
}

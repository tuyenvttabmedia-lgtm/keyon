import { NextResponse } from "next/server";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { AppError, toErrorResponse } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";
import { requireStaffSession } from "@/server/auth/require-staff";
import { reconcileCloudProvision } from "@/server/cloudops/provision";

const schema = z.object({
  jobId: z.string().min(1),
  confirm: z.literal(true),
});

export async function POST(req: Request) {
  try {
    const session = await requireStaffSession({ capability: "fulfillment" });
    const limited = await rateLimit(`cloudops-provision-reconcile:${session.id}`, 20);
    if (!limited.ok) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }
    const body = schema.parse(await req.json());
    const job = await prisma.fulfillmentJob.findUnique({
      where: { id: body.jobId },
      select: { id: true, orderItemId: true },
    });
    if (!job) throw new AppError("Không tìm thấy việc giao", 404, "JOB_NOT_FOUND");
    const result = await reconcileCloudProvision(job.orderItemId);
    await audit("cloudops.provision_reconcile", "FulfillmentJob", job.id, session.id, {
      status: result.status,
      serviceName: result.serviceName,
    });
    return NextResponse.json(result);
  } catch (error) {
    return toErrorResponse(error);
  }
}

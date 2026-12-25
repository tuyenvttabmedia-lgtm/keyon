import { NextResponse } from "next/server";
import { z } from "zod";
import { toErrorResponse } from "@/lib/errors";
import { requireStaffSession } from "@/server/auth/require-staff";
import { acknowledgeCloudOpsAlert } from "@/server/cloudops/alerts";

const schema = z.object({ id: z.string().min(1) });

export async function POST(req: Request) {
  try {
    const session = await requireStaffSession({ capability: "fulfillment" });
    const body = schema.parse(await req.json());
    const row = await acknowledgeCloudOpsAlert(body.id, session.id);
    return NextResponse.json({ ok: Boolean(row) });
  } catch (error) {
    return toErrorResponse(error);
  }
}

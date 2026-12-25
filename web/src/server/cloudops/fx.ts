import { prisma } from "@/lib/db";
import { openCloudOpsAlert } from "@/server/cloudops/alerts";

const STALE_MS = 36 * 60 * 60 * 1000;

export async function readLatestCloudFx() {
  const snapshot = await prisma.cloudFxSnapshot.findFirst({
    orderBy: { capturedAt: "desc" },
  });
  if (!snapshot) {
    return {
      snapshot: null,
      stale: true,
      note: "Chưa có snapshot tỷ giá",
    };
  }
  const stale = Date.now() - snapshot.capturedAt.getTime() > STALE_MS;
  return {
    snapshot,
    stale,
    note: stale ? "Tỷ giá đã cũ. Giá vốn đang dùng snapshot gần nhất." : null,
  };
}

export async function refreshCloudFxSnapshot() {
  const latest = await readLatestCloudFx();
  if (!latest.snapshot) {
    await openCloudOpsAlert({
      level: "warn",
      code: "FX_MISSING",
      message: "Chưa có snapshot tỷ giá để tính giá vốn.",
      correlationId: "cloudops-fx",
    });
    return latest;
  }
  if (latest.stale) {
    await openCloudOpsAlert({
      level: "warn",
      code: "FX_STALE",
      message: "Tỷ giá ngày chưa được cập nhật. Đang giữ snapshot gần nhất.",
      correlationId: "cloudops-fx",
    });
  }
  return latest;
}

export function estimateCostVnd(amountCents: number, rateVnd: number) {
  return Math.ceil((amountCents / 100) * rateVnd);
}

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

export function cloudFxProviderStatus() {
  const source = (process.env.CLOUDOPS_FX_SOURCE ?? "").trim();
  if (!source) {
    return {
      status: "BLOCKED_EXTERNAL" as const,
      source: null,
      note: "Chưa có nguồn tỷ giá ngày được duyệt. Giá vốn đang giữ snapshot đã lưu.",
    };
  }
  return {
    status: "BLOCKED_EXTERNAL" as const,
    source,
    note: "Nguồn tỷ giá đã được khai báo nhưng chưa có adapter được duyệt. Không tự lấy tỷ giá mới.",
  };
}

export async function refreshCloudFxSnapshot() {
  const latest = await readLatestCloudFx();
  const provider = cloudFxProviderStatus();
  if (!latest.snapshot) {
    await openCloudOpsAlert({
      level: "warn",
      code: "FX_MISSING",
      message: "Chưa có snapshot tỷ giá để tính giá vốn.",
      correlationId: "cloudops-fx",
    });
    return { ...latest, provider };
  }
  if (latest.stale) {
    await openCloudOpsAlert({
      level: "warn",
      code: "FX_STALE",
      message: "Tỷ giá ngày chưa được cập nhật. Đang giữ snapshot gần nhất.",
      correlationId: "cloudops-fx",
    });
  }
  return { ...latest, provider };
}

export function estimateCostVnd(amountCents: number, rateVnd: number) {
  return Math.ceil((amountCents / 100) * rateVnd);
}

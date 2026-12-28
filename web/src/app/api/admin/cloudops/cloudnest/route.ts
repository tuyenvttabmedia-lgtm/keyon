import type { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { AppError, toErrorResponse } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";
import { CLOUDOPS_VN_PRODUCT_SLUGS, CLOUDOPS_VN_SKUS, isCloudOpsVnSku } from "@/lib/cloudops-vn";
import { requireAdminSession } from "@/server/auth/require-staff";
import { seedCloudNestCatalog } from "@/server/cloudops/cloudnest/catalog";
import { CLOUDNEST_ID, checkCloudNestBalance, cloudNestFailureNote, cloudNestProvider } from "@/server/cloudops/cloudnest/common";
import { linkCloudNestMachine } from "@/server/cloudops/cloudnest/provision";
import { syncCloudNestResources } from "@/server/cloudops/cloudnest/sync";
import { cloudProviderModeAllowed } from "@/server/cloudops/providers";
import { createCloudNestAdapter } from "@/server/cloudops/providers/cloudnest";
import { cloudNestKeyMode } from "@/server/cloudops/providers/cloudnest-client";
import { readCloudProviderSecret, storeCloudProviderSecret } from "@/server/cloudops/providers/secrets";

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("secret"), kind: z.enum(["API_KEY", "WEBHOOK_SECRET"]), value: z.string().trim().min(16).max(300) }),
  z.object({ action: z.literal("account"), active: z.boolean() }),
  z.object({ action: z.literal("seed") }),
  z.object({ action: z.literal("mapping"), sku: z.string().min(1), enabled: z.boolean() }),
  z.object({ action: z.literal("sales"), enabled: z.boolean() }),
  z.object({ action: z.literal("sync") }),
  z.object({ action: z.literal("link"), orderItemId: z.string().min(1), machine: z.string().trim().regex(/^[A-Za-z0-9_-]{1,64}$/) }),
]);

async function setSales(skus: string[], enabled: boolean) {
  await prisma.$transaction([
    prisma.cloudPlanMapping.updateMany({ where: { sku: { in: skus }, providerAccountId: CLOUDNEST_ID }, data: { enabled } }),
    prisma.productVariant.updateMany({ where: { sku: { in: skus } }, data: { active: enabled } }),
  ]);
  for (const slug of Object.values(CLOUDOPS_VN_PRODUCT_SLUGS)) {
    const product = await prisma.product.findUnique({ where: { slug }, select: { id: true } });
    if (!product) continue;
    const active = await prisma.productVariant.count({ where: { productId: product.id, active: true } });
    await prisma.product.update({ where: { id: product.id }, data: { active: active > 0 } });
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireAdminSession({ capability: "fulfillment" });
    const limited = await rateLimit(`cloudops-cloudnest-admin:${session.id}`, 30);
    if (!limited.ok) return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    const body = schema.parse(await req.json());
    let message = "Đã cập nhật";
    let meta: Prisma.InputJsonObject = { action: body.action };

    switch (body.action) {
      case "secret": {
        const mode = body.kind === "API_KEY" ? cloudNestKeyMode(body.value) : (await readCloudProviderSecret(CLOUDNEST_ID, "API_KEY"))?.mode;
        if (!mode) throw new AppError(body.kind === "API_KEY" ? "Khóa CloudNest không hợp lệ" : "Lưu khóa API trước", 400, "SECRET_INVALID");
        if (!cloudProviderModeAllowed(mode)) throw new AppError("Môi trường này không nhận khóa sandbox", 400, "SANDBOX_REFUSED");
        if (body.kind === "API_KEY") {
          try {
            await createCloudNestAdapter({ apiKey: body.value, mode }).balance();
          } catch (error) {
            throw new AppError(`Chưa kết nối được CloudNest bằng khóa này: ${cloudNestFailureNote(error)}`, 400, "SECRET_REJECTED");
          }
        }
        const stored = await storeCloudProviderSecret({ providerAccountId: CLOUDNEST_ID, kind: body.kind, mode, value: body.value });
        meta = { ...meta, kind: body.kind, mode, hint: stored.hint };
        message = "Đã lưu khóa";
        break;
      }
      case "account": {
        if (body.active && !(await readCloudProviderSecret(CLOUDNEST_ID, "API_KEY"))) {
          throw new AppError("Lưu khóa API trước khi kích hoạt", 400, "SECRET_REQUIRED");
        }
        await prisma.cloudProviderAccount.update({ where: { id: CLOUDNEST_ID }, data: { active: body.active } });
        meta = { ...meta, active: body.active };
        break;
      }
      case "seed": {
        const result = await seedCloudNestCatalog();
        meta = { ...meta, ...result };
        message = `Đã tạo ${result.variants} biến thể và ${result.mappings} ánh xạ ở trạng thái tắt`;
        break;
      }
      case "mapping": {
        if (!isCloudOpsVnSku(body.sku)) throw new AppError("SKU không hợp lệ", 400, "SKU_INVALID");
        await setSales([body.sku], body.enabled);
        meta = { ...meta, sku: body.sku, enabled: body.enabled };
        break;
      }
      case "sales": {
        await setSales([...CLOUDOPS_VN_SKUS], body.enabled);
        meta = { ...meta, enabled: body.enabled };
        break;
      }
      case "sync": {
        const provider = await cloudNestProvider();
        if (!provider) throw new AppError("Tài khoản CloudNest chưa sẵn sàng", 409, "PROVIDER_NOT_READY");
        try {
          const balance = await checkCloudNestBalance(provider);
          const result = await syncCloudNestResources(provider, true);
          await prisma.cloudProviderAccount.update({
            where: { id: CLOUDNEST_ID },
            data: { lastSyncAt: new Date(), lastSyncOk: result.failed === 0, lastSyncNote: balance == null ? "Chưa đọc được số dư" : `Số dư ví ${balance.toLocaleString("vi-VN")}đ` },
          });
          message = `Đã đồng bộ ${result.synced} máy${result.failed ? `, lỗi ${result.failed}` : ""}`;
        } catch (error) {
          throw new AppError(cloudNestFailureNote(error), 502, "PROVIDER_ERROR");
        }
        break;
      }
      case "link": {
        try {
          const result = await linkCloudNestMachine(body.orderItemId, body.machine);
          meta = { ...meta, orderItemId: body.orderItemId, machine: result.serviceName, status: result.status };
          message = `Trạng thái: ${result.status}${result.note ? ` · ${result.note}` : ""}`;
        } catch (error) {
          throw new AppError(error instanceof Error && error.name === "Error" ? error.message : cloudNestFailureNote(error), 409, "LINK_FAILED");
        }
        break;
      }
    }
    await audit("cloudops.cloudnest_admin", "CloudProviderAccount", CLOUDNEST_ID, session.id, meta);
    return NextResponse.json({ ok: true, message });
  } catch (error) {
    return toErrorResponse(error);
  }
}

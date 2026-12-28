/**
 * Exit: CloudOps Phase 7 portal ownership and session exchange.
 * Run from web/: npx tsx --env-file=.env.local --env-file=.env scripts/cloudops-phase7-exit.ts
 */
import { readFileSync } from "fs";
import { jwtVerify } from "jose";
import { prisma } from "../src/lib/db";
import { createSessionToken, mintSessionJti } from "../src/lib/auth";
import { recordCloudOpsHandoff } from "../src/server/cloudops/handoff";
import { setOvhTransportForTest } from "../src/server/cloudops/ovh-client";
import { runCustomerCloudPower } from "../src/server/cloudops/power";
import {
  consumePortalTicket,
  createPortalSessionToken,
  createPortalTicket,
} from "../src/server/cloudops/portal-session";
import { createAuthSession } from "../src/server/auth/sessions";

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

async function main() {
  process.env.CLOUDOPS_LIVE_LIFECYCLE = "1";
  const databaseUrl = process.env.DATABASE_URL ?? "";
  const localDb =
    databaseUrl.includes("localhost") || databaseUrl.includes("127.0.0.1");
  if (!localDb) {
    console.log("PHASE7_EXIT_REFUSE not a local database");
    return;
  }

  const middleware = readFileSync("src/middleware.ts", "utf8");
  assert(middleware.includes("isCloudOpsPortalHost"), "middleware chưa tách host portal");
  assert(middleware.includes("keyon_session"), "admin vẫn dùng cookie cửa hàng");
  assert(!middleware.includes("Domain=.keyon.vn"), "không được mở cookie wildcard");
  assert(middleware.includes('url.protocol = "http:"'), "rewrite portal phải dùng HTTP nội bộ");
  assert(middleware.includes('pathname.startsWith("/vps/")'), "đường dẫn nội bộ /vps phải đi tiếp trên host portal");
  const layout = readFileSync("src/app/vps/layout.tsx", "utf8");
  assert(layout.includes("noindexMetadata"), "portal thiếu noindex");
  console.log("PASS khung portal");

  const stamp = Date.now();
  const userA = await prisma.user.create({
    data: {
      email: `cloudops-p7-a-${stamp}@example.com`,
      passwordHash: "phase7-audit",
      role: "CUSTOMER",
    },
  });
  const userB = await prisma.user.create({
    data: {
      email: `cloudops-p7-b-${stamp}@example.com`,
      passwordHash: "phase7-audit",
      role: "CUSTOMER",
    },
  });
  const variant = await prisma.productVariant.findFirst({
    where: { sku: "KYN-CS-VPS2-1M", active: true },
  });
  if (!variant) throw new Error("thiếu SKU pilot local");

  const order = await prisma.order.create({
    data: {
      code: `KO-P7-${stamp}`,
      email: userA.email,
      userId: userA.id,
      status: "COMPLETED",
      totalVnd: 454_000,
      items: {
        create: {
          variantId: variant.id,
          quantity: 1,
          unitPriceVnd: 454_000,
          title: "VPS Linux — VPS Linux VPS-2 · 1 tháng — Ubuntu 24.04",
        },
      },
    },
    include: { items: true },
  });
  const serviceName = `vps-phase7-${stamp}.example`;
  const serviceId = await recordCloudOpsHandoff({
    orderItemId: order.items[0]!.id,
    record: {
      kind: "cloudops_vps",
      serviceName,
      ipv4: "203.0.113.70",
      os: "Ubuntu 24.04",
      datacenter: "Mumbai",
      username: "ubuntu",
      password: "phase7-secret",
      expiresOn: "2027-01-24",
      note: "",
    },
  });
  assert(serviceId, "không ghi được máy");

  const powerCalls: string[] = [];
  process.env.OVH_APPLICATION_KEY = "phase7-ak";
  process.env.OVH_APPLICATION_SECRET = "phase7-as";
  process.env.OVH_CONSUMER_KEY = "phase7-ck";
  setOvhTransportForTest(async (input, init) => {
    const url = String(input);
    const method = (init?.method ?? "GET").toUpperCase();
    if (url.endsWith("/auth/time")) return new Response("1700000000");
    if (method === "POST" && url.includes(`/vps/${serviceName}/`)) {
      powerCalls.push(url);
      return new Response("");
    }
    if (method === "GET" && url.endsWith(`/vps/${serviceName}`)) {
      return Response.json({ state: powerCalls.length > 0 ? "rebooting" : "running", name: serviceName });
    }
    return Response.json({ error: "unexpected" }, { status: 500 });
  });

  const denied = await runCustomerCloudPower({
    actor: { id: userB.id, email: userB.email },
    serviceId: serviceId!,
    action: "reboot",
  });
  assert(!denied.ok && denied.status === 404, "khách B điều khiển được máy khách A");
  assert(powerCalls.length < 1, "khách B đã gọi OVHcloud");
  console.log("PASS khách B không điều khiển máy khách A");

  const allowed = await runCustomerCloudPower({
    actor: { id: userA.id, email: userA.email },
    serviceId: serviceId!,
    action: "reboot",
  });
  assert(allowed.ok, `khách A reboot ${allowed.ok ? "" : allowed.error}`);
  assert(powerCalls.length === 1 && powerCalls[0]?.includes("/reboot"), "reboot không gọi đúng máy");
  console.log("PASS khách A reboot đúng máy của mình");

  const code = await createPortalTicket(userA.id);
  const first = await consumePortalTicket(code);
  const second = await consumePortalTicket(code);
  assert(first?.id === userA.id, "đổi phiên lần đầu thất bại");
  assert(second === null, "vé đổi phiên dùng lại được");
  console.log("PASS vé đổi phiên dùng một lần");

  const secret = new TextEncoder().encode(process.env.SESSION_SECRET);
  const storeJti = mintSessionJti();
  await createAuthSession({ userId: userA.id, jti: storeJti });
  const storeToken = await createSessionToken({
    id: userA.id,
    email: userA.email,
    role: "CUSTOMER",
    jti: storeJti,
  });
  let storeAccepted = false;
  try {
    await jwtVerify(storeToken, secret, { audience: "vps" });
    storeAccepted = true;
  } catch {
    storeAccepted = false;
  }
  assert(!storeAccepted, "cookie cửa hàng được nhận như phiên portal");
  const portalJti = mintSessionJti();
  const portalToken = await createPortalSessionToken({
    id: userA.id,
    email: userA.email,
    role: "CUSTOMER",
    jti: portalJti,
  });
  const portalPayload = await jwtVerify(portalToken, secret, { audience: "vps" });
  assert(portalPayload.payload.sub === userA.id, "phiên portal không hợp lệ");
  console.log("PASS cookie keyon.vn không tự thành phiên portal");

  setOvhTransportForTest(null);
  console.log("CLOUDOPS_PHASE7_EXIT_PASS");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    setOvhTransportForTest(null);
    await prisma.$disconnect();
  });

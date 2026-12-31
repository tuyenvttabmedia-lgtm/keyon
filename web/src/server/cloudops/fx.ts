import { prisma } from "@/lib/db";
import { openCloudOpsAlert, resolveCloudOpsAlerts } from "@/server/cloudops/alerts";

const STALE_MS = 36 * 60 * 60 * 1000;
const REFRESH_MS = 12 * 60 * 60 * 1000;
/** Vietcombank asks for at most one request every five minutes. */
const RETRY_MS = 30 * 60 * 1000;
const VCB_SOURCE = "Vietcombank USD sell";
const VCB_XML_URL = "https://portal.vietcombank.com.vn/Usercontrols/TVPortal.TyGia/pXML.aspx";
const VCB_JSON_URL = "https://www.vietcombank.com.vn/api/exchangerates";
const MIN_RATE = 15_000;
const MAX_RATE = 50_000;
const MAX_JUMP = 0.1;

type FxTransport = (input: string, init?: RequestInit) => Promise<Response>;
let transport: FxTransport = (input, init) => fetch(input, init);
let lastAttemptAt = 0;

export function setCloudFxTransportForTest(next: FxTransport | null) {
  transport = next ?? ((input, init) => fetch(input, init));
  lastAttemptAt = 0;
}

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
  const source = (process.env.CLOUDOPS_FX_SOURCE ?? "").trim().toLowerCase();
  if (!source || source === "vietcombank" || source === "vcb") {
    return {
      status: "ACTIVE" as const,
      source: VCB_SOURCE,
      note: "Tỷ giá tự cập nhật theo giá bán USD của Vietcombank. Giá bán dịch vụ giữ nguyên.",
    };
  }
  if (source === "off" || source === "0") {
    return {
      status: "BLOCKED_EXTERNAL" as const,
      source: null,
      note: "Tự cập nhật tỷ giá đang tắt. Giá vốn đang giữ snapshot đã lưu.",
    };
  }
  return {
    status: "BLOCKED_EXTERNAL" as const,
    source,
    note: "Nguồn tỷ giá đã được khai báo nhưng chưa có adapter được duyệt. Không tự lấy tỷ giá mới.",
  };
}

function parseRate(value: unknown) {
  const raw = typeof value === "number" ? String(value) : typeof value === "string" ? value.replace(/,/g, "").trim() : "";
  if (!/^\d+(\.\d+)?$/.test(raw)) return null;
  const rate = Math.round(Number(raw));
  return rate >= MIN_RATE && rate <= MAX_RATE ? rate : null;
}

export function parseVietcombankXmlRate(xml: string) {
  const row = xml.match(/<Exrate\b[^>]*\bCurrencyCode="USD"[^>]*>/i)?.[0] ?? "";
  return parseRate(row.match(/\bSell="([^"]*)"/i)?.[1]);
}

export function parseVietcombankJsonRate(body: unknown) {
  const rows = (body as { Data?: unknown } | null)?.Data;
  if (!Array.isArray(rows)) return null;
  const row = rows.find((item) => (item as { currencyCode?: unknown } | null)?.currencyCode === "USD") as
    | { sell?: unknown }
    | undefined;
  return parseRate(row?.sell);
}

async function fetchText(url: string) {
  const response = await transport(url, {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; KEYON)" },
    signal: AbortSignal.timeout(10_000),
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`FX source failed (${response.status})`);
  return response.text();
}

export async function fetchVietcombankUsdSell() {
  const fromXml = await fetchText(VCB_XML_URL).then(parseVietcombankXmlRate).catch(() => null);
  if (fromXml) return fromXml;
  const today = new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
  return fetchText(`${VCB_JSON_URL}?date=${today}`)
    .then((text) => parseVietcombankJsonRate(JSON.parse(text)))
    .catch(() => null);
}

export async function refreshCloudFxSnapshot() {
  let latest = await readLatestCloudFx();
  const provider = cloudFxProviderStatus();
  const now = Date.now();
  const due = !latest.snapshot || now - latest.snapshot.capturedAt.getTime() > REFRESH_MS;
  if (provider.status === "ACTIVE" && due && now - lastAttemptAt > RETRY_MS) {
    lastAttemptAt = now;
    const rate = await fetchVietcombankUsdSell();
    const previous = latest.snapshot?.rateVnd;
    if (rate && previous && Math.abs(rate - previous) / previous > MAX_JUMP) {
      await openCloudOpsAlert({
        level: "warn",
        code: "FX_REJECTED",
        message: `Tỷ giá mới ${rate.toLocaleString("vi-VN")} lệch quá 10% so với ${previous.toLocaleString("vi-VN")}. Đang giữ snapshot gần nhất.`,
        correlationId: "cloudops-fx",
      });
    } else if (rate) {
      await prisma.cloudFxSnapshot.create({
        data: {
          source: VCB_SOURCE,
          baseCurrency: "USD",
          quoteCurrency: "VND",
          rateVnd: rate,
          capturedAt: new Date(),
          note: "Tỷ giá ngày tự cập nhật. Chỉ dùng cho giá vốn.",
        },
      });
      await resolveCloudOpsAlerts("cloudops-fx");
      latest = await readLatestCloudFx();
    }
  }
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

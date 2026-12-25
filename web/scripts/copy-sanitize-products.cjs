/**
 * Customer-facing product copy sanitizer (go-live voice).
 * Replaces internal jargon (provisioning, fulfillment, SKU, supplier notes) in product copy.
 *
 * Usage (from web/, DATABASE_URL in env):
 *   node scripts/copy-sanitize-products.cjs            # dry-run
 *   node scripts/copy-sanitize-products.cjs --write    # apply + JSON backup next to cwd
 */
/* eslint-disable @typescript-eslint/no-require-imports */
const { PrismaClient } = require("@prisma/client");
const fs = require("fs");
const path = require("path");


const WRITE = process.argv.includes("--write");
const prisma = new PrismaClient();

/** Exact, ordered replacements (string -> string). */
const EXACT = [
  // VPS / Dedicated provisioning
  ["KEYON xử lý provisioning sau khi thanh toán được xác nhận, rồi gửi thông tin truy cập.", "KEYON khởi tạo máy sau khi thanh toán được xác nhận, rồi gửi thông tin truy cập."],
  ["KEYON xử lý provisioning và hỗ trợ kỹ thuật trong phạm vi gói.", "KEYON khởi tạo máy và hỗ trợ kỹ thuật trong phạm vi gói."],
  ["KEYON xử lý provisioning và gửi thông tin truy cập.", "KEYON khởi tạo máy và gửi thông tin truy cập."],
  ["<h2>KEYON xử lý provisioning</h2>", "<h2>KEYON khởi tạo máy</h2>"],
  ["Provisioning sau xác nhận đơn|KEYON xử lý sau khi thanh toán được xác nhận", "Khởi tạo sau xác nhận đơn|KEYON khởi tạo máy sau khi thanh toán được xác nhận"],
  // Fulfillment wording
  ["theo hình thức fulfillment của sản phẩm", "theo hình thức bàn giao của sản phẩm"],
  ["theo phương thức fulfillment của sản phẩm", "theo hình thức bàn giao của sản phẩm"],
  // Acronis internal notes
  [" Đây không phải tên SKU chính thức của Acronis hay Pax8.", ""],
  // Kaspersky Premium: internal sourcing notes -> customer voice
  [
    "Chọn theo số thiết bị, thống nhất cách gọi <strong>Device</strong>. Đừng gọi các gói này là gói PC nếu điều kiện license của nguồn hàng chưa nói rõ máy tính để bàn. Số thiết bị dùng đồng thời và cách phân bổ theo hệ điều hành tuân theo điều khoản của SKU được giao.",
    "Chọn theo số thiết bị (<strong>Device</strong>). Số thiết bị dùng đồng thời và cách phân bổ theo hệ điều hành tuân theo điều khoản license của gói được giao.",
  ],
  [
    "Chương trình Kaspersky/NTS đang công bố tại Việt Nam trong giai đoạn 01/08/2026 – 30/11/2026 có Premium 1 thiết bị / 1 năm. Danh sách công khai của chương trình này không liệt kê Premium 3, 5 hoặc 10 thiết bị. KEYON tạo các lựa chọn đó để đối chiếu khi nhà cung cấp xác nhận SKU. Chưa xem 3, 5 và 10 thiết bị là gói đã được công bố cho thị trường Việt Nam trong chương trình trên. Giá các gói đó chỉ hiện khi đã có xác nhận.",
    "Gói 1 thiết bị / 1 năm nằm trong chương trình Kaspersky tại Việt Nam từ 01/08/2026 đến 30/11/2026. Với gói 3, 5 và 10 thiết bị, KEYON xác nhận tình trạng cung cấp với nhà cung cấp trước khi giao; giá hiển thị khi đã có xác nhận.",
  ],
  [
    " Đây cũng là quy mô đang xuất hiện trong danh sách công khai của chương trình NTS nêu trên.",
    "",
  ],
  [
    "Chỉ chọn khi SKU 3 thiết bị đã được nhà cung cấp xác nhận cho đơn của bạn.",
    "KEYON xác nhận tình trạng cung cấp gói 3 thiết bị cho đơn của bạn trước khi giao.",
  ],
  ["Cách tính thiết bị vẫn theo license của SKU, không theo số người trong nhà.", "Cách tính thiết bị theo license của gói, không theo số người trong nhà."],
  ["Khả năng cung cấp gói 10 thiết bị tại Việt Nam cần được kiểm tra theo từng đơn.", "KEYON xác nhận khả năng cung cấp gói 10 thiết bị theo từng đơn."],
  ["Thông tin Kaspersky/NTS tại Việt Nam mô tả Premium gồm", "Tại Việt Nam, Premium gồm"],
  [
    "Gói 1 thiết bị / 1 năm đang có trong chương trình công khai Kaspersky/NTS tại Việt Nam đến 30/11/2026. Các gói 3, 5 và 10 thiết bị chờ xác nhận từ nhà cung cấp trước khi xem là SKU đang bán tại thị trường này.",
    "Gói 1 thiết bị / 1 năm nằm trong chương trình Kaspersky tại Việt Nam đến 30/11/2026. Với gói 3, 5 và 10 thiết bị, KEYON xác nhận tình trạng cung cấp trước khi giao.",
  ],
  ["Premium là phương án để đối chiếu với điều kiện SKU cụ thể.", "Premium là phương án để đối chiếu với điều kiện license cụ thể."],
  ["Nên kiểm tra cách phân bổ thiết bị của SKU trước khi mua. Gói 5 thiết bị chưa nằm trong danh sách công khai của chương trình NTS tại Việt Nam.", "Nên kiểm tra cách phân bổ thiết bị theo license trước khi mua. KEYON xác nhận tình trạng cung cấp gói 5 thiết bị trước khi giao."],
  ["Region của từng đơn theo SKU nhà cung cấp xác nhận, không suy ra từ tên sản phẩm.", "Khu vực áp dụng của từng đơn theo xác nhận của nhà cung cấp, không suy ra từ tên sản phẩm."],
  ["Thiết bị phải thuộc hệ điều hành mà SKU và bản cài đang hỗ trợ.", "Thiết bị phải thuộc hệ điều hành mà license và bản cài đang hỗ trợ."],
  ["Cần gói số lượng hoặc một SKU chưa có giá trên trang,", "Cần số lượng lớn hoặc một gói chưa có giá trên trang,"],
  // Generic
  ["Theo SKU/license", "Theo điều kiện license"],
  ["Nhập mã Product Key được cung cấp theo SKU.", "Nhập mã Product Key được cung cấp theo đơn hàng."],
  ["Microsoft Account + Product Key theo SKU", "Microsoft Account + Product Key theo đơn hàng"],
  ["nhận thông tin activation hoặc subscription theo SKU.", "nhận thông tin kích hoạt hoặc subscription theo đơn hàng."],
  ["Subscription được kích hoạt hoặc gán theo Adobe Account và điều kiện của SKU.", "Subscription được kích hoạt hoặc gán theo Adobe Account và điều kiện của gói."],
  ["license Windows Server theo SKU được mô tả", "license Windows Server theo gói được mô tả"],
];

const REGEX = [
  [/<th>SKU<\/th>/g, "<th>Mã gói</th>"],
  [/điều khoản của SKU/g, "điều khoản license của gói"],
  [/điều kiện SKU/g, "điều kiện license"],
  [/xử lý provisioning/g, "khởi tạo máy"],
  [/Provisioning/g, "Khởi tạo"],
  [/provisioning/g, "khởi tạo"],
];

const DROP_FAQ_IDS = { "acronis-cyber-protect-cloud": ["faq-3", "faq-5"] };

function applyStr(s) {
  let out = s;
  for (const [a, b] of EXACT) out = out.split(a).join(b);
  for (const [re, b] of REGEX) out = out.replace(re, b);
  return out;
}

function walk(v) {
  if (typeof v === "string") return applyStr(v);
  if (Array.isArray(v)) return v.map(walk);
  if (v && typeof v === "object") {
    const o = {};
    for (const [k, val] of Object.entries(v)) o[k] = walk(val);
    return o;
  }
  return v;
}

function fixSpecs(slug, specs) {
  if (!Array.isArray(specs)) return specs;
  return specs.map((r) => {
    if (r && r.label === "Fulfillment") return { ...r, label: "Bàn giao" };
    if (r && r.label === "Nhà cung cấp" && /Pax8/.test(r.value || "")) return { ...r, value: "Acronis" };
    return r;
  });
}

(async () => {
  const products = await prisma.product.findMany({ where: { active: true } });
  const backup = {};
  let changed = 0;
  for (const p of products) {
    const data = {};
    for (const k of ["description", "shortDescription", "usageGuideHtml", "seoDescription", "ogDescription"]) {
      if (typeof p[k] === "string") {
        const n = applyStr(p[k]);
        if (n !== p[k]) data[k] = n;
      }
    }
    for (const k of ["features", "specs", "faqs"]) {
      let n = walk(p[k]);
      if (k === "specs") n = fixSpecs(p.slug, n);
      if (k === "faqs" && Array.isArray(n) && DROP_FAQ_IDS[p.slug]) {
        n = n.filter((f) => !DROP_FAQ_IDS[p.slug].includes(f.id));
      }
      if (JSON.stringify(n) !== JSON.stringify(p[k])) data[k] = n;
    }
    if (Object.keys(data).length === 0) continue;
    changed++;
    backup[p.slug] = Object.fromEntries(Object.keys(data).map((k) => [k, p[k]]));
    console.log(`${WRITE ? "UPDATE" : "WOULD UPDATE"} ${p.slug}: ${Object.keys(data).join(", ")}`);
    if (WRITE) await prisma.product.update({ where: { id: p.id }, data });
  }
  if (WRITE && changed > 0) {
    const file = path.resolve(process.cwd(), `product-copy-backup-${Date.now()}.json`);
    fs.writeFileSync(file, JSON.stringify(backup));
    console.log("BACKUP", file);
  }
  console.log(`Products touched: ${changed}`);
  await prisma.$disconnect();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});

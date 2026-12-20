/**
 * Go-live copy pass for CMS JSON (faq, static pages, blog, policy, contact, checkout).
 * Replaces internal / dev wording with customer-facing Vietnamese.
 *
 *   node scripts/copy-sanitize-cms.mjs            # dry run (prints counts)
 *   node scripts/copy-sanitize-cms.mjs --write    # backup + write
 *   node scripts/copy-sanitize-cms.mjs --dir=/opt/keyon/web/data/cms --write
 */
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const write = args.includes("--write");
const dirArg = args.find((a) => a.startsWith("--dir="));
const dir = dirArg ? dirArg.slice(6) : path.join(process.cwd(), "data", "cms");

/** Ordered: specific phrases first, generic last. */
const RULES = [
  // --- catalog ---
  [/đưa lên catalog\/quy trình cung ứng/g, "đưa vào danh mục sản phẩm và quy trình cung ứng"],
  [/→ fulfillment → bàn giao\/hỗ trợ/g, "→ bàn giao và hỗ trợ"],
  [/phù hợp trên catalog/g, "phù hợp"],
  [/quy trình catalog\/fulfillment nội bộ/g, "quy trình vận hành của KEYON"],
  [/\(catalog, inventory, order, fulfillment\)/g, "(danh mục sản phẩm, tồn kho, đơn hàng, bàn giao)"],
  [/đủ catalog\/inventory\/order\/fulfillment/g, "đủ danh mục sản phẩm, tồn kho, đơn hàng và bàn giao"],
  [/qua catalog license\/gói số/g, "qua các license, gói số"],
  [/theo catalog \(/g, "theo từng gói ("],
  [/kiểm tra catalog hoặc/g, "xem các gói sản phẩm hoặc"],
  [/đề xuất SKU\/phương án phù hợp trên catalog/g, "đề xuất gói hoặc phương án phù hợp"],
  [/\b(Nếu|nếu|khi|Khi) catalog có/g, "$1 KEYON có"],
  [/trên catalog/g, "trên KEYON"],
  [/\bcatalog\b/g, "danh mục sản phẩm"],
  // --- deliverable / fulfillment ---
  [/theo loại deliverable của/g, "theo hình thức bàn giao của"],
  [/deliverable/g, "thông tin bàn giao"],
  [/cấp phát \(fulfillment\)/g, "cấp phát"],
  [/cấp phát \/ fulfillment/g, "cấp phát"],
  [/Đơn hàng & Fulfillment/g, "Đơn hàng & Bàn giao"],
  [/(?<![-\w])Fulfillment(?![-\w])/g, "Bàn giao"],
  [/(?<![-\w])fulfillment(?![-\w])/g, "bàn giao"],
  // --- enums / internals ---
  [/KEYON chỉ đánh PAID khi nhận/g, "KEYON chỉ đánh dấu đơn đã thanh toán khi nhận"],
  [/Đơn chờ thanh toán \(PENDING_PAYMENT\)/g, "Đơn chờ thanh toán"],
  [/hoặc admin hủy đơn chưa thanh toán/g, "hoặc đơn bị hủy theo yêu cầu"],
  [
    /Chi tiết thanh toán nội bộ \(AWAITING, SUCCEEDED, EXPIRED…\) có thể không hiện đủ trên UI\./g,
    "Một số chi tiết đối soát thanh toán nội bộ có thể không hiển thị trên website.",
  ],
  [
    /kiểm tra tồn kho license pool, cấp key\/tài khoản, hoặc chờ xử lý thủ công \(WAITING_HUMAN \/ chờ stock\) tùy sản phẩm/g,
    "kiểm tra nguồn license, cấp key hoặc tài khoản, hoặc chờ KEYON xử lý thủ công tùy sản phẩm",
  ],
  [/Instant thường nhanh sau PAID/g, "Sản phẩm giao tự động thường nhận nhanh sau khi thanh toán"],
  [/Nếu đã PAID\/hoàn tất/g, "Nếu đơn đã thanh toán hoặc hoàn tất"],
  [/trước khi KEYON nhận webhook và đánh dấu/g, "trước khi KEYON nhận xác nhận thanh toán và đánh dấu"],
  [/ \(webhook\)/g, ""],
  [
    /Hệ thống cập nhật payment_status khi nhận webhook \/ đối soát thành công\./g,
    "Hệ thống cập nhật trạng thái thanh toán khi nhận xác nhận từ cổng thanh toán hoặc đối soát thành công.",
  ],
  [
    /Hiện KEYON dùng webhook thanh toán nội bộ với cổng SePay — không phải Partner webhook doanh nghiệp tự đăng ký\./g,
    "Webhook thanh toán của KEYON là kênh nội bộ với cổng SePay và không dùng cho tích hợp doanh nghiệp.",
  ],
  [
    /KEYON dùng webhook thanh toán nội bộ với cổng SePay — không phải Partner webhook công khai cho đại lý\./g,
    "Webhook thanh toán của KEYON là kênh nội bộ với cổng SePay và không dùng cho tích hợp đối tác.",
  ],
  [
    /Không dùng credential KEYON admin\/webhooks nội bộ cho tích hợp đối tác\./g,
    "Không dùng thông tin xác thực nội bộ của KEYON cho tích hợp đối tác.",
  ],
  [/\bUI\b/g, "giao diện"],
  [/giờ làm việc Inbox và/g, "giờ làm việc và"],
  // --- delivery wording ---
  [/SLA Instant \/ Manual, cách nhận/g, "Thời gian giao, cách nhận"],
  [/## 2\. SLA Instant & Manual/g, "## 2. Thời gian giao"],
  [/- Instant: thường/g, "- Giao tự động: thường"],
  [/- Manual: 2–8/g, "- Giao thủ công: 2–8"],
  [/Nếu quá SLA, liên hệ/g, "Nếu quá thời gian cam kết, liên hệ"],
  [/giao theo chiến lược gói \(Instant hoặc xử lý thủ công\)/g, "giao theo hình thức của từng gói (tự động hoặc xử lý thủ công)"],
  [/Instant: thường vài phút/g, "Giao tự động: thường vài phút"],
  [/Đã thanh toán ≠ đã giao — theo dõi trong/g, "Bạn có thể theo dõi trạng thái bàn giao trong"],
  [/Đã thanh toán ≠ đã giao\./g, "Đơn đã thanh toán."],
  [/Thanh toán thành công ≠ đã giao — theo dõi trạng thái đơn/g, "Theo dõi trạng thái giao license trong Đơn hàng và Tài sản"],
  [/sự cố hạ tầng cloud ≠ sự cố thanh toán\/cấp license trên KEYON/g, "sự cố hạ tầng cloud khác với sự cố thanh toán hoặc cấp license trên KEYON"],
  // --- portal ---
  [/admin portal nhà cung cấp/g, "cổng quản trị nhà cung cấp"],
  [/portal admin của vendor/g, "cổng quản trị của hãng"],
  [/admin portal/g, "cổng quản trị"],
  [/Portal nhà cung cấp/g, "Cổng quản trị nhà cung cấp"],
  [/portal nhà cung cấp/g, "cổng quản trị nhà cung cấp"],
  [/portal NCC/g, "cổng quản trị nhà cung cấp"],
  [/portal enterprise/g, "cổng quản trị doanh nghiệp"],
  [/\bportal\b/g, "cổng quản trị"],
  // --- self-serve / ticket ---
  [/self-serve/g, "tự phục vụ"],
  [/tự phục(?! vụ)/g, "tự phục vụ"],
  [/Ticket hỗ trợ/g, "Yêu cầu hỗ trợ"],
  [/ticket hỗ trợ/g, "yêu cầu hỗ trợ"],
  [/\bTicket\b/g, "Yêu cầu hỗ trợ"],
  [/\bticket\b/g, "yêu cầu hỗ trợ"],
  // --- SKU ---
  [/\(một biến thể\/SKU\)/g, "(một biến thể)"],
  [/một sản phẩm\/biến thể \(SKU\)/g, "một sản phẩm/biến thể"],
  [/một biến thể \/ SKU/g, "một biến thể"],
  [/biến thể \(SKU\)/g, "biến thể"],
  [/phiên bản\/SKU/g, "phiên bản/gói"],
  [/SKU\/gói/g, "gói"],
  [/một loại SKU/g, "một loại gói"],
  [/nhiều SKU/g, "nhiều gói sản phẩm"],
  [/\bSKU\b/g, "gói"],
];

/** Exact string overrides (customer-facing labels). */
const EXACT = new Map([["Admin KEYON", "Đội ngũ KEYON"]]);

/** FAQ category copy by id. */
const FAQ_CATEGORY = {
  "san-pham-license": { description: "Loại license, gói sản phẩm, thời hạn, thiết bị, phiên bản và khu vực." },
  "cloud-server": {
    description:
      "Giải đáp về VPS, Dedicated Server và các gói hạ tầng của KEYON — bạn tự quản trị hệ điều hành và ứng dụng.",
  },
  "email-server": { description: "Giải đáp về email doanh nghiệp và các dịch vụ triển khai email của KEYON." },
  saas: { description: "Mua license và gói SaaS trên KEYON: thời hạn, người dùng, gia hạn và quản trị tài khoản." },
  "api-tich-hop": {
    description: "Kiến thức chung về tích hợp API. Liên hệ KEYON nếu doanh nghiệp bạn cần kết nối hệ thống.",
  },
  "reseller-dai-ly": {
    description: "Hợp tác phân phối và đại lý. Vui lòng liên hệ KEYON để được tư vấn chương trình phù hợp.",
  },
  "partner-hop-tac": {
    description: "Nhà cung cấp, đơn vị tích hợp và đối tác — trao đổi qua kênh hợp tác của KEYON.",
  },
  "bao-gia-quotation": { label: "Báo giá" },
  "procurement-doanh-nghiep": { label: "Mua sắm doanh nghiệp" },
  "api-doanh-nghiep": {
    description: "Tích hợp API cho doanh nghiệp. Liên hệ KEYON để trao đổi nhu cầu kết nối hệ thống.",
  },
  "enterprise-quan-tri": {
    label: "Tài khoản doanh nghiệp & Quản trị",
    description: "Quản trị tổ chức và license: phần việc trên KEYON và phần do nhà cung cấp phần mềm quản lý.",
  },
  "email-server-su-co": { description: "Sự cố gửi nhận email trên hệ thống email doanh nghiệp của bạn." },
};

function applyRules(s) {
  let out = s;
  for (const [re, rep] of RULES) out = out.replace(re, rep);
  return out;
}

let changedStrings = 0;
function walk(v) {
  if (typeof v === "string") {
    if (EXACT.has(v)) {
      changedStrings += 1;
      return EXACT.get(v);
    }
    const next = applyRules(v);
    if (next !== v) changedStrings += 1;
    return next;
  }
  if (Array.isArray(v)) return v.map(walk);
  if (v && typeof v === "object") {
    // Keep the "SKU là gì?" glossary entry intact: it explains the term.
    if (typeof v.question === "string" && /^SKU là gì/i.test(v.question)) return v;
    const o = {};
    for (const k of Object.keys(v)) {
      // Never rewrite identifiers / slugs.
      if (k === "id" || k === "slug" || k === "category" || k === "href") o[k] = v[k];
      else o[k] = walk(v[k]);
    }
    return o;
  }
  return v;
}

const files = fs
  .readdirSync(dir)
  .filter((f) => f.endsWith(".json"))
  .sort();
const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
let totalFiles = 0;
for (const f of files) {
  const p = path.join(dir, f);
  const raw = fs.readFileSync(p, "utf8");
  let json;
  try {
    json = JSON.parse(raw);
  } catch {
    continue;
  }
  changedStrings = 0;
  let next = walk(json);
  if (f === "faq.json" && Array.isArray(next.categories)) {
    next = {
      ...next,
      categories: next.categories.map((c) => (FAQ_CATEGORY[c.id] ? { ...c, ...FAQ_CATEGORY[c.id] } : c)),
    };
  }
  const text = JSON.stringify(next, null, 2) + (raw.endsWith("\n") ? "\n" : "");
  if (text === raw) continue;
  totalFiles += 1;
  console.log(`${write ? "WRITE" : "DRY  "} ${f}: ${changedStrings} strings changed`);
  if (write) {
    const bak = `${p}.bak-copy-${stamp}`;
    if (!fs.existsSync(bak)) fs.copyFileSync(p, bak);
    fs.writeFileSync(p, text, "utf8");
  }
}
console.log(`${write ? "Updated" : "Would update"} ${totalFiles} file(s) in ${dir}`);

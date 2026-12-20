/**
 * Exit: customer-facing copy keeps go-live voice (no internal jargon).
 * Run from web/: npx tsx scripts/copy-guard-exit.ts
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = join(__dirname, "..");
const SCAN_DIRS = [
  "src/storefront",
  "src/app/(storefront)",
  "src/app/(auth)",
  "src/server/cms/types.ts",
];

/** Phrases that must not appear in customer-facing strings. */
const BANNED: { re: RegExp; why: string }[] = [
  { re: /ngoài catalog/i, why: "internal jargon: catalog" },
  { re: /(trên|của|theo|cùng|trong) catalog/i, why: "internal jargon: catalog" },
  { re: /xử lý provisioning|provisioning sau/i, why: "internal jargon: provisioning" },
  { re: /theo (hình thức|phương thức) fulfillment/i, why: "internal jargon: fulfillment" },
  { re: /Hỗ trợ qua Ticket/i, why: "internal jargon: ticket" },
  { re: /Nhu cầu ngoài/i, why: "internal jargon" },
  { re: /Minh họa|Giao diện mẫu|Sản phẩm mẫu|không phải số liệu thật/i, why: "demo wording" },
  { re: /giá vốn/i, why: "internal cost wording" },
  { re: /không suy ra từ/i, why: "internal note wording" },
];

const SKIP_FILE = /(\.test\.|\.spec\.|admin|catalog-admin-labels|catalog-validation|backup-pdp\.ts)/i;

function* walk(p: string): Generator<string> {
  const st = statSync(p);
  if (st.isFile()) {
    if (/\.(tsx?|json)$/.test(p)) yield p;
    return;
  }
  for (const name of readdirSync(p)) {
    if (name === "node_modules") continue;
    yield* walk(join(p, name));
  }
}

let failures = 0;
let scanned = 0;
for (const target of SCAN_DIRS) {
  for (const file of walk(join(ROOT, target))) {
    const rel = relative(ROOT, file).replace(/\\/g, "/");
    if (SKIP_FILE.test(rel)) continue;
    scanned++;
    const lines = readFileSync(file, "utf8").split(/\r?\n/);
    lines.forEach((line, i) => {
      const t = line.trim();
      if (t.startsWith("//") || t.startsWith("*") || t.startsWith("/*")) return;
      for (const { re, why } of BANNED) {
        if (re.test(line)) {
          failures++;
          console.log(`FAIL ${rel}:${i + 1} [${why}] ${t.slice(0, 140)}`);
        }
      }
    });
  }
}

if (failures === 0) {
  console.log(`PASS: copy guard clean (${scanned} files scanned)`);
} else {
  console.log(`FAIL: ${failures} banned phrase(s)`);
  process.exit(1);
}

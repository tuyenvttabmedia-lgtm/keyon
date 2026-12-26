/**
 * Phase B — navigation IA exit checks.
 * Run: npx tsx scripts/phase-b-nav-exit.ts
 */
import {
  IA_PRIMARY_NAV,
  LICENSE_COLLECTIONS,
  INFRA_COLLECTIONS,
  SOLUTION_NEED_LINKS,
  SOLUTION_ORG_LINKS,
  BUSINESS_BUY_LINKS,
  BUSINESS_ADVISORY_LINKS,
  SERVICE_TOPICS,
  RESOURCE_LINKS,
  SUPPORT_LINKS,
  iaAllMegaChildLinks,
} from "../src/storefront/nav/ia";

let failed = 0;

function assert(cond: boolean, msg: string) {
  if (!cond) {
    console.error("FAIL:", msg);
    failed += 1;
  } else {
    console.log("OK:", msg);
  }
}

function expectLinks(
  name: string,
  actual: { label: string; href: string }[],
  expected: { label: string; href: string }[],
) {
  assert(actual.length === expected.length, `${name} count ${actual.length}===${expected.length}`);
  for (let i = 0; i < expected.length; i++) {
    const a = actual[i];
    const e = expected[i];
    assert(
      Boolean(a && e && a.label === e.label && a.href === e.href),
      `${name}[${i}] ${a?.label} ${a?.href} === ${e?.label} ${e?.href}`,
    );
  }
}

function main() {
  assert(IA_PRIMARY_NAV.length === 6, "six primary megas");
  assert(
    IA_PRIMARY_NAV.map((n) => n.label).join("|") ===
      "Sản phẩm|Giải pháp|Doanh nghiệp|Dịch vụ|Kiến thức|Hỗ trợ",
    "top labels order",
  );
  assert(
    IA_PRIMARY_NAV.map((n) => n.href).join("|") ===
      "/products|/solutions|/business|/services|/kien-thuc|/support",
    "top hub hrefs",
  );

  expectLinks("products license+infra", [...LICENSE_COLLECTIONS, ...INFRA_COLLECTIONS], [
    { label: "Windows & Hệ điều hành", href: "/categories/windows" },
    { label: "Microsoft 365 & Office", href: "/categories/office" },
    { label: "Bảo mật máy tính", href: "/categories/security" },
    { label: "Backup & Storage", href: "/categories/backup" },
    { label: "Adobe Creative", href: "/categories/adobe" },
    { label: "Autodesk", href: "/categories/autodesk" },
    { label: "VPS & Máy chủ", href: "/categories/cloud" },
    { label: "Hosting", href: "/categories/hosting" },
  ]);

  expectLinks("solutions need", SOLUTION_NEED_LINKS, [
    { label: "Microsoft & Năng suất làm việc", href: "/solutions/microsoft-365-office" },
    { label: "Cloud & Hạ tầng doanh nghiệp", href: "/solutions/cloud" },
    { label: "Bảo mật doanh nghiệp", href: "/solutions/security" },
    { label: "Sao lưu & Khôi phục dữ liệu", href: "/solutions/backup" },
  ]);

  expectLinks("solutions org", SOLUTION_ORG_LINKS, [
    { label: "Quản lý bản quyền phần mềm", href: "/solutions/license-management" },
  ]);

  assert(
    !iaAllMegaChildLinks().some((l) => l.href === "/solutions/by-need"),
    "by-need demoted from mega",
  );

  expectLinks("business", [...BUSINESS_BUY_LINKS, ...BUSINESS_ADVISORY_LINKS], [
    { label: "Mua bản quyền số lượng lớn", href: "/business/volume-licensing" },
    { label: "Subscription & Gia hạn", href: "/business/subscriptions" },
    { label: "Hợp đồng & Đơn hàng", href: "/business/contracts" },
    { label: "Tư vấn bản quyền", href: "/business/licensing-consulting" },
    { label: "Hỗ trợ bàn giao license", href: "/business/implementation" },
    { label: "Yêu cầu báo giá", href: "/contact/quote" },
  ]);

  const serviceNav = SERVICE_TOPICS.map((t) => ({
    label: t.label,
    href: `/services/${t.slug}`,
  }));
  expectLinks("services", serviceNav, [
    { label: "Triển khai Microsoft 365 & Email", href: "/services/microsoft-365-email-deployment" },
    { label: "Di chuyển Email & Dữ liệu", href: "/services/email-data-migration" },
    { label: "Triển khai VPS & Máy chủ", href: "/services/cloud-server" },
    { label: "Backup & Disaster Recovery", href: "/services/backup-disaster-recovery" },
    { label: "Triển khai bảo mật", href: "/services/security-deployment" },
    { label: "Quản trị Microsoft 365", href: "/services/microsoft-365-management" },
    { label: "Managed IT / MSP", href: "/services/managed-it" },
  ]);

  expectLinks("knowledge", RESOURCE_LINKS, [
    { label: "Hướng dẫn", href: "/kien-thuc/huong-dan" },
    { label: "Kiến thức chuyên sâu", href: "/kien-thuc/chuyen-sau" },
    { label: "Tin tức", href: "/kien-thuc/tin-tuc" },
    { label: "Câu hỏi thường gặp", href: "/faq" },
  ]);

  expectLinks("support", SUPPORT_LINKS, [
    { label: "Trung tâm hỗ trợ", href: "/support" },
    { label: "Hướng dẫn sử dụng KEYON", href: "/how-it-works" },
    { label: "Tra cứu đơn hàng", href: "/account/orders" },
    { label: "Hỗ trợ kỹ thuật", href: "/account/tickets" },
    { label: "Liên hệ", href: "/contact" },
  ]);

  // Boundary: product cloud shelf ≠ service cloud deploy label collision in mega text
  const cloudProduct = INFRA_COLLECTIONS.find((l) => l.href === "/categories/cloud");
  const cloudService = SERVICE_TOPICS.find((t) => t.slug === "cloud-server");
  assert(
    cloudProduct?.label === "VPS & Máy chủ" &&
      cloudService?.label === "Triển khai VPS & Máy chủ",
    "product vs service VPS wording distinct",
  );

  if (failed) {
    console.error(`\nPhase B nav exit: ${failed} failure(s)`);
    process.exit(1);
  }
  console.log("\nPhase B nav exit: PASS");
}

main();

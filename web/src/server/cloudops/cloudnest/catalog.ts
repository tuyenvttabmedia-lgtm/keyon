import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { CLOUDOPS_VN_PRODUCT_SLUGS, cloudOpsVnCatalog, type CloudOpsVnPlan } from "@/lib/cloudops-vn";
import { seedVnPlanMappings } from "@/server/cloudops/providers";

const TERMS = {
  1: { licenseTerm: "1_MONTH", label: "1 tháng" },
  6: { licenseTerm: "6_MONTHS", label: "6 tháng" },
  12: { licenseTerm: "1_YEAR", label: "12 tháng" },
} as const;

const FIT: Record<number, string> = {
  1: "Website nhỏ, bot và máy chủ thử nghiệm",
  2: "Website và ứng dụng nhẹ cần thêm CPU",
  3: "Website doanh nghiệp, API và ứng dụng vừa",
  4: "Ứng dụng cần nhiều CPU và nhiều dịch vụ chạy song song",
  5: "Ứng dụng, cơ sở dữ liệu và phần mềm cần thêm RAM",
  6: "Hệ thống nhiều người dùng và tác vụ nặng",
};

function specs(plan: CloudOpsVnPlan, family: "linux" | "windows") {
  return [
    { label: "vCPU", value: `${plan.vcpu} vCPU` },
    { label: "RAM", value: `${plan.ramGb} GB` },
    { label: "Storage", value: `${plan.diskGb} GB` },
    { label: "Datacenter", value: "Việt Nam" },
    { label: "Loại dịch vụ", value: family === "windows" ? "Cloud VPS Windows Việt Nam" : "Cloud VPS Việt Nam" },
    { label: "Loại máy chủ", value: "Virtual Machine" },
    { label: "Hệ điều hành", value: family === "windows" ? "Windows Server" : "Linux" },
    { label: "Quản trị", value: "Self-managed" },
    { label: "Provisioning", value: "Tự động sau khi thanh toán" },
  ];
}

function productCopy(family: "linux" | "windows") {
  const windows = family === "windows";
  const name = windows ? "Cloud VPS Windows Việt Nam" : "Cloud VPS Việt Nam";
  const os = windows ? "Windows Server" : "Ubuntu, Debian, AlmaLinux hoặc Alpine Linux";
  const access = windows ? "Remote Desktop" : "SSH";
  const short = `${name} đặt tại Việt Nam, tự động bàn giao sau thanh toán. Chọn cấu hình, hệ điều hành và thời hạn 1, 6 hoặc 12 tháng.`;
  return {
    name,
    shortDescription: short,
    description: `<p>${name} là máy chủ ảo đặt tại Việt Nam, phù hợp cho website, ứng dụng và phần mềm phục vụ người dùng trong nước. Bạn tự quản trị hệ điều hành và ứng dụng trên máy.</p>
<p>Chọn cấu hình, ${os} và thời hạn 1, 6 hoặc 12 tháng. Giá hiển thị là tổng tiền của thời hạn đã chọn và đã bao gồm VAT. Mỗi đơn một máy.</p>
<h2>Điều kiện và lưu ý</h2>
<ul>
<li>KEYON tự khởi tạo máy sau khi thanh toán được xác nhận và giao thông tin truy cập khi máy sẵn sàng.</li>
<li>Máy không tự gia hạn. Khi hết hạn, máy bị tạm ngưng và được giữ thêm 7 ngày trước khi bị xóa cùng dữ liệu.</li>
<li>Bạn tự sao lưu dữ liệu quan trọng trên máy.</li>
</ul>`,
    features: [
      "Đặt tại Việt Nam|Độ trễ thấp cho người dùng trong nước",
      "Bàn giao tự động|Nhận thông tin truy cập ngay khi máy sẵn sàng",
      "Quản lý trên Cloud Portal|Bật tắt, đổi mật khẩu, cài lại, theo dõi tài nguyên và console",
      "Thời hạn linh hoạt|1, 6 hoặc 12 tháng, giá đã gồm VAT",
    ],
    specs: [
      { label: "Loại dịch vụ", value: name },
      { label: "Loại máy chủ", value: "Virtual Machine" },
      { label: "Hệ điều hành", value: windows ? "Windows Server" : "Linux" },
      { label: "Datacenter", value: "Việt Nam" },
      { label: "Quản trị", value: "Self-managed" },
    ],
    faqs: [
      { id: "vn-nhan-may", question: "Bao lâu thì nhận được máy?", answer: `Máy được khởi tạo tự động sau khi thanh toán. Quá trình cài đặt thường mất ${windows ? "5 đến 10" : "2 đến 5"} phút.` },
      { id: "vn-gia-han", question: "Gia hạn máy như thế nào?", answer: "Chọn thời hạn gia hạn trong Tài khoản KEYON hoặc Cloud Portal và thanh toán. Thời hạn mới được cộng tiếp từ ngày hết hạn hiện tại." },
      { id: "vn-het-han", question: "Điều gì xảy ra khi máy hết hạn?", answer: "Máy bị tạm ngưng. Bạn có 7 ngày để gia hạn trước khi máy và dữ liệu bị xóa." },
      { id: "vn-mot-may", question: "Một đơn mua được bao nhiêu máy?", answer: "Mỗi đơn mua một máy." },
    ],
    usageGuideHtml: `<h2>Đặt hàng</h2><p>Chọn cấu hình, thời hạn và hệ điều hành.</p><h2>Thanh toán</h2><p>Thanh toán đơn trên KEYON.</p><h2>Nhận máy</h2><p>Thông tin truy cập được giao tự động khi máy sẵn sàng.</p><h2>Sử dụng</h2><p>Đăng nhập bằng ${access} và quản lý máy trên Cloud Portal.</p>`,
    seoTitle: name,
    seoDescription: short,
    focusKeyword: windows ? "VPS Windows Việt Nam" : "VPS Việt Nam",
    seoKeywords: windows ? ["VPS Windows Việt Nam", "thuê VPS Windows", "Cloud VPS Việt Nam"] : ["VPS Việt Nam", "Cloud VPS Việt Nam", "thuê VPS"],
    ogTitle: name,
    ogDescription: short,
  };
}

/** Creates missing Vietnam VPS products as inactive. Existing rows are left unchanged. */
export async function seedCloudNestCatalog() {
  const source = await prisma.product.findUnique({
    where: { slug: "cloud-server" },
    include: { variants: { where: { sku: "KYN-CS-VPS2-1M" }, take: 1 } },
  });
  const template = source?.variants[0];
  if (!source || !template) throw new Error("Chưa có sản phẩm VPS gốc để tạo danh mục");
  const brand = await prisma.brand.findFirst({ where: { slug: { in: ["keyon", "keyon-cloud"] } }, select: { id: true } });
  let created = 0;
  for (const family of ["linux", "windows"] as const) {
    const slug = CLOUDOPS_VN_PRODUCT_SLUGS[family];
    const product =
      (await prisma.product.findUnique({ where: { slug } })) ??
      (await prisma.product.create({
        data: {
          ...productCopy(family),
          slug,
          brandId: brand?.id ?? source.brandId,
          categoryKey: "cloud",
          offeringProfile: source.offeringProfile,
          galleryUrls: (source.galleryUrls ?? []) as Prisma.InputJsonValue,
          ogImageUrl: source.ogImageUrl,
          platforms: (source.platforms ?? []) as Prisma.InputJsonValue,
          active: false,
        },
      }));
    for (const row of cloudOpsVnCatalog().filter((item) => item.family === family)) {
      if (await prisma.productVariant.findUnique({ where: { sku: row.sku }, select: { id: true } })) continue;
      const term = TERMS[row.term];
      await prisma.productVariant.create({
        data: {
          productId: product.id,
          sku: row.sku,
          name: `${family === "windows" ? "VPS Windows" : "VPS Linux"} ${row.plan.key} · ${term.label}`,
          licenseModel: template.licenseModel,
          fulfillmentStrategy: "MANUAL",
          deliverableType: "ACCOUNT",
          salesMotion: "SELF_SERVE",
          priceVnd: row.priceVnd,
          costVnd: row.costVnd,
          licenseTerm: term.licenseTerm,
          planSpecs: specs(row.plan, family),
          planSummary: `Cloud VPS ${row.plan.vcpu} vCPU, ${row.plan.ramGb} GB RAM và ${row.plan.diskGb} GB ổ cứng tại Việt Nam.`,
          planFit: FIT[row.plan.index] ?? "",
          upstreamProductRef: row.plan.planCode,
          active: false,
        },
      });
      created += 1;
    }
  }
  const mappings = await seedVnPlanMappings();
  return { variants: created, mappings };
}

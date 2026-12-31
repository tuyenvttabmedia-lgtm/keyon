import Link from "next/link";
import { redirect } from "next/navigation";
import { readSession } from "@/lib/auth";
import { AuthCard, AuthOrDivider } from "@/storefront/components/auth/AuthCard";
import { AuthSplitShell } from "@/storefront/components/auth/AuthSplitShell";
import {
  BODY_MUTED_CLASS,
  LINK_ACCENT_CLASS,
} from "@/storefront/typography";
import { safePortalLoginNext } from "@/lib/cloudops-portal";
import { portalAuthHref } from "@/lib/portal-copy";
import { RegisterForm } from "./register-form";

const REGISTER_FEATURES = [
  {
    title: "Hồ sơ dùng lại",
    detail: "Họ tên, SĐT, địa chỉ — hỗ trợ đơn nhanh hơn.",
  },
  {
    title: "Bảo mật sẵn sàng",
    detail: "Mật khẩu riêng; đổi sau trong mục Bảo mật.",
  },
  {
    title: "License & đơn một nơi",
    detail: "Key/license và trạng thái đơn trong Tài khoản.",
  },
];

const PORTAL_FEATURES = [
  {
    title: "VPS và Hosting",
    detail: "Sau khi có tài khoản, quản lý dịch vụ cloud trên portal.",
  },
  {
    title: "Đơn hàng rõ ràng",
    detail: "Theo dõi thanh toán và trạng thái đơn trên KEYON.",
  },
  {
    title: "Hỗ trợ trong giờ làm việc",
    detail: "Gửi yêu cầu kỹ thuật ngay từ Cloud Portal.",
  },
];

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const session = await readSession();
  const next = safePortalLoginNext((await searchParams).next);
  if (session) redirect(next ?? "/account");
  const portal = Boolean(next);

  return (
    <AuthSplitShell
      headline={next?.startsWith("/products/") ? "Tạo tài khoản để đặt VPS" : portal ? "Tạo tài khoản để vào Cloud Portal" : "Tạo Tài khoản KEYON"}
      subtext={
        portal
          ? "Tạo Tài khoản KEYON để quản lý VPS, Hosting và đơn dịch vụ cloud."
          : "Điền một lần — giao license, hỗ trợ và theo dõi đơn."
      }
      features={portal ? PORTAL_FEATURES : REGISTER_FEATURES}
    >
      <AuthCard
        title="Tạo tài khoản"
        subtitle="Các trường khớp với Thông tin tài khoản"
        footer={
          <>
            <AuthOrDivider />
            <p className={`text-center ${BODY_MUTED_CLASS}`}>
              Đã có tài khoản?{" "}
              <Link href={portalAuthHref("/login", next)} className={LINK_ACCENT_CLASS}>
                Đăng nhập
              </Link>
            </p>
          </>
        }
      >
        <RegisterForm nextPath={next} />
      </AuthCard>
    </AuthSplitShell>
  );
}

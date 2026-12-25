import Link from "next/link";
import { AuthCard, AuthOrDivider } from "@/storefront/components/auth/AuthCard";
import { AuthSplitShell } from "@/storefront/components/auth/AuthSplitShell";
import { BODY_MUTED_CLASS, LINK_ACCENT_CLASS } from "@/storefront/typography";
import { safePortalLoginNext } from "@/lib/cloudops-portal";
import { portalAuthHref } from "@/lib/portal-copy";
import { ForgotPasswordForm } from "./forgot-form";

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const next = safePortalLoginNext((await searchParams).next);
  const portal = Boolean(next);
  return (
    <AuthSplitShell
      headline={portal ? "Đặt lại mật khẩu Cloud Portal" : "Quản lý giấy phép trong Tài khoản KEYON"}
      subtext={portal ? "Đặt lại mật khẩu Tài khoản KEYON rồi đăng nhập lại Cloud Portal." : undefined}
      bullets={
        portal
          ? ["Quản lý VPS và Hosting đã ghi nhận", "Theo dõi đơn và thanh toán", "Gửi yêu cầu hỗ trợ trong giờ làm việc"]
          : undefined
      }
    >
      <AuthCard
        title="Quên mật khẩu"
        subtitle="Nhập email đã đăng ký — chúng tôi gửi link đặt lại."
        footer={
          <>
            <AuthOrDivider />
            <p className={`text-center ${BODY_MUTED_CLASS}`}>
              <Link href={portalAuthHref("/login", next)} className={LINK_ACCENT_CLASS}>
                Quay lại đăng nhập
              </Link>
            </p>
          </>
        }
      >
        <ForgotPasswordForm nextPath={next} />
      </AuthCard>
    </AuthSplitShell>
  );
}

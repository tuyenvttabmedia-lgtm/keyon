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
import { LoginForm } from "./login-form";

const PORTAL_FEATURES = [
  {
    title: "VPS đã ghi nhận",
    detail: "Xem máy, hạn dùng và thao tác trên Cloud Portal.",
  },
  {
    title: "Hosting và đơn hàng",
    detail: "Theo dõi đơn Hosting, thanh toán và yêu cầu hỗ trợ.",
  },
  {
    title: "Một Tài khoản KEYON",
    detail: "Đăng nhập cùng tài khoản dùng trên keyon.vn.",
  },
];

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const session = await readSession();
  const next = safePortalLoginNext((await searchParams).next);
  if (session) redirect(next ?? (session.role === "CUSTOMER" ? "/account" : "/admin"));
  const portal = Boolean(next);

  return (
    <AuthSplitShell
      headline={next?.startsWith("/products/") ? "Đăng nhập để đặt VPS" : portal ? "Đăng nhập Cloud Portal KEYON" : "Quản lý giấy phép trong Tài khoản KEYON"}
      subtext={
        portal
          ? "Đăng nhập Tài khoản KEYON để quản lý VPS, Hosting và đơn dịch vụ cloud."
          : "Đăng nhập để xem đơn, license và hỗ trợ — thanh toán rõ ràng, theo dõi bàn giao từng đơn."
      }
      features={portal ? PORTAL_FEATURES : undefined}
      bullets={
        portal
          ? ["Quản lý VPS và Hosting đã ghi nhận", "Theo dõi đơn và thanh toán", "Gửi yêu cầu hỗ trợ trong giờ làm việc"]
          : undefined
      }
    >
      <AuthCard
        title="Đăng nhập"
        footer={
          <>
            <AuthOrDivider />
            <p className={`text-center ${BODY_MUTED_CLASS}`}>
              Chưa có tài khoản?{" "}
              <Link href={portalAuthHref("/register", next)} className={LINK_ACCENT_CLASS}>
                Đăng ký
              </Link>
            </p>
          </>
        }
      >
        <LoginForm nextPath={next} />
      </AuthCard>
    </AuthSplitShell>
  );
}

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AuthSubmitButton } from "@/storefront/components/auth/AuthCard";
import {
  AuthField,
  IconEye,
  IconLock,
  IconMail,
} from "@/storefront/components/auth/AuthField";
import { TurnstileField } from "@/storefront/components/auth/TurnstileField";
import { useTurnstileSiteKey } from "@/storefront/components/auth/use-turnstile-site-key";
import {
  BODY_MUTED_CLASS,
  FORM_ERROR_CLASS,
  LINK_ACCENT_CLASS,
} from "@/storefront/typography";

export function LoginForm({ nextPath = null }: { nextPath?: string | null }) {
  const router = useRouter();
  const turnstileSiteKey = useTurnstileSiteKey();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [needsTotp, setNeedsTotp] = useState(false);
  const [loginChallenge, setLoginChallenge] = useState<string | null>(null);
  const [showPw, setShowPw] = useState(false);
  const [remember, setRemember] = useState(true);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const totpRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!error) return;
    if (needsTotp) totpRef.current?.focus();
    else emailRef.current?.focus();
  }, [error, needsTotp]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      // First step needs Turnstile; 2FA step uses loginChallenge from password pass.
      if (turnstileSiteKey && !loginChallenge && !turnstileToken) {
        throw new Error("Vui lòng xác nhận bạn không phải robot");
      }
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          remember,
          turnstileToken: turnstileToken ?? undefined,
          loginChallenge: loginChallenge ?? undefined,
          ...(needsTotp || totpCode ? { totpCode } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.requiresTotp) {
          setNeedsTotp(true);
          if (typeof data.loginChallenge === "string" && data.loginChallenge) {
            setLoginChallenge(data.loginChallenge);
          }
          setError(data.error ?? "Nhập mã xác thực 2FA");
          return;
        }
        throw new Error(data.error ?? "Đăng nhập chưa thành công");
      }
      if (data.totpRequired) {
        router.push("/account/security");
      } else {
        router.push(nextPath && data.role === "CUSTOMER" ? nextPath : data.role === "CUSTOMER" ? "/account" : "/admin");
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <AuthField
        ref={emailRef}
        id="login-email"
        name="email"
        label="Email"
        type="email"
        value={email}
        onChange={(e) => {
          setEmail(e.target.value);
          setNeedsTotp(false);
          setLoginChallenge(null);
          setTotpCode("");
        }}
        placeholder="Nhập email của bạn"
        required
        autoComplete="email"
        leftIcon={<IconMail />}
        aria-invalid={error && !needsTotp ? true : undefined}
        describedBy={error && !needsTotp ? "login-form-error" : undefined}
      />
      <AuthField
        id="login-password"
        name="password"
        label="Mật khẩu"
        type={showPw ? "text" : "password"}
        value={password}
        onChange={(e) => {
          setPassword(e.target.value);
          setNeedsTotp(false);
          setLoginChallenge(null);
          setTotpCode("");
        }}
        placeholder="Nhập mật khẩu của bạn"
        required
        autoComplete="current-password"
        leftIcon={<IconLock />}
        rightSlot={
          <button
            type="button"
            className="rounded p-1 text-muted hover:text-navy"
            onClick={() => setShowPw((v) => !v)}
            aria-label={showPw ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
          >
            <IconEye off={showPw} />
          </button>
        }
      />
      {needsTotp ? (
        <AuthField
          ref={totpRef}
          id="login-totp"
          name="totp"
          label="Mã 2FA / backup code"
          type="text"
          value={totpCode}
          onChange={(e) => setTotpCode(e.target.value)}
          placeholder="6 số hoặc backup code"
          required
          autoComplete="one-time-code"
          leftIcon={<IconLock />}
          aria-invalid={error ? true : undefined}
          describedBy={error ? "login-form-error" : undefined}
        />
      ) : null}
      {turnstileSiteKey && !loginChallenge ? (
        <TurnstileField
          siteKey={turnstileSiteKey}
          onToken={setTurnstileToken}
        />
      ) : null}
      {needsTotp && loginChallenge ? (
        <p className={BODY_MUTED_CLASS}>
          Đã xác minh Turnstile — chỉ cần nhập mã 2FA rồi Đăng nhập lại.
        </p>
      ) : null}
      <div
        className={`flex items-center justify-between gap-3 pt-0.5 ${BODY_MUTED_CLASS}`}
      >
        <label className="inline-flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => setRemember(e.target.checked)}
            className="h-4 w-4 rounded border-border accent-accent"
          />
          Ghi nhớ đăng nhập
        </label>
        <Link href={nextPath ? `/forgot-password?next=${encodeURIComponent(nextPath)}` : "/forgot-password"} className={LINK_ACCENT_CLASS}>
          Quên mật khẩu?
        </Link>
      </div>
      {error ? (
        <p id="login-form-error" role="alert" className={FORM_ERROR_CLASS}>
          {error}
        </p>
      ) : null}
      <AuthSubmitButton loading={loading} loadingLabel="Đang đăng nhập…">
        Đăng nhập
      </AuthSubmitButton>
    </form>
  );
}

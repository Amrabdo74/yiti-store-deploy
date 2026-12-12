"use client";

import { useActionState, useEffect, useState } from "react";
import { useT } from "@/lib/i18n/context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  requestOtp,
  resendOtp,
  signIn,
  signUp,
  verifyOtp,
  type AuthState,
} from "@/app/[locale]/(store)/account/actions";

const initial: AuthState = {};

function ErrorNote({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-[var(--radius-control)] border border-accent-500/40 bg-accent-100 px-3 py-2 text-xs text-accent-600">
      {message}
    </p>
  );
}

export function LoginForm({ next }: { next?: string } = {}) {
  const t = useT();
  const [state, action, pending] = useActionState(signIn, initial);

  return (
    <form action={action} className="space-y-4" noValidate>
      {/* The page the customer was sent here from, so signing in returns them to it. */}
      {next ? <input type="hidden" name="next" value={next} /> : null}
      <label className="block">
        <span className="mb-1.5 block text-xs font-medium text-ink-soft">{t("البريد الإلكتروني")}</span>
        <Input name="email" type="email" autoComplete="email" required />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-xs font-medium text-ink-soft">{t("كلمة السر")}</span>
        <Input name="password" type="password" autoComplete="current-password" required />
      </label>
      <ErrorNote message={state.error} />
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? t("بيتم الدخول…") : t("دخول")}
      </Button>
    </form>
  );
}

/**
 * WhatsApp sign-in, the way the old store offers it: the number on the account
 * gets a code, and the code signs the customer in. The wording of the labels is
 * the old page's own ("رقم الواتساب", "إعادة إرسال رمز التحقق").
 */
export function WhatsAppLogin() {
  const t = useT();
  const [requestState, requestAction, requesting] = useActionState(requestOtp, initial);
  const [verifyState, verifyAction, verifying] = useActionState(verifyOtp, initial);
  const [resendState, resendAction, resending] = useActionState(resendOtp, initial);
  const [open, setOpen] = useState(false);

  const token = resendState.otpToken ?? requestState.otpToken ?? "";
  const phone = resendState.phone ?? requestState.phone ?? "";
  const wait = resendState.resendInSeconds ?? requestState.resendInSeconds ?? 60;
  const notice = resendState.notice ?? requestState.notice;
  const [secondsLeft, setSecondsLeft] = useState(0);

  // Every code starts its own sixty seconds; the API refuses a resend inside
  // that window, so the countdown here only says what the server will answer.
  useEffect(() => {
    if (!token) return;
    setSecondsLeft(wait);
    const id = setInterval(() => {
      setSecondsLeft((value) => (value > 0 ? value - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [token, wait]);

  if (!open) {
    return (
      <Button type="button" variant="outline" size="lg" className="w-full" onClick={() => setOpen(true)}>
        {t("الدخول بواسطة الواتساب")}
      </Button>
    );
  }

  return (
    <div className="space-y-4 rounded-[var(--radius-card)] border border-line bg-canvas p-4">
      <form action={requestAction} className="space-y-3" noValidate>
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-ink-soft">{t("رقم الواتساب")}</span>
          <Input name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="968XXXXXXXX" dir="ltr" required />
        </label>
        <ErrorNote message={requestState.error} />
        <Button type="submit" size="md" className="w-full" disabled={requesting}>
          {requesting ? t("بيتبعت…") : t("إرسال رمز التحقق")}
        </Button>
      </form>

      {token ? (
        <div className="space-y-3 border-t border-line pt-3">
          <form action={verifyAction} className="space-y-3" noValidate>
            <input type="hidden" name="otpToken" value={token} />
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-ink-soft">{t("رمز التحقق")}</span>
              <Input name="code" type="text" inputMode="numeric" autoComplete="one-time-code" dir="ltr" required />
            </label>
            {notice ? <p className="text-xs text-brand-700">{notice}</p> : null}
            <ErrorNote message={verifyState.error} />
            <Button type="submit" size="md" className="w-full" disabled={verifying}>
              {verifying ? t("بيتحقق…") : t("دخول")}
            </Button>
          </form>

          <form action={resendAction} noValidate>
            <input type="hidden" name="otpToken" value={token} />
            <input type="hidden" name="phone" value={phone} />
            <ErrorNote message={resendState.error} />
            <button
              type="submit"
              disabled={secondsLeft > 0 || resending}
              className="w-full text-center text-xs text-muted underline-offset-4 hover:underline disabled:no-underline disabled:opacity-60"
            >
              {secondsLeft > 0
                ? `${t("إعادة الإرسال بعد")} ${secondsLeft} ${t("ثانية")}`
                : resending
                  ? t("بيتبعت…")
                  : t("إعادة إرسال رمز التحقق")}
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}

export function RegisterForm() {
  const t = useT();
  const [state, action, pending] = useActionState(signUp, initial);

  return (
    <form action={action} className="space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-ink-soft">{t("الاسم الأول")}</span>
          <Input name="firstname" autoComplete="given-name" required />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-ink-soft">{t("اسم العائلة")}</span>
          <Input name="lastname" autoComplete="family-name" required />
        </label>
      </div>
      <label className="block">
        <span className="mb-1.5 block text-xs font-medium text-ink-soft">{t("البريد الإلكتروني")}</span>
        <Input name="email" type="email" autoComplete="email" required />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-xs font-medium text-ink-soft">{t("رقم الهاتف")}</span>
        <Input name="telephone" type="tel" autoComplete="tel" required />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-ink-soft">{t("كلمة السر")}</span>
          <Input name="password" type="password" autoComplete="new-password" required />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-ink-soft">{t("تأكيد كلمة السر")}</span>
          <Input name="confirm" type="password" autoComplete="new-password" required />
        </label>
      </div>
      <ErrorNote message={state.error} />
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? t("بيتم الإنشاء…") : t("إنشاء الحساب")}
      </Button>
    </form>
  );
}

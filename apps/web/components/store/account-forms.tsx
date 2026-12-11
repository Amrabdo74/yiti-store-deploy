"use client";

import { useActionState, useState } from "react";
import { useT } from "@/lib/i18n/context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requestOtp, signIn, signUp, verifyOtp, type AuthState } from "@/app/[locale]/(store)/account/actions";

const initial: AuthState = {};

function ErrorNote({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-[var(--radius-control)] border border-accent-500/40 bg-accent-100 px-3 py-2 text-xs text-accent-600">
      {message}
    </p>
  );
}

export function LoginForm() {
  const t = useT();
  const [state, action, pending] = useActionState(signIn, initial);

  return (
    <form action={action} className="space-y-4" noValidate>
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
  const [open, setOpen] = useState(false);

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

      {requestState.otpToken ? (
        <form action={verifyAction} className="space-y-3 border-t border-line pt-3" noValidate>
          <input type="hidden" name="otpToken" value={requestState.otpToken} />
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-ink-soft">{t("رمز التحقق")}</span>
            <Input name="code" type="text" inputMode="numeric" autoComplete="one-time-code" dir="ltr" required />
          </label>
          {requestState.notice ? <p className="text-xs text-brand-700">{requestState.notice}</p> : null}
          <ErrorNote message={verifyState.error} />
          <Button type="submit" size="md" className="w-full" disabled={verifying}>
            {verifying ? t("بيتحقق…") : t("دخول")}
          </Button>
          <p className="text-center text-xs text-muted">
            <button type="submit" className="underline-offset-4 hover:underline">
              {t("إعادة إرسال رمز التحقق")}
            </button>
          </p>
        </form>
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

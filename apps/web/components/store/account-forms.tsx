"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { signIn, signUp, type AuthState } from "@/app/[locale]/(store)/account/actions";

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
  const [state, action, pending] = useActionState(signIn, initial);

  return (
    <form action={action} className="space-y-4" noValidate>
      <label className="block">
        <span className="mb-1.5 block text-xs font-medium text-ink-soft">البريد الإلكتروني</span>
        <Input name="email" type="email" autoComplete="email" required />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-xs font-medium text-ink-soft">كلمة السر</span>
        <Input name="password" type="password" autoComplete="current-password" required />
      </label>
      <ErrorNote message={state.error} />
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "بيتم الدخول…" : "دخول"}
      </Button>
    </form>
  );
}

export function RegisterForm() {
  const [state, action, pending] = useActionState(signUp, initial);

  return (
    <form action={action} className="space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-ink-soft">الاسم الأول</span>
          <Input name="firstname" autoComplete="given-name" required />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-ink-soft">اسم العائلة</span>
          <Input name="lastname" autoComplete="family-name" required />
        </label>
      </div>
      <label className="block">
        <span className="mb-1.5 block text-xs font-medium text-ink-soft">البريد الإلكتروني</span>
        <Input name="email" type="email" autoComplete="email" required />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-xs font-medium text-ink-soft">رقم الهاتف</span>
        <Input name="telephone" type="tel" autoComplete="tel" required />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-ink-soft">كلمة السر</span>
          <Input name="password" type="password" autoComplete="new-password" required />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-ink-soft">تأكيد كلمة السر</span>
          <Input name="confirm" type="password" autoComplete="new-password" required />
        </label>
      </div>
      <ErrorNote message={state.error} />
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "بيتم الإنشاء…" : "إنشاء الحساب"}
      </Button>
    </form>
  );
}

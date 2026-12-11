"use client";

import { useActionState } from "react";
import { sendContactMessage } from "@/app/[locale]/(store)/forms-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** The message form the old contact page carries, storing the message for the store. */
export function ContactForm({
  labels,
}: {
  labels: { name: string; email: string; phone: string; message: string; send: string; done: string };
}) {
  const [state, action, pending] = useActionState(sendContactMessage, {} as { ok?: boolean; error?: string });

  if (state.ok) {
    return (
      <p className="rounded-[var(--radius-control)] border border-brand-100 bg-brand-50 px-3 py-2 text-sm text-brand-800">
        {labels.done}
      </p>
    );
  }

  return (
    <form action={action} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-ink-soft">{labels.name}</span>
          <Input name="name" required maxLength={80} />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-ink-soft">{labels.email}</span>
          <Input name="email" type="email" required />
        </label>
      </div>
      <label className="block">
        <span className="mb-1.5 block text-xs font-medium text-ink-soft">{labels.phone}</span>
        <Input name="phone" type="tel" maxLength={32} />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-xs font-medium text-ink-soft">{labels.message}</span>
        <textarea
          name="message"
          required
          minLength={5}
          maxLength={2000}
          rows={5}
          className="w-full rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-brand-600"
        />
      </label>
      {state.error ? (
        <p role="alert" className="rounded-[var(--radius-control)] border border-accent-500/40 bg-accent-100 px-3 py-2 text-xs text-accent-600">
          {state.error}
        </p>
      ) : null}
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "…" : labels.send}
      </Button>
    </form>
  );
}

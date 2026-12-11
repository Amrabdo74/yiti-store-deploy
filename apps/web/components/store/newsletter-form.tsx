"use client";

import { useActionState } from "react";
import { subscribeNewsletter } from "@/app/[locale]/(store)/forms-actions";

/**
 * The footer's newsletter sign-up.
 *
 * The address goes to the store's own list; a second press with the same
 * address is answered politely instead of failing.
 */
export function NewsletterForm({ labels }: { labels: { placeholder: string; button: string; done: string; already: string } }) {
  const [state, action, pending] = useActionState(subscribeNewsletter, {} as { ok?: boolean; error?: string; already?: boolean });

  return (
    <form action={action} className="max-w-xs space-y-2">
      <div className="flex gap-2">
        <input
          name="email"
          type="email"
          required
          placeholder={labels.placeholder}
          aria-label={labels.placeholder}
          className="min-w-0 flex-1 rounded-[var(--radius-control)] border border-white/25 bg-white/10 px-2.5 py-1.5 text-xs text-white placeholder:text-white/50"
        />
        <button
          type="submit"
          disabled={pending}
          className="rounded-[var(--radius-control)] border border-white/30 px-3 py-1.5 text-xs text-white/90 transition-colors hover:bg-white/10 disabled:opacity-60"
        >
          {pending ? "…" : labels.button}
        </button>
      </div>
      {state.ok ? (
        <p className="text-xs text-white/80">{state.already ? labels.already : labels.done}</p>
      ) : null}
      {state.error ? <p className="text-xs text-accent-100">{state.error}</p> : null}
    </form>
  );
}

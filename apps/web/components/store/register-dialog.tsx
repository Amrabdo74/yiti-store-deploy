"use client";

import { useEffect } from "react";
import { useT } from "@/lib/i18n/context";
import { RegisterForm } from "./account-forms";

/**
 * The quick registration the old header opened in a popup instead of sending
 * the shopper to a page. It is the same form the registration page renders, so
 * there is one set of rules and one place to change them.
 */
export function RegisterDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT();

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto p-4 sm:items-center">
      <button type="button" aria-label={t("إغلاق")} onClick={onClose} className="fixed inset-0 bg-black/50" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("تسجيل جديد")}
        className="relative z-10 my-8 w-full max-w-lg rounded-[var(--radius-card)] bg-surface p-5 text-ink shadow-xl"
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-ink">{t("تسجيل جديد")}</h2>
            <p className="mt-1 text-xs text-muted">{t("دقيقة واحدة وتقدر تطلب وتتابع أوردراتك.")}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("إغلاق")}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-control)] text-ink-soft hover:bg-canvas"
          >
            <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="h-5 w-5">
              <path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <RegisterForm />
      </div>
    </div>
  );
}

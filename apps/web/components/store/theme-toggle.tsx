"use client";

import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n/context";

const KEY = "yiti-theme";

/**
 * The old header's «الوضع الليلي» switch.
 *
 * The choice is written to localStorage under yiti-theme and applied to the
 * document element as a `dark` class, so the store keeps the reader's pick on
 * the next page and after a reload. The inline script in the layout applies the
 * saved value before first paint, so there is no flash of the light palette.
 */
export function ThemeToggle({ withLabel = false }: { withLabel?: boolean }) {
  const t = useT();
  const [dark, setDark] = useState(false);

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
  }, []);

  const toggle = () => {
    const next = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", next);
    try {
      window.localStorage.setItem(KEY, next ? "dark" : "light");
    } catch {
      // A browser with storage turned off still gets the switch for this page.
    }
    setDark(next);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={dark}
      title={t("الوضع الليلي")}
      className="flex h-11 items-center gap-1.5 rounded-[var(--radius-control)] px-2 text-white/85 transition-colors hover:bg-white/10 hover:text-white"
    >
      <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="h-5 w-5">
        <path
          d="M15.5 12.4A6.2 6.2 0 018.6 4.5a6.4 6.4 0 106.9 7.9z"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
      {withLabel ? <span className="whitespace-nowrap text-xs">{t("الوضع الليلي")}</span> : null}
    </button>
  );
}

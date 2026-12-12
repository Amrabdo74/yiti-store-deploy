"use client";

import { useEffect, useRef, useState } from "react";
import { LocaleLink } from "@/lib/i18n/link";
import { signOut } from "@/app/[locale]/(store)/account/actions";
import { useT } from "@/lib/i18n/context";
import { useSaved } from "./saved-provider";
import { RegisterDialog } from "./register-dialog";

function Counter({ value }: { value: number }) {
  if (value === 0) return null;
  return (
    <span className="ms-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-50 px-1.5 text-[11px] font-semibold text-brand-800">
      {value > 99 ? "99+" : value}
    </span>
  );
}

/**
 * The header's single account entry.
 *
 * The old store kept one word, «حسابي», and put everything account-shaped inside
 * it: signing in, the quick registration popup, the compare list and the
 * wishlist with their counts. Four separate links in the bar repeated the same
 * thing, so this is one.
 */
export function AccountMenu({ compact = false }: { compact?: boolean } = {}) {
  const t = useT();
  const { wishlist, compare, ready } = useSaved();
  const [open, setOpen] = useState(false);
  const [registering, setRegistering] = useState(false);
  // The header is prerendered, so who is signed in is asked for once in the browser.
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    let alive = true;
    fetch("/api/session", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : { signedIn: false }))
      .then((body: { signedIn?: boolean }) => {
        if (alive) setSignedIn(body.signedIn === true);
      })
      .catch(() => {
        /* a failed check leaves the signed-out menu, which is the safe default */
      });
    return () => {
      alive = false;
    };
  }, []);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (box.current && !box.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const item =
    "flex w-full items-center justify-between gap-3 rounded-[var(--radius-control)] px-3 py-2 text-sm text-ink-soft transition-colors hover:bg-canvas hover:text-ink";

  // The panel opens towards the middle of the bar. On a phone the account entry
  // sits at the start of the strip, so a panel anchored to its end edge ran off
  // the screen and left nothing but its dividers and a count chip in view.
  const anchor = compact ? "start-0" : "end-0";

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="menu"
        className={
          compact
            ? "flex min-h-11 items-center gap-1.5 rounded-[var(--radius-control)] px-2 text-xs text-white/85 transition-colors hover:bg-white/10 hover:text-white"
            : "flex items-center gap-2 rounded-[var(--radius-control)] px-3 py-2 text-sm text-white/85 transition-colors hover:bg-white/10 hover:text-white"
        }
      >
        <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="h-5 w-5">
          <circle cx="10" cy="7" r="3.2" stroke="currentColor" strokeWidth="1.5" />
          <path d="M4 16.5c.7-2.9 3.1-4.4 6-4.4s5.3 1.5 6 4.4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
        <span>{t("حسابي")}</span>
      </button>

      {open ? (
        <div
          role="menu"
          className={`absolute ${anchor} top-full z-50 mt-2 w-60 max-w-[calc(100vw-1.5rem)] rounded-[var(--radius-card)] border border-line bg-surface p-1.5 shadow-xl`}
        >
          {signedIn ? (
            <>
              <LocaleLink href="/account" className={item} onClick={() => setOpen(false)}>
                <span>{t("حسابي")}</span>
              </LocaleLink>
              <LocaleLink href="/account/orders" className={item} onClick={() => setOpen(false)}>
                <span>{t("الطلبات")}</span>
              </LocaleLink>
            </>
          ) : (
            <>
              <LocaleLink href="/account/login" className={item} onClick={() => setOpen(false)}>
                <span>{t("تسجيل الدخول")}</span>
              </LocaleLink>
              <button
                type="button"
                className={item}
                onClick={() => {
                  setOpen(false);
                  setRegistering(true);
                }}
              >
                <span>{t("تسجيل جديد")}</span>
              </button>
            </>
          )}
          <div className="my-1 border-t border-line" />
          <LocaleLink href="/compare" className={item} onClick={() => setOpen(false)}>
            <span>{t("مقارنة المنتجات")}</span>
            {ready ? <Counter value={compare.length} /> : null}
          </LocaleLink>
          <LocaleLink href="/wishlist" className={item} onClick={() => setOpen(false)}>
            <span>{t("المفضلة")}</span>
            {ready ? <Counter value={wishlist.length} /> : null}
          </LocaleLink>
          <div className="my-1 border-t border-line" />
          {signedIn ? (
            <form action={signOut}>
              <button type="submit" className={item} onClick={() => setOpen(false)}>
                <span>{t("تسجيل خروج")}</span>
              </button>
            </form>
          ) : (
            <LocaleLink href="/seller/login" className={item} onClick={() => setOpen(false)}>
              <span>{t("دخول البائع")}</span>
            </LocaleLink>
          )}
        </div>
      ) : null}

      <RegisterDialog open={registering} onClose={() => setRegistering(false)} />
    </div>
  );
}

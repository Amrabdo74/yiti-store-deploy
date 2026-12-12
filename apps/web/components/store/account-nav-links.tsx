"use client";

import { usePathname } from "next/navigation";
import { LocaleLink } from "@/lib/i18n/link";

export type AccountNavItem = { href: string; label: string };

/** The path without its /ar or /en prefix, so a link can tell it is the page shown. */
function bare(pathname: string): string {
  const stripped = pathname.replace(/^\/(ar|en)(?=\/|$)/, "");
  return stripped === "" ? "/" : stripped;
}

/**
 * The account sidebar's links, in the old store's order.
 *
 * The current page is marked, the way the old sidebar bolded it, and the whole
 * list is a plain <ul> of links so it works without JavaScript.
 */
export function AccountNavLinks({ items }: { items: AccountNavItem[] }) {
  const pathname = bare(usePathname() || "/");

  return (
    <ul className="space-y-0.5">
      {items.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <li key={item.href}>
            <LocaleLink
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={
                active
                  ? "block rounded-[var(--radius-control)] bg-brand-50 px-3 py-2 text-sm font-semibold text-brand-800"
                  : "block rounded-[var(--radius-control)] px-3 py-2 text-sm text-ink-soft transition-colors hover:bg-canvas hover:text-ink"
              }
            >
              {item.label}
            </LocaleLink>
          </li>
        );
      })}
    </ul>
  );
}
